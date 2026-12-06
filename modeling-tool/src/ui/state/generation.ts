/** Anfragen an Claude: senden, abbrechen, Rückfrage, Fehler, erneut versuchen. */
import { diffParams } from '../../core/diff';
import * as H from '../../core/history';
import { looksLikeNewPart } from '../../core/intent';
import { defaultValues, type ModelDoc } from '../../core/model';
import { ApiError, generateModel, type ErrorKind, type GenPhase } from '../api';
import { frageText } from '../../core/model';
import { overridden, protectedFor } from '../../core/manual';
import { taskbar } from '../platform';
import { errorText } from '../errors';
import { get, set, type Offer } from './store';
import { bindResult, genReduce, type GenCtx, type GenEvent, type Question } from './genMachine';
import { fitIfGrown, reapplyWaitingEdits } from './generationResult';
import { commit, currentSnap, currentValues, fmt1, notify, show } from './core';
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
    // Eine offene Rückfrage bleibt sichtbar, auch während nebenher eine Änderung läuft (UX-005)
    question: g.phase === 'question' ? g.question : g.phase === 'running' && !g.ctx.answering ? g.question : null,
  });
}

// ---------- Fortschritt (UX-022) ----------
/** Laufenden Schritt beenden und optional den nächsten beginnen */
export function stepTo(key: string | null, label = '') {
  const now = Date.now();
  set((st) => ({ genSteps: [...st.genSteps.map((x) => (x.endedAt ? x : { ...x, endedAt: now })), ...(key ? [{ key, label, startedAt: now }] : [])] }));
}
const short = (t: string, n = 110) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);
function onPhase(p: GenPhase) {
  if (p.phase === 'check') stepTo(`check${p.attempt}`, p.attempt > 1 ? 'Korrektur wird geprüft' : 'Antwort wird geprüft');
  else if (p.phase === 'repair') stepTo('repair', `Korrektur angefordert (${p.attempt}/2): ${short(p.reason)}`);
}

/** Antworten aus dem Formular als lesbarer Text (für Verlauf und als Prompt) */
export function answerSummary(q: Question, answers: string[]) {
  return q.questions.map((f, i) => (answers[i]?.trim() ? `${frageText(f).replace(/\?\s*$/, '')}: ${answers[i].trim()}` : '')).filter(Boolean).join('; ');
}

/**
 * Text an Claude schicken. Ohne Modell → neues Bauteil. Mit Modell → Änderung; klingt der Text nach einem neuen
 * Teil, fragt die App vorher (newPartHint). `mode` erzwingt die Art.
 * `answer` beantwortet die offene Rückfrage mit den Formularfeldern (UX-005); ohne `answer` bleibt eine offene
 * Rückfrage unberührt und der Text ändert das aktuelle Bauteil.
 * Das Ergebnis ist an Bauteil und Stand gebunden: Wechselt beides in der Wartezeit, wird nichts überschrieben (UX-066).
 */
