/** Anfragen an Claude: senden, abbrechen, Rückfrage, Fehler, erneut versuchen. */
import { diffParams } from '../../core/diff';
import * as H from '../../core/history';
import { looksLikeNewPart } from '../../core/intent';
import { defaultValues, type ModelDoc } from '../../core/model';
import { ApiError, generateModel, type ErrorKind } from '../api';
import { errorText } from '../errors';
import { get, set, type Offer } from './store';
import { bindResult, genReduce, reapplyEdits, type GenCtx, type GenEvent, type Question } from './genMachine';
import { commit, currentSnap, currentValues, notify, show } from './core';
import { startFresh, usedAssets } from './document';
import { refreshCli } from './settings';

// ---------- Claude ----------
let abort: AbortController | null = null;
export const cancelGeneration = () => abort?.abort();
export const meshInfo = (m: ModelDoc) => {
  const a = usedAssets({ entries: [{ id: '', kind: 'edit', time: 0, title: '', snap: { model: m, values: {}, locked: [] } }], cursor: 0 }, get().assets);
  return Object.keys(a).length ? Object.fromEntries(Object.entries(a).map(([k, x]) => [k, { name: x.name, size: x.info.size, triangles: x.info.triangles, closed: x.info.closed }])) : undefined;
};

/** Ereignis an den Zustandsautomaten; busy und question folgen daraus (für die Oberfläche) */
export function genDispatch(e: GenEvent) {
  const g = genReduce(get().gen, e);
  set({
    gen: g,
    busy: g.phase === 'running' ? { startedAt: g.ctx.startedAt, prompt: g.ctx.prompt, isChange: g.ctx.mode === 'change' } : null,
    question: g.phase === 'question' ? g.question : null,
  });
}

/**
 * Text an Claude schicken. Ohne Modell → neues Bauteil. Mit Modell → Änderung; klingt der Text nach einem neuen
 * Teil, fragt die App vorher (newPartHint). `mode` erzwingt die Art.
 * Das Ergebnis ist an Bauteil und Stand gebunden: Wechselt beides in der Wartezeit, wird nichts überschrieben (UX-066).
 */
export async function send(text: string, opts: { mode?: 'new' | 'change'; allowSuggestions?: boolean } = {}) {
  const s = get();
  if (s.gen.phase === 'running') return;
  const snap = currentSnap();
  const t = text.trim();
  if (!t && !opts.allowSuggestions) return;
  if (t.length > MAX_PROMPT) { notify(`Der Text ist zu lang: ${t.length} von höchstens ${MAX_PROMPT} Zeichen.`, 'error'); return; }
  const question = s.gen.phase === 'question' ? s.gen.question : null;
  if (!s.online) { pushError('nonet', { prompt: t, retryMode: question ? 'answer' : snap && opts.mode !== 'new' ? 'change' : 'new' }); return; }
  if (!question && snap && !opts.mode && looksLikeNewPart(t, snap.model)) { set({ newPartHint: t }); return; }
  set({ newPartHint: null });
  const isChange = !question && !!snap && opts.mode !== 'new';
  const values = currentValues();
  const body = isChange
    ? { prompt: t, model: snap!.model, values, locked: snap!.locked, image: s.image?.dataUrl, meshes: meshInfo(snap!.model) }
    : question
      ? { prompt: t || 'Bitte fehlende Maße als Vorschlagswerte ergänzen.', clarification: { originalPrompt: question.originalPrompt, questions: question.questions }, allowSuggestions: opts.allowSuggestions, image: s.image?.dataUrl }
      : { prompt: t, allowSuggestions: opts.allowSuggestions, image: s.image?.dataUrl };
  const hadImage = !!s.image;
  const sentImage = s.image;
  const mode: GenCtx['mode'] = question ? 'answer' : isChange ? 'change' : 'new';
  const shownPrompt = t || 'Vorschlagswerte verwenden';
  const h0 = s.history;
  const ctx: GenCtx = { docId: s.docId, docTitle: s.title, baseEntryId: h0.cursor >= 0 ? h0.entries[h0.cursor]?.id ?? null : null, mode, prompt: shownPrompt, startedAt: Date.now() };
  if (question) set((st) => ({ history: H.updateEntry(st.history, question.entryId, { answered: true }) }));
  genDispatch({ type: 'send', ctx });
  set((st) => ({ image: null, prompt: '', offer: null, historyOpen: st.historyOpen || (!!snap && window.innerWidth >= 1200) }));
  const ac = new AbortController(); abort = ac;
  /** Steht der Nutzer noch im selben Bauteil? Sonst gehören Hinweise nicht in dessen Verlauf. */
  const samePart = () => get().docId === ctx.docId;
  const fail = (kind: ErrorKind, o: Parameters<typeof pushError>[1]) => {
    genDispatch({ type: 'error' });
    if (samePart()) { pushError(kind, { ...o, prompt: shownPrompt, retryMode: mode }); restoreInput(t, sentImage, question); }
    else notify(`Anfrage für „${ctx.docTitle}“: ${errorText(kind, o).title}`, 'error', { details: o.details });
  };
  try {
    const { response } = await generateModel(body, ac.signal);
    if (response.status === 'rueckfrage') {
      if (!samePart()) { genDispatch({ type: 'error' }); notify(`Claude hat zu „${ctx.docTitle}“ nachgefragt. Die Rückfrage wurde verworfen, weil inzwischen ein anderes Bauteil offen ist.`, 'info'); return; }
      const h = H.pushMark(get().history, { kind: 'question', title: 'Claude fragt nach', prompt: shownPrompt, hadImage, questions: response.fragen, hints: response.hinweise ?? [] });
      set({ history: h });
      genDispatch({ type: 'question', question: { entryId: h.entries[h.entries.length - 1].id, originalPrompt: question?.originalPrompt ?? t, questions: response.fragen } });
      return;
    }
    let m = response.modell;
    let v = defaultValues(m);
    const keptLocked: string[] = [];
    if (isChange) for (const id of snap!.locked) if (id in v && Math.abs(v[id] - values[id]) > 1e-9) { v = { ...v, [id]: values[id] }; keptLocked.push(id); }
    if (keptLocked.length) m = { ...m, parameters: m.parameters.map((p) => (keptLocked.includes(p.id) ? { ...p, value: values[p.id] } : p)) };
    const d = isChange ? diffParams(snap!.model, values, m) : null;
    const hints = [...(response.hinweise ?? []), ...(keptLocked.length ? [`Gesperrt und beibehalten: ${keptLocked.map((id) => m.parameters.find((p) => p.id === id)?.label).join(', ')}`] : [])];
    const sugg = m.parameters.filter((p) => p.source === 'vorschlag').length;
    const entry: Offer['entry'] = {
      kind: (isChange ? 'ai' : 'create') as H.EntryKind, title: isChange ? m.name : `Erstellt: ${m.name}`, prompt: shownPrompt, hadImage, hints, diff: d?.entries, unchanged: d?.unchanged, durationMs: Date.now() - ctx.startedAt,
      detail: isChange ? undefined : `${m.parameters.length} Maße${sugg ? `, ${sugg} vorgeschlagen` : ''}`,
      snap: { model: m, values: v, locked: isChange ? snap!.locked.filter((id) => m.parameters.some((p) => p.id === id)) : [] },
    };
    const bind = bindResult(ctx, get().docId, get().history);
    if (bind.kind === 'offer') {
      genDispatch({ type: 'model' });
      set({ offer: { ctx, entry, reason: bind.reason } });
      notify(bind.reason === 'other-part' ? `Ergebnis für „${ctx.docTitle}“ liegt bereit.` : 'Ergebnis liegt bereit. Der Stand hat sich in der Wartezeit geändert.', 'info');
      return;
    }
    if (!isChange) {
      const errs0 = await show(entry.snap, { fit: true, assets: {} });
      if (errs0) { fail('request', { message: 'Das neue Modell lässt sich nicht berechnen.', details: errs0 }); return; }
      startFresh(m.name);
      set((st) => ({ history: H.pushState(st.history, entry), saveState: 'ungesichert' }));
    } else {
      const before = get().shown?.result.bbox.size;
      const errs = await commit(entry, { fit: false });
      if (errs) { fail('request', { message: 'Die Änderung lässt sich nicht berechnen. Das Modell bleibt, wie es war.', details: errs }); return; }
      if (bind.kind === 'apply-reapply') await reapplyWaitingEdits(bind.edits, values, entry.snap);
      fitIfGrown(before);
    }
    genDispatch({ type: 'model' });
    const r = get().shown?.result;
    if (r && r.bodies !== 1) notify(`Achtung: Das Modell besteht aus ${r.bodies} getrennten Körpern.`, 'error');
  } catch (e) {
    const err = e instanceof ApiError ? e : new ApiError((e as Error).message, [], 'unknown');
    if (err.kind === 'aborted') {
      genDispatch({ type: 'abort' });
      if (samePart()) { set((st) => ({ history: H.pushMark(st.history, { kind: 'note', level: 'info', title: 'Abgebrochen', detail: 'Der Text steht wieder in der Eingabezeile.', prompt: shownPrompt, retryMode: mode, errorKind: 'aborted' }) })); restoreInput(t, sentImage, question); }
    } else fail(err.kind, { message: err.message, details: err.details, ...err.extra });
    // Status sofort an den echten Zustand anpassen (UX-036)
    if (err.kind === 'offline') set({ cli: null });
    else if (err.kind !== 'aborted') void refreshCli(err.kind === 'auth' || err.kind === 'missing');
  } finally {
    if (get().gen.phase === 'running') genDispatch({ type: 'error' });
    abort = null;
  }
}