export async function send(text: string, opts: { mode?: 'new' | 'change'; allowSuggestions?: boolean; answer?: boolean } = {}) {
  const s = get();
  if (s.gen.phase === 'running') return;
  const snap = currentSnap();
  const question = opts.answer ? s.question : null;
  if (opts.answer && !question) return;
  const answers = question ? question.questions.map((_, i) => s.qAnswers[i] ?? '') : [];
  const summary = question ? answerSummary(question, answers) : '';
  const t = question ? summary : text.trim();
  if (!t && !opts.allowSuggestions) return;
  if (t.length > MAX_PROMPT) { notify(`Der Text ist zu lang: ${t.length} von höchstens ${MAX_PROMPT} Zeichen.`, 'error'); return; }
  const answerChange = !!question && question.base === 'change' && !!snap;
  if (!s.online) { pushError('nonet', { prompt: t || 'Vorschlagswerte verwenden', retryMode: question ? 'answer' : snap && opts.mode !== 'new' ? 'change' : 'new' }); return; }
  if (!question && snap && !opts.mode && looksLikeNewPart(t, snap.model)) { set({ newPartHint: t }); return; }
  set({ newPartHint: null });
  const isChange = answerChange || (!question && !!snap && opts.mode !== 'new');
  const values = currentValues();
  // Von Hand geänderte Maße schützen, außer der Wunsch nennt sie oder betrifft das ganze Teil (UX-028)
  const prot = isChange ? protectedFor(snap!.model, values, snap!.locked, question ? question.originalPrompt : t) : [];
  const clarification = question ? { originalPrompt: question.originalPrompt, questions: question.questions, answers } : undefined;
  const body = isChange
    ? { prompt: question ? question.originalPrompt : t, model: snap!.model, values, locked: snap!.locked, protected: prot, clarification, allowSuggestions: opts.allowSuggestions, image: s.image?.dataUrl, meshes: meshInfo(snap!.model) }
    : question
      ? { prompt: t || 'Bitte fehlende Maße als Vorschlagswerte ergänzen.', clarification, allowSuggestions: opts.allowSuggestions, image: s.image?.dataUrl }
      : { prompt: t, allowSuggestions: opts.allowSuggestions, image: s.image?.dataUrl };
  const hadImage = !!s.image;
  const sentImage = s.image;
  const mode: GenCtx['mode'] = question && !answerChange ? 'answer' : isChange ? 'change' : 'new';
  const shownPrompt = t || 'Vorschlagswerte verwenden';
  const h0 = s.history;
  const ctx: GenCtx = { docId: s.docId, docTitle: s.title, baseEntryId: h0.cursor >= 0 ? h0.entries[h0.cursor]?.id ?? null : null, mode, answering: !!question, prompt: shownPrompt, startedAt: Date.now() };
  if (question) set((st) => ({ history: H.updateEntry(st.history, question.entryId, { answered: true, answers }) }));
  genDispatch({ type: 'send', ctx });
  set((st) => ({ image: null, prompt: question ? st.prompt : '', offer: null, genSteps: [{ key: 'draft', label: question ? 'Claude entwirft mit deinen Antworten' : 'Claude entwirft', startedAt: ctx.startedAt }], historyOpen: st.historyOpen || (!!snap && window.innerWidth >= 1200) }));
  taskbar('running');
  const ac = new AbortController(); abort = ac;
  /** Steht der Nutzer noch im selben Bauteil? Sonst gehören Hinweise nicht in dessen Verlauf. */
  const samePart = () => get().docId === ctx.docId;
  const fail = (kind: ErrorKind, o: Parameters<typeof pushError>[1]) => {
    genDispatch({ type: 'error' });
    if (samePart()) { pushError(kind, { ...o, prompt: shownPrompt, retryMode: question ? 'answer' : mode }); restoreInput(question ? '' : t, sentImage, question); }
    else notify(`Anfrage für „${ctx.docTitle}“: ${errorText(kind, o).title}`, 'error', { details: o.details });
  };
  try {
    const { response } = await generateModel(body, ac.signal, onPhase);
    stepTo(null);
    if (response.status === 'rueckfrage') {
      if (!samePart()) { genDispatch({ type: 'error' }); notify(`Claude hat zu „${ctx.docTitle}“ nachgefragt. Die Rückfrage wurde verworfen, weil inzwischen ein anderes Bauteil offen ist.`, 'info'); return; }
      const h = H.pushMark(get().history, { kind: 'question', title: 'Claude fragt nach', prompt: shownPrompt, hadImage, questions: response.fragen, hints: response.hinweise ?? [] });
      set({ history: h, qAnswers: response.fragen.map(() => '') });
      const base = isChange ? 'change' : 'new';
      genDispatch({ type: 'question', question: { entryId: h.entries[h.entries.length - 1].id, originalPrompt: question?.originalPrompt ?? t, questions: response.fragen, base } });
      return;
    }
    let m = response.modell;
    let v = defaultValues(m);
    const keptLocked: string[] = [];
    if (isChange) for (const id of snap!.locked) if (id in v && Math.abs(v[id] - values[id]) > 1e-9) { v = { ...v, [id]: values[id] }; keptLocked.push(id); }
    if (keptLocked.length) m = { ...m, parameters: m.parameters.map((p) => (keptLocked.includes(p.id) ? { ...p, value: values[p.id] } : p)) };
    const over = isChange ? overridden(prot, values, m, v) : [];
    const d = isChange ? diffParams(snap!.model, values, m) : null;
    const hints = [...(response.hinweise ?? []), ...(keptLocked.length ? [`Gesperrt und beibehalten: ${keptLocked.map((id) => m.parameters.find((p) => p.id === id)?.label).join(', ')}`] : [])];
    const sugg = m.parameters.filter((p) => p.source === 'vorschlag').length;
    const entry: Offer['entry'] = {
      kind: (isChange ? 'ai' : 'create') as H.EntryKind, title: isChange ? m.name : `Erstellt: ${m.name}`, prompt: shownPrompt, hadImage, hints, diff: d?.entries, unchanged: d?.unchanged, durationMs: Date.now() - ctx.startedAt,
      detail: isChange ? undefined : `${m.parameters.length} Maße${sugg ? `, ${sugg} vorgeschlagen` : ''}`,
      overrode: over.length ? over : undefined,
      snap: { model: m, values: v, locked: isChange ? snap!.locked.filter((id) => m.parameters.some((p) => p.id === id)) : [] },
    };
    const bind = bindResult(ctx, get().docId, get().history);
    if (bind.kind === 'offer') {
      genDispatch({ type: 'model' });
      set({ offer: { ctx, entry, reason: bind.reason } });
      notify(bind.reason === 'other-part' ? `Ergebnis für „${ctx.docTitle}“ liegt bereit.` : 'Ergebnis liegt bereit. Der Stand hat sich in der Wartezeit geändert.', 'info');
      return;
    }
    stepTo('geometry', 'Geometrie wird berechnet');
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
    if (question) set({ qAnswers: [] });
    const r = get().shown?.result;
    if (r && r.bodies !== 1) notify(`Achtung: Das Modell besteht aus ${r.bodies} getrennten Körpern.`, 'error');
    if (over.length) notify(`Claude hat ${over.length === 1 ? 'einen von Hand gesetzten Wert' : `${over.length} von Hand gesetzte Werte`} geändert.`, 'info', { action: { label: 'Meine Werte wiederherstellen', run: () => void restoreMyValues(get().history.entries[get().history.cursor]?.id ?? '') } });
  } catch (e) {
    const err = e instanceof ApiError ? e : new ApiError((e as Error).message, [], 'unknown');
    if (err.kind === 'aborted') {
      genDispatch({ type: 'abort' });
      if (samePart()) { set((st) => ({ history: H.pushMark(st.history, { kind: 'note', level: 'info', title: 'Abgebrochen', detail: question ? 'Deine Antworten stehen wieder im Formular.' : 'Der Text steht wieder in der Eingabezeile.', prompt: shownPrompt, retryMode: question ? 'answer' : mode, errorKind: 'aborted' }) })); restoreInput(question ? '' : t, sentImage, question); }
    } else fail(err.kind, { message: err.message, details: err.details, ...err.extra });
    // Status sofort an den echten Zustand anpassen (UX-036)
    if (err.kind === 'offline') set({ cli: null });
    else if (err.kind !== 'aborted') void refreshCli(err.kind === 'auth' || err.kind === 'missing');
  } finally {
    if (get().gen.phase === 'running') genDispatch({ type: 'error' });
    set({ genSteps: [] });
    taskbar(ac.signal.aborted ? 'idle' : 'done');
    abort = null;
  }
}