/** Maße, die während der Wartezeit geändert wurden, als eigenen Stand auf das Ergebnis anwenden (UX-066, ersetzt UX-014) */
async function reapplyWaitingEdits(edits: H.HistoryEntry[], base: Record<string, number>, result: H.Snap) {
  const r = reapplyEdits(edits, base, { values: result.values, paramIds: result.model.parameters.map((p) => p.id) });
  if (r.applied.length) {
    const labels = r.applied.map((id) => result.model.parameters.find((p) => p.id === id)?.label ?? id);
    const errs = await commit({ kind: 'edit', title: 'Maße aus der Wartezeit übernommen', detail: labels.join(', '), snap: { ...result, values: r.values } });
    if (errs) notify('Die in der Wartezeit geänderten Maße passen nicht zum neuen Modell und wurden nicht übernommen.', 'error', { details: errs });
  }
  if (r.dropped.length) notify(`In der Wartezeit geänderte Maße gibt es im neuen Modell nicht mehr: ${r.dropped.join(', ')}`, 'info');
}

/** Nach einer KI-Änderung einpassen, wenn sich die Hüllbox um mehr als 30 % ändert */
function fitIfGrown(before?: [number, number, number] | number[]) {
  const after = get().shown?.result.bbox.size;
  if (!before || !after) return;
  const k = Math.max(...after.map((a, i) => Math.abs(a - before[i]) / Math.max(1, before[i])));
  if (k > 0.3) set((s) => ({ fitKey: s.fitKey + 1 }));
}

/** Angebot annehmen: als neues Bauteil öffnen */
export async function offerAsNew() {
  const o = get().offer; if (!o) return;
  const entry = { ...o.entry, kind: 'create' as const, title: `Erstellt: ${o.entry.snap.model.name}`, diff: undefined, unchanged: undefined, detail: `aus der Anfrage für „${o.ctx.docTitle}“` };
  const errs = await show(entry.snap, { fit: true, assets: o.ctx.docId === get().docId ? get().assets : {} });
  if (errs) { notify('Das Ergebnis lässt sich nicht berechnen.', 'error', { details: errs }); return; }
  const assets = o.ctx.docId === get().docId ? get().assets : {};
  startFresh(o.entry.snap.model.name);
  set((st) => ({ history: H.pushState(st.history, entry), assets, saveState: 'ungesichert', offer: null }));
}
/** Angebot annehmen: trotzdem auf den aktuellen Stand anwenden (nur im selben Bauteil) */
export async function offerApply() {
  const o = get().offer; if (!o || o.ctx.docId !== get().docId) return;
  const errs = await commit(o.entry);
  if (errs) { notify('Das Ergebnis passt nicht zum aktuellen Stand.', 'error', { details: errs }); return; }
  set({ offer: null });
}
export const offerDismiss = () => set({ offer: null });
export const MAX_PROMPT = 4000;
/** Nach Fehler oder Abbruch: Text, Bild und offene Rückfrage zurück, damit nichts neu getippt werden muss (UX-063) */
export function restoreInput(text: string, image: AppStateImage, question: Question | null) {
  set((st) => ({
    prompt: st.prompt.trim() ? st.prompt : text, image: st.image ?? image,
    ...(question ? { history: H.updateEntry(st.history, question.entryId, { answered: false }) } : {}),
  }));
}
export type AppStateImage = ReturnType<typeof get>['image'];
export function pushError(kind: ErrorKind, o: { message?: string; details?: string[]; prompt?: string; retryMode?: 'new' | 'change' | 'answer'; resetAt?: number; cli?: string }) {
  const t = errorText(kind, o);
  set((s) => ({ history: H.pushMark(s.history, { kind: 'note', level: 'error', title: t.title, detail: t.fix, details: o.details?.filter(Boolean), prompt: o.prompt, retryMode: o.retryMode, errorKind: kind }) }));
}
/** „Erneut versuchen“ an einem Fehlereintrag: denselben Text mit derselben Art noch einmal senden */
export function retryEntry(id: string) {
  const e = get().history.entries.find((x) => x.id === id); if (!e?.prompt) return;
  const text = e.prompt === 'Vorschlagswerte verwenden' ? '' : e.prompt;
  set({ prompt: '' });
  if (e.retryMode === 'answer' && get().question) void send(text, { allowSuggestions: !text });
  else void send(text, { mode: e.retryMode === 'new' || !currentSnap() ? 'new' : 'change' });
}
/** Text eines Eintrags in die Eingabezeile übernehmen */
export function editEntry(id: string) {
  const e = get().history.entries.find((x) => x.id === id); if (!e?.prompt) return;
  set({ prompt: e.prompt === 'Vorschlagswerte verwenden' ? '' : e.prompt });
  window.setTimeout(() => { const el = document.getElementById('prompt-input') as HTMLTextAreaElement | null; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 0);
}
export function dismissQuestion() { const q = get().question; if (!q) return; genDispatch({ type: 'dismiss' }); set((s) => ({ history: H.updateEntry(s.history, q.entryId, { answered: true }) })); }