/** „Meine Werte wiederherstellen“: von Hand gesetzte Werte, die Claude geändert hat, als Maßänderung zurückholen (UX-028) */
export async function restoreMyValues(entryId: string) {
  const e = get().history.entries.find((x) => x.id === entryId);
  const cur = currentSnap();
  if (!e?.overrode?.length || !cur) return;
  const mine = Object.fromEntries(e.overrode.filter((o) => cur.model.parameters.some((p) => p.id === o.id)).map((o) => [o.id, o.mine]));
  if (!Object.keys(mine).length) return;
  const errs = await commit({ kind: 'edit', title: 'Meine Werte wiederhergestellt', detail: e.overrode.map((o) => `${o.label} ${fmt1(o.mine)} ${o.unit}`.trimEnd()).join(' · '), snap: { ...cur, values: { ...cur.values, ...mine } } });
  if (errs) notify('Deine Werte passen nicht zum geänderten Modell.', 'error', { details: errs });
  else set((st) => ({ history: H.updateEntry(st.history, entryId, { overrode: undefined }) }));
}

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
  if (e.retryMode === 'answer' && get().question) void send('', { answer: true, allowSuggestions: !text });
  else void send(text, { mode: e.retryMode === 'new' || !currentSnap() ? 'new' : 'change' });
}
/** Text eines Eintrags in die Eingabezeile übernehmen */
export function editEntry(id: string) {
  const e = get().history.entries.find((x) => x.id === id); if (!e?.prompt) return;
  set({ prompt: e.prompt === 'Vorschlagswerte verwenden' ? '' : e.prompt });
  window.setTimeout(() => { const el = document.getElementById('prompt-input') as HTMLTextAreaElement | null; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 0);
}
export function dismissQuestion() { const q = get().question; if (!q || get().gen.phase !== 'question') return; genDispatch({ type: 'dismiss' }); set((s) => ({ qAnswers: [], history: H.updateEntry(s.history, q.entryId, { answered: true }) })); }
export function setAnswer(i: number, v: string) { set((s) => { const a = s.question ? s.question.questions.map((_, k) => s.qAnswers[k] ?? '') : []; a[i] = v; return { qAnswers: a }; }); }
