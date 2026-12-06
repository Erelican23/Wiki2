/**
 * Alle Befehle der Oberfläche. Jede Aktion, die das Bauteil verändert, legt genau einen Verlaufseintrag an
 * (oder faltet sich in den letzten, bei schnellen Maßänderungen). Rückgängig/Wiederholen läuft ausschließlich
 * über den Verlauf.
 */
import { runChecks } from '../../core/checks';
import { diffParams } from '../../core/diff';
import { formatGermanNumber } from '../../core/expr';
import * as H from '../../core/history';
import { SLOW_TRIANGLES, meshSizeParams, upgradeImportScale, decodeMesh, detectFormat, encodeMesh, finishMesh, importModel, occtToTriangles, parseObj, parseStl, type ImportedMesh, type StoredMesh } from '../../core/importers';
import { looksLikeNewPart } from '../../core/intent';
import { defaultValues, type GeoNode, type ModelDoc } from '../../core/model';
import { PALETTE, placeElement, removeElement, type DropHit } from '../../core/place';
import { makeProject, parseProject } from '../../core/project';
import { trianglesToStl } from '../../core/stl';
import { trianglesTo3mf } from '../../core/threemf';
import { mergeObjects, parse3mf, type ThreeMfObject } from '../../core/threemfImport';
import { ApiError, backendStatus, beaconAutosave, closePart, generateModel, getSettings, loadAutosave, ping, putSettings, readClosed, storeAutosave, type AppSettings, type ErrorKind } from '../api';
import { errorText } from '../errors';
import { compute as computeGeo, readStep, usesMesh, type Computed } from '../geomClient';
import { baseName, desktop, fileName, isDesktop, openProjectDialog, saveAs, SaveError } from '../platform';
import type { ViewName } from '../Viewer';
import { get, set, type Assets, type Notice, type Tool } from './store';

const fmt1 = (n: number) => formatGermanNumber(n, 1);
const trisOf = (a: Assets) => Object.fromEntries(Object.entries(a).map(([k, m]) => [k, m.triangles]));
const encCache = new WeakMap<ImportedMesh, StoredMesh>();
const enc = (m: ImportedMesh) => { let e = encCache.get(m); if (!e) { e = encodeMesh(m); encCache.set(m, e); } return e; };

// ---------- Rückmeldungen ----------
let noticeSeq = 0;
let noticeTimer: number | undefined;
export function notify(text: string, level: Notice['level'] = 'info', extra: Partial<Notice> = {}) {
  const id = ++noticeSeq;
  set({ notice: { id, text, level, ...extra } });
  window.clearTimeout(noticeTimer);
  noticeTimer = window.setTimeout(() => { if (get().notice?.id === id) set({ notice: null }); }, level === 'error' || extra.action ? 9000 : 3500);
}
export const dismissNotice = () => set({ notice: null });

// ---------- abgeleitete Werte ----------
export const currentSnap = () => H.current(get().history);
export const currentModel = () => currentSnap()?.model ?? null;
export const currentValues = () => get().draft ?? currentSnap()?.values ?? {};
export const isStale = () => { const s = get(); return !!s.shown && (s.paramErrors.length > 0 || s.unreadable.length > 0); };

// ---------- Berechnung ----------
let reqId = 0;
async function computeFor(m: ModelDoc, v: Record<string, number>, a: Assets): Promise<Computed | { ok: false; errors: string[] }> {
  const slow = usesMesh(m);
  if (slow) set({ computing: true });
  try { return await computeGeo(m, v, trisOf(a)); } finally { if (slow) set({ computing: false }); }
}

let checksTimer: number | undefined;
function scheduleChecks() {
  set({ checks: null });
  window.clearTimeout(checksTimer);
  checksTimer = window.setTimeout(() => {
    const s = get().shown; if (!s) return;
    const nozzle = get().settings.tolerances?.nozzle ?? 0.4;
    set({ checks: runChecks(s.triangles, s.result.bodies, s.result.bbox.min[2], { minWall: Math.max(0.4, nozzle * 2), overhangAngle: 45 }) });
  }, 250);
}

/** Zeigt einen Zustand an. Liefert Fehler, wenn er sich nicht berechnen lässt (dann bleibt alles, wie es war). */
async function show(snap: H.Snap | null, opts: { fit?: boolean; assets?: Assets } = {}): Promise<string[] | null> {
  const id = ++reqId;
  if (!snap) {
    set({ shown: null, draft: null, unreadable: [], paramErrors: [], checks: null, compare: null, tool: 'orbit' });
    return null;
  }
  const r = await computeFor(snap.model, snap.values, opts.assets ?? get().assets);
  if (!r.ok) return r.errors;
  if (id !== reqId) return null;
  set((s) => ({ shown: { model: snap.model, values: snap.values, result: r, triangles: r.triangles }, draft: null, unreadable: [], paramErrors: [], fitKey: opts.fit ? s.fitKey + 1 : s.fitKey }));
  scheduleChecks();
  return null;
}

/** Neuen Zustand prüfen, berechnen und in den Verlauf schreiben. */
async function commit(entry: Omit<H.HistoryEntry, 'id' | 'time'> & { snap: H.Snap }, opts: { fit?: boolean; assets?: Assets; coalesceMs?: number } = {}): Promise<string[] | null> {
  const errs = await show(entry.snap, opts);
  if (errs) return errs;
  set((s) => ({ history: H.pushState(s.history, entry, { coalesceMs: opts.coalesceMs }), saveState: 'ungesichert', ...(opts.assets ? { assets: opts.assets } : {}) }));
  return null;
}

// ---------- Maße ----------
let editTimer: number | undefined;
export function editParam(id: string, v: number | null) {
  const snap = currentSnap(); if (!snap) return;
  const s = get();
  const unreadable = s.unreadable.filter((x) => x !== id).concat(v === null ? [id] : []);
  const base = s.draft ?? snap.values;
  let draft = v === null ? base : { ...base, [id]: v };
  // Kettenschloss: übrige Maße eines importierten Teils im selben Verhältnis mitziehen
  const linked = meshSizeParams(snap.model);
  if (v !== null && v > 0 && s.ratioLock && linked?.includes(id) && (base[id] ?? 0) > 0) {
    const k = v / base[id];
    for (const o of linked) if (o !== id) draft = { ...draft, [o]: base[o] * k };
  }
  set({ unreadable, draft });
  if (v === null) return;
  window.clearTimeout(editTimer);
  editTimer = window.setTimeout(async () => {
    const cur = currentSnap(); if (!cur) return;
    const values = get().draft ?? cur.values;
    const rid = ++reqId;
    const r = await computeFor(cur.model, values, get().assets);
    if (rid !== reqId) return;
    if (!r.ok) { set({ paramErrors: r.errors }); return; }
    const before = get().shown;
    const p = cur.model.parameters.find((x) => x.id === id);
    const changed = cur.model.parameters.filter((x) => Math.abs((values[x.id] ?? x.value) - (cur.values[x.id] ?? x.value)) > 1e-9);
    const prop = changed.length > 1 && !!p && (meshSizeParams(cur.model)?.includes(id) ?? false) && changed.every((x) => meshSizeParams(cur.model)!.includes(x.id));
    // Zurück auf den gespeicherten Wert (z. B. nach ungültiger Zwischeneingabe): kein eigener Verlaufseintrag
    if (!changed.length) { set({ shown: { model: cur.model, values: cur.values, result: r, triangles: r.triangles }, paramErrors: [], draft: get().draft === values ? null : get().draft }); scheduleChecks(); return; }
    const snap2: H.Snap = { model: cur.model, values, locked: cur.locked };
    set((st) => ({
      shown: { model: cur.model, values, result: r, triangles: r.triangles }, paramErrors: [], saveState: 'ungesichert',
      // Entwurf ist jetzt Teil des Verlaufs (außer es wurde inzwischen weitergetippt)
      draft: st.draft === values && !st.unreadable.length ? null : st.draft,
      history: H.pushState(st.history, { kind: 'edit', title: prop ? `${p!.label} ${fmt1(values[id])} ${p!.unit}, proportional` : changed.length === 1 && p ? `${p.label} ${fmt1(values[id])} ${p.unit}` : `${changed.length} Maße geändert`, detail: prop ? changed.map((x) => `${x.label} ${fmt1(values[x.id])}`).join(' · ') + ' mm' : p ? `${p.label}: ${fmt1(cur.values[id] ?? p.value)} → ${fmt1(values[id])} ${p.unit}` : undefined, paramId: id, snap: snap2 }, { coalesceMs: 1500 }),
    }));
    scheduleChecks();
    if (before) {
      const moved = r.derived.filter((d) => Math.abs((before.result.scope[d.id] ?? NaN) - d.value) > 1e-9).map((d) => d.id);
      if (moved.length) { set({ highlight: moved }); window.setTimeout(() => set({ highlight: [] }), 1200); }
    }
  }, usesMesh(snap.model) ? 250 : 40);
}

export function resetParam(id: string) {
  const m = currentModel(); const p = m?.parameters.find((x) => x.id === id);
  if (p) editParam(id, p.value);
}
export function revertDraft() { set({ draft: null, unreadable: [], paramErrors: [] }); }

/** Sperren ändert den aktuellen Zustand, legt aber keinen eigenen Verlaufseintrag an. */
export function toggleLock(id: string) {
  const h = get().history; const e = h.entries[h.cursor]; if (!e?.snap) return;
  const locked = e.snap.locked.includes(id) ? e.snap.locked.filter((x) => x !== id) : [...e.snap.locked, id];
  set({ history: H.updateEntry(h, e.id, { snap: { ...e.snap, locked } }), saveState: 'ungesichert' });
}

export async function acceptSuggestions(ids?: string[]) {
  const snap = currentSnap(); if (!snap) return;
  const values = currentValues();
  const take = ids ?? snap.model.parameters.filter((p) => p.source === 'vorschlag').map((p) => p.id);
  if (!take.length) return;
  const model: ModelDoc = { ...snap.model, parameters: snap.model.parameters.map((p) => (take.includes(p.id) ? { ...p, source: 'angegeben' as const, value: values[p.id] ?? p.value } : p)) };
  await commit({ kind: 'accept', title: take.length === 1 ? 'Vorschlag übernommen' : `${take.length} Vorschläge übernommen`, snap: { model, values, locked: snap.locked } });
}

// ---------- Verlauf ----------
async function goto(h: H.History) {
  const snap = H.current(h);
  const errs = await show(snap);
  if (errs) { notify('Dieser Stand lässt sich nicht mehr berechnen.', 'error', { details: errs }); return; }
  set({ history: h, saveState: 'ungesichert', compare: null });
}
export function undo() {
  const s = get();
  if (s.notice?.action) set({ notice: null });
  if (!H.canUndo(s.history) && s.previous) { restorePrevious(); return; }
  if (s.draft || s.unreadable.length) { revertDraft(); return; }
  void goto(H.undo(s.history));
}
export function redo() { void goto(H.redo(get().history)); }
export async function restoreEntry(id: string) {
  const h = H.restoreTo(get().history, id);
  if (h === get().history) return;
  await goto(h);
  notify('Früheren Stand wiederhergestellt. Rückgängig macht das ungeschehen.');
}
export async function compareEntry(id: string) {
  const s = get();
  const prev = H.before(s.history, id);
  if (!prev) { notify('Für diesen Schritt gibt es keinen früheren Stand.'); return; }
  const r = await computeFor(prev.model, prev.values, s.assets);
  if (!r.ok) { notify('Der frühere Stand lässt sich nicht mehr berechnen.', 'error'); return; }
  set({ compare: { triangles: r.triangles, label: prev.model.name } });
}
export const endCompare = () => set({ compare: null });

// ---------- Projekt ----------
function startFresh(title: string) {
  const s = get();
  // Leeres Projekt (z. B. direkt nach „Neu“) überschreibt das gesicherte vorherige nicht
  const prev = s.history.entries.length ? { history: s.history, assets: s.assets, title: s.title, projectPath: s.projectPath, saveState: s.saveState } : s.previous;
  // Das bisherige Bauteil dauerhaft ablegen (Projekt → Geschlossene Bauteile), nicht nur im einen Rückholplatz
  if (s.history.entries.length && H.current(s.history)) {
    const file = projectFileOf(s.history, s.assets, s.title);
    if (file) void closePart(JSON.stringify(file)).then((err) => { if (err) notify(`„${s.title}“ ließ sich nicht ablegen. Bitte über „Zurückholen“ wiederherstellen und speichern.`, 'error', { details: [err] }); });
  }
  set({ previous: prev, notice: s.notice?.action ? null : s.notice, history: H.emptyHistory(), assets: {}, title, projectPath: null, saveState: 'leer', question: null, newPartHint: null, compare: null, tool: 'orbit', focusGroup: null });
  return prev;
}
function restorePrevious() {
  const p = get().previous; if (!p) return;
  set({ history: p.history, assets: p.assets, title: p.title, projectPath: p.projectPath, saveState: p.saveState, previous: null, question: null });
  void show(H.current(p.history), { fit: true, assets: p.assets });
  notify(`„${p.title}“ wiederhergestellt.`);
}
export function newProject() {
  if (get().busy) { notify('Claude arbeitet noch. Erst abbrechen oder warten.'); return; }
  const prev = startFresh('Neues Bauteil');
  void show(null);
  if (prev) notify(`Neues Bauteil begonnen. „${prev.title}“ liegt unter Projekt → Geschlossene Bauteile.`, 'info', { action: { label: 'Zurückholen', run: restorePrevious } });
}

export async function loadTemplate(t: { name: string; model: ModelDoc }) {
  set({ dialog: null });
  if (get().busy) { notify('Claude arbeitet noch. Erst abbrechen oder warten.'); return; }
  // Werte einer Vorlage sind Vorgaben der Vorlage, keine Vorschläge von Claude
  const model: ModelDoc = { ...t.model, parameters: t.model.parameters.map((p) => (p.source === 'vorschlag' ? { ...p, source: 'angegeben' as const } : p)) };
  const snap: H.Snap = { model, values: defaultValues(model), locked: [] };
  const errs = await show(snap, { fit: true, assets: {} });
  if (errs) { notify('Diese Vorlage lässt sich nicht berechnen.', 'error', { details: errs }); return; }
  const prev = startFresh(t.name);
  set((s) => ({ history: H.pushState(s.history, { kind: 'template', title: `Vorlage „${t.name}“`, detail: `${t.model.parameters.length} Maße`, snap }), saveState: 'ungesichert' }));
  if (prev) notify(`Vorlage „${t.name}“ geladen. „${prev.title}“ liegt unter Projekt → Geschlossene Bauteile.`, 'info', { action: { label: 'Zurückholen', run: restorePrevious } });
}

function usedAssets(h: H.History, assets: Assets) {
  const refs = new Set<string>();
  const scan = (n: GeoNode) => { if (n.type === 'mesh') refs.add(n.ref); if ('children' in n) n.children.forEach(scan); };
  for (const e of h.entries) if (e.snap) scan(e.snap.model.geometry);
  return Object.fromEntries(Object.entries(assets).filter(([k]) => refs.has(k)));
}
function projectFileOf(history: H.History, assets: Assets, title: string) {
  const snap = H.current(history); if (!snap) return null;
  const a = usedAssets(history, assets);
  return makeProject(snap.model, snap.values, { title, locked: snap.locked, history, ...(Object.keys(a).length ? { assets: Object.fromEntries(Object.entries(a).map(([k, m]) => [k, enc(m)])) } : {}) });
}
const projectFile = () => { const s = get(); return projectFileOf(s.history, s.assets, s.title); };
/** Meldet einen Schreibfehler mit Ursache und dem Ausweg „Speichern unter …“ */
function writeFailed(what: string, e: unknown) {
  const msg = e instanceof SaveError ? e.message : (e as Error)?.message ?? String(e);
  notify(`${what} fehlgeschlagen.`, 'error', { details: [msg], action: { label: 'Speichern unter …', run: () => void save(true) } });
}
export async function save(as = false) {
  const p = projectFile(); if (!p) { notify('Es gibt noch nichts zu speichern.'); return; }
  const s = get();
  let target: string | null;
  try { target = await saveAs(`${fileName(s.title)}.json`, JSON.stringify(p), 'json', as ? undefined : s.projectPath ?? undefined); }
  catch (e) { writeFailed('Speichern', e); return; }
  if (target) { set({ projectPath: isDesktop ? target : null, saveState: 'gesichert' }); notify(`Gespeichert: ${baseName(target)}`, 'ok'); refreshRecent(); }
}
export async function loadProjectText(path: string, text: string, opts: { quiet?: boolean } = {}): Promise<boolean> {
  const p = parseProject(text);
  if (!p.ok) { notify(`„${baseName(path)}“ lässt sich nicht öffnen.`, 'error', { details: p.errors }); return false; }
  let assets: Assets = {};
  try { assets = Object.fromEntries(Object.entries(p.project.assets).map(([k, x]) => [k, decodeMesh(x)])); }
  catch (e) { notify(`„${baseName(path)}“: eingebettetes Netz ist beschädigt.`, 'error', { details: [(e as Error).message] }); return false; }
  let history = p.project.history ?? H.pushState(H.emptyHistory(), { kind: 'open', title: `Geöffnet: ${baseName(path)}`, snap: { model: p.project.model, values: p.project.values, locked: p.project.locked } });
  // Ältere Importe mit Prozent-Skalierung auf Zielmaße in mm umstellen
  const original = history;
  const sizes = Object.fromEntries(Object.entries(assets).map(([k, m]) => [k, m.info.size])) as Record<string, [number, number, number]>;
  if (Object.keys(sizes).length) {
    history = { ...history, entries: history.entries.map((e) => {
      if (!e.snap) return e;
      const u = upgradeImportScale(e.snap.model, e.snap.values, sizes);
      return u ? { ...e, snap: { ...e.snap, model: u.doc, values: u.values, locked: e.snap.locked.filter((id) => id !== 'skalierung') } } : e;
    }) };
  }
  const fallback = { model: p.project.model, values: p.project.values, locked: p.project.locked };
  let errs = await show(H.current(history) ?? fallback, { fit: true, assets });
  // Scheitert nur die Umstellung auf mm, das Projekt im alten Prozent-Format öffnen statt gar nicht
  if (errs && history !== original && !(await show(H.current(original) ?? fallback, { fit: true, assets }))) { history = original; errs = null; }
  if (errs) { notify(`„${baseName(path)}“ enthält eine Geometrie, die sich nicht berechnen lässt.`, 'error', { details: errs }); return false; }
  if (!opts.quiet) startFresh(p.project.title || p.project.model.name);
  // Nur ein echter, absoluter Pfad wird zum Speicherort (ein gezogener Dateiname ohne Ordner nicht)
  const realPath = isDesktop && !opts.quiet && /^([a-zA-Z]:[\\/]|\\\\|\/)/.test(path) ? path : null;
  set({ history, assets, title: p.project.title || p.project.model.name, projectPath: realPath, saveState: opts.quiet || !realPath ? 'ungesichert' : 'gesichert', question: null });
  return true;
}
export async function open() {
  if (get().busy) { notify('Claude arbeitet noch. Erst abbrechen oder warten.'); return; }
  const f = await openProjectDialog();
  if (f) await loadProjectText(f.path, f.text);
  refreshRecent();
}
export async function openRecent(path: string) {
  if (get().busy) { notify('Claude arbeitet noch. Erst abbrechen oder warten.'); return; }
  const r = await desktop!.readFile(path);
  if ('error' in r) notify(r.error, 'error'); else await loadProjectText(r.path, r.text);
}
/** Geschlossenes Bauteil wieder öffnen (das aktuelle wird dabei seinerseits abgelegt) */
export async function openClosed(id: string, title: string) {
  if (get().busy) { notify('Claude arbeitet noch. Erst abbrechen oder warten.'); return; }
  const t = await readClosed(id);
  if (!t) { notify(`„${title}“ ist nicht mehr vorhanden.`, 'error'); return; }
  set({ dialog: null });
  if (await loadProjectText(title, t)) set({ saveState: 'ungesichert' });
}
export const setTitle = (title: string) => set({ title, saveState: get().shown ? 'ungesichert' : get().saveState });

// ---------- Export ----------
const make3mf = () => { const s = get().shown!; const b = trianglesTo3mf(s.triangles, s.model.name); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
function exportMark(title: string) {
  const s = get(); const sh = s.shown!; const size = sh.result.bbox.size;
  const n = s.history.entries.filter((e) => e.snap).indexOf(s.history.entries[s.history.cursor]) + 1;
  set({ history: H.pushMark(s.history, { kind: 'export', title, detail: `Stand ${n} · ${size.map(fmt1).join(' × ')} mm` }) });
  try { localStorage.setItem('dk.lastExport', title.startsWith('STL') ? 'stl' : title.startsWith('3MF') ? '3mf' : 'slicer'); } catch { /* egal */ }
}
function staleWarning() { if (isStale()) notify('Hinweis: Exportiert wurde der letzte gültige Stand, nicht die ungültige Eingabe.', 'info'); }
export async function exportStl() {
  const s = get(); if (!s.shown) return;
  let target: string | null;
  try { target = await saveAs(`${fileName(s.title)}.stl`, trianglesToStl(s.shown.triangles, s.shown.model.name), 'stl'); }
  catch (e) { notify('STL-Export fehlgeschlagen.', 'error', { details: [(e as Error).message, 'Anderen Ordner wählen.'] }); return; }
  if (target) { exportMark('STL exportiert'); notify(`STL gespeichert: ${baseName(target)}`, 'ok'); staleWarning(); }
}
export async function export3mf() {
  const s = get(); if (!s.shown) return;
  let target: string | null;
  try { target = await saveAs(`${fileName(s.title)}.3mf`, make3mf(), '3mf'); }
  catch (e) { notify('3MF-Export fehlgeschlagen.', 'error', { details: [(e as Error).message, 'Anderen Ordner wählen.'] }); return; }
  if (target) { exportMark('3MF exportiert'); notify(`3MF gespeichert: ${baseName(target)}`, 'ok'); staleWarning(); }
}
let detectedSlicer: string | null | undefined;
export async function slicerName(): Promise<string | null> {
  if (!desktop) return null;
  const st = get().settings.slicerPath;
  if (st) return st;
  if (detectedSlicer === undefined) detectedSlicer = await desktop.detectSlicer();
  return detectedSlicer;
}
export const prettySlicer = (p: string) => baseName(p).replace(/\.exe$/i, '').replace(/^bambu-studio$/i, 'Bambu Studio').replace(/^orca-slicer$/i, 'OrcaSlicer').replace(/^prusa-slicer$/i, 'PrusaSlicer');
export async function sendToSlicer() {
  const s = get(); if (!s.shown || !desktop) return;
  const file = await desktop.tempWrite(`${fileName(s.title)}.3mf`, make3mf());
  if (typeof file !== 'string') { notify('Die Datei für den Slicer ließ sich nicht schreiben.', 'error', { details: [file.error] }); return; }
  const slicer = await slicerName();
  const err = slicer ? await desktop.openWith(slicer, file) : await desktop.openPath(file);
  if (err) { notify('Der Slicer ließ sich nicht starten.', 'error', { details: [err, 'Pfad in den Einstellungen prüfen.'] }); return; }
  exportMark(slicer ? `An ${prettySlicer(slicer)} gesendet` : 'Mit Standardprogramm geöffnet');
  notify(slicer ? `An ${prettySlicer(slicer)} übergeben` : 'Mit dem Standardprogramm für 3MF geöffnet', 'ok');
  staleWarning();
}

// ---------- Claude ----------
let abort: AbortController | null = null;
export const cancelGeneration = () => abort?.abort();
const meshInfo = (m: ModelDoc) => {
  const a = usedAssets({ entries: [{ id: '', kind: 'edit', time: 0, title: '', snap: { model: m, values: {}, locked: [] } }], cursor: 0 }, get().assets);
  return Object.keys(a).length ? Object.fromEntries(Object.entries(a).map(([k, x]) => [k, { name: x.name, size: x.info.size, triangles: x.info.triangles, closed: x.info.closed }])) : undefined;
};

/**
 * Text an Claude schicken. Ohne Modell → neues Bauteil. Mit Modell → Änderung; klingt der Text nach einem neuen
 * Teil, fragt die App vorher (newPartHint). `mode` erzwingt die Art.
 */
export async function send(text: string, opts: { mode?: 'new' | 'change'; allowSuggestions?: boolean } = {}) {
  const s = get();
  if (s.busy) return;
  const snap = currentSnap();
  const t = text.trim();
  if (!t && !opts.allowSuggestions) return;
  if (t.length > MAX_PROMPT) { notify(`Der Text ist zu lang: ${t.length} von höchstens ${MAX_PROMPT} Zeichen.`, 'error'); return; }
  if (!s.online) { pushError('nonet', { prompt: t, retryMode: s.question ? 'answer' : snap && opts.mode !== 'new' ? 'change' : 'new' }); return; }
  if (!s.question && snap && !opts.mode && looksLikeNewPart(t, snap.model)) { set({ newPartHint: t }); return; }
  set({ newPartHint: null });
  const isChange = !s.question && !!snap && opts.mode !== 'new';
  const values = currentValues();
  const body = isChange
    ? { prompt: t, model: snap!.model, values, locked: snap!.locked, image: s.image?.dataUrl, meshes: meshInfo(snap!.model) }
    : s.question
      ? { prompt: t || 'Bitte fehlende Maße als Vorschlagswerte ergänzen.', clarification: { originalPrompt: s.question.originalPrompt, questions: s.question.questions }, allowSuggestions: opts.allowSuggestions, image: s.image?.dataUrl }
      : { prompt: t, allowSuggestions: opts.allowSuggestions, image: s.image?.dataUrl };
  const hadImage = !!s.image;
  const sentImage = s.image;
  const sentQuestion = s.question;
  const retryMode: 'new' | 'change' | 'answer' = s.question ? 'answer' : isChange ? 'change' : 'new';
  const shownPrompt = t || 'Vorschlagswerte verwenden';
  if (s.question) set((st) => ({ history: H.updateEntry(st.history, st.question!.entryId, { answered: true }) }));
  set((st) => ({ busy: { startedAt: Date.now(), prompt: shownPrompt, isChange }, image: null, prompt: '', historyOpen: st.historyOpen || (!!snap && window.innerWidth >= 1200) }));
  const ac = new AbortController(); abort = ac;
  const t0 = Date.now();
  try {
    const { response } = await generateModel(body, ac.signal);
    if (response.status === 'rueckfrage') {
      const h = H.pushMark(get().history, { kind: 'question', title: 'Claude fragt nach', prompt: shownPrompt, hadImage, questions: response.fragen, hints: response.hinweise ?? [] });
      set({ history: h, question: { entryId: h.entries[h.entries.length - 1].id, originalPrompt: get().question?.originalPrompt ?? t, questions: response.fragen } });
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
    const entry = {
      kind: (isChange ? 'ai' : 'create') as H.EntryKind, title: isChange ? m.name : `Erstellt: ${m.name}`, prompt: shownPrompt, hadImage, hints, diff: d?.entries, unchanged: d?.unchanged, durationMs: Date.now() - t0,
      detail: isChange ? undefined : `${m.parameters.length} Maße${sugg ? `, ${sugg} vorgeschlagen` : ''}`,
      snap: { model: m, values: v, locked: isChange ? snap!.locked.filter((id) => m.parameters.some((p) => p.id === id)) : [] },
    };
    if (!isChange) {
      const errs0 = await show(entry.snap, { fit: true, assets: {} });
      if (errs0) { pushError('request', { message: 'Das neue Modell lässt sich nicht berechnen.', details: errs0, prompt: shownPrompt, retryMode }); restoreInput(t, sentImage, sentQuestion); return; }
      startFresh(m.name);
      set((st) => ({ history: H.pushState(st.history, entry), saveState: 'ungesichert', question: null }));
    } else {
      const errs = await commit(entry);
      if (errs) { pushError('request', { message: 'Die Änderung lässt sich nicht berechnen. Das Modell bleibt, wie es war.', details: errs, prompt: shownPrompt, retryMode }); restoreInput(t, sentImage, sentQuestion); return; }
      set({ question: null });
    }
    const r = get().shown?.result;
    if (r && r.bodies !== 1) notify(`Achtung: Das Modell besteht aus ${r.bodies} getrennten Körpern.`, 'error');
  } catch (e) {
    const err = e instanceof ApiError ? e : new ApiError((e as Error).message, [], 'unknown');
    if (err.kind === 'aborted') set((st) => ({ history: H.pushMark(st.history, { kind: 'note', level: 'info', title: 'Abgebrochen', detail: 'Der Text steht wieder in der Eingabezeile.', prompt: shownPrompt, retryMode, errorKind: 'aborted' }) }));
    else pushError(err.kind, { message: err.message, details: err.details, prompt: shownPrompt, retryMode, ...err.extra });
    restoreInput(t, sentImage, sentQuestion);
    // Status sofort an den echten Zustand anpassen (UX-036)
    if (err.kind === 'offline') set({ cli: null });
    else if (err.kind !== 'aborted') void refreshCli(err.kind === 'auth' || err.kind === 'missing');
  } finally { set({ busy: null }); abort = null; }
}
export const MAX_PROMPT = 4000;
/** Nach Fehler oder Abbruch: Text, Bild und offene Rückfrage zurück, damit nichts neu getippt werden muss (UX-063) */
function restoreInput(text: string, image: AppStateImage, question: AppStateQuestion) {
  set((st) => ({
    prompt: st.prompt.trim() ? st.prompt : text, image: st.image ?? image,
    ...(question ? { question, history: H.updateEntry(st.history, question.entryId, { answered: false }) } : {}),
  }));
}
type AppStateImage = ReturnType<typeof get>['image'];
type AppStateQuestion = ReturnType<typeof get>['question'];
function pushError(kind: ErrorKind, o: { message?: string; details?: string[]; prompt?: string; retryMode?: 'new' | 'change' | 'answer'; resetAt?: number; cli?: string }) {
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
export function dismissQuestion() { const q = get().question; if (!q) return; set((s) => ({ question: null, history: H.updateEntry(s.history, q.entryId, { answered: true }) })); }

// ---------- Bilder ----------
function shrinkImage(dataUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1568 / Math.max(img.width, img.height));
      if (k === 1 && dataUrl.length < 1_500_000) { resolve(dataUrl); return; }
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}
export async function takeImage(name: string, dataUrl: string) {
  try { set({ image: { name, dataUrl: await shrinkImage(dataUrl) } }); } catch { notify('Das Bild ließ sich nicht lesen.', 'error'); }
}
export async function pickImage() {
  if (desktop) { const img = await desktop.readImage(); if (img) void takeImage(img.name, img.dataUrl); return; }
  const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/png,image/jpeg,image/webp';
  input.onchange = () => { const f = input.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => void takeImage(f.name, String(r.result)); r.readAsDataURL(f); };
  input.click();
}
export const clearImage = () => set({ image: null });

// ---------- Import ----------
export async function importFile(f: File) {
  const format = detectFormat(f.name);
  if (!format) { notify('Unterstützt werden STL, OBJ, 3MF und STEP (.stp, .step).', 'error'); return; }
  if (f.size > 150 * 1024 * 1024) { notify('Die Datei ist größer als 150 MB.', 'error'); return; }
  set({ importing: f.name });
  try {
    const buf = await f.arrayBuffer();
    const name = f.name.replace(/\.[^.]+$/, '');
    if (format === '3mf') {
      const r = await parse3mf(buf);
      const warnings = r.warnings ?? [];
      if (r.objects.length > 1) { set({ pick3mf: { file: f.name, objects: r.objects, skipped: r.skipped, warnings } }); return; }
      await finishImport(r.objects[0].triangles, f.name, r.objects[0].name || name, format, r.skipped, warnings);
      return;
    }
    const tris = format === 'stl' ? parseStl(buf) : format === 'obj' ? parseObj(new TextDecoder().decode(buf)) : occtToTriangles(await readStep(buf) as Parameters<typeof occtToTriangles>[0]);
    await finishImport(tris, f.name, name, format, []);
  } catch (e) {
    notify(`„${f.name}“ ließ sich nicht importieren.`, 'error', { details: [(e as Error).message] });
  } finally { set({ importing: null }); }
}
export async function choose3mf(objs: ThreeMfObject[], label: string) {
  const p = get().pick3mf; if (!p) return;
  set({ pick3mf: null, importing: p.file });
  try { await finishImport(objs.length === 1 ? objs[0].triangles : mergeObjects(objs), p.file, label, '3mf', p.skipped, p.warnings); }
  catch (e) { notify(`„${p.file}“ ließ sich nicht importieren.`, 'error', { details: [(e as Error).message] }); }
  finally { set({ importing: null }); }
}
async function finishImport(tris: Float32Array, file: string, name: string, format: ImportedMesh['format'], skipped: string[], warnings: string[] = []) {
  const mesh = finishMesh(tris, name, format);
  const doc = importModel(mesh);
  const snap: H.Snap = { model: doc, values: defaultValues(doc), locked: [] };
  const assets = { import1: mesh };
  const errs = await show(snap, { fit: true, assets });
  if (errs) throw new Error(errs[0]);
  startFresh(name);
  const i = mesh.info;
  const hints = [
    i.closed ? 'Netz geschlossen: Bohrungen und Anbauten funktionieren.' : `Netz nicht geschlossen (${i.openEdges} offene Kanten). Anzeige und Export gehen, Bohrungen können fehlschlagen.`,
    ...warnings,
    ...(i.triangles > SLOW_TRIANGLES ? ['Sehr feines Netz: Änderungen können einige Sekunden dauern.'] : []),
    ...(skipped.length ? [`Nicht übernommen: ${skipped.slice(0, 6).join(', ')}${skipped.length > 6 ? ' …' : ''}`] : []),
    'Die Form ist fest. Skalieren und Drehen geht rechts, Bohrungen über „Einfügen“ oder per Text.',
  ];
  set((s) => ({ assets, history: H.pushState(s.history, { kind: 'import', title: `Importiert: ${file}`, detail: `${i.size.map(fmt1).join(' × ')} mm · ${i.triangles.toLocaleString('de-DE')} Dreiecke`, hints, snap }), saveState: 'ungesichert' }));
  // Überraschende Fälle (z. B. Vasenmodus, offenes Netz) zusätzlich sichtbar melden, nicht nur im Verlauf
  const loud = [...warnings, ...(i.closed ? [] : [hints[0]])];
  if (loud.length) notify(`Import: ${loud[0]}`, 'info', { details: loud.slice(1) });
}
export function pickImport() {
  const input = document.createElement('input'); input.type = 'file'; input.accept = '.stl,.obj,.3mf,.stp,.step';
  input.onchange = () => { const f = input.files?.[0]; if (f) void importFile(f); };
  input.click();
}

// ---------- Werkzeuge und Elemente ----------
export function setTool(tool: Tool) {
  const s = get();
  if (!s.shown && tool !== 'orbit') return;
  set({ tool: s.tool === tool && tool !== 'orbit' ? 'orbit' : tool, measurement: null });
}
export const setInsert = (p: Partial<ReturnType<typeof get>['insert']>) => set((s) => ({ insert: { ...s.insert, ...p } }));

export async function placeAt(hit: DropHit, itemId: string) {
  const s = get(); const snap = currentSnap();
  const item = PALETTE.find((x) => x.id === itemId);
  if (!s.shown || !snap || !item) return;
  if (hit.normal.every((x) => x === 0)) { notify('Das Element muss auf dem Bauteil abgelegt werden.'); return; }
  if (isStale()) { notify('Erst die ungültige Eingabe korrigieren, dann Elemente einfügen.', 'error'); return; }
  const spec = { ...item.spec, ...(item.spec.kind === 'hole' && s.insert.diameter ? { diameter: s.insert.diameter } : {}) };
  const res = placeElement(snap.model, snap.values, s.shown.result.scope, hit, spec, s.insert.standard);
  if ('error' in res) { notify(res.error, 'error'); return; }
  const errs = await commit({ kind: 'element', title: res.group, detail: res.message.replace(res.group, '').trim(), snap: { model: res.model, values: res.values, locked: snap.locked } });
  if (errs) { notify('Das Element passt hier nicht.', 'error', { details: errs }); return; }
  set({ focusGroup: res.group, highlight: res.newIds });
  window.setTimeout(() => set({ highlight: [] }), 1500);
}
export async function removeGroup(g: string) {
  const snap = currentSnap(); if (!snap) return;
  const m = removeElement(snap.model, g);
  const v = Object.fromEntries(Object.entries(snap.values).filter(([id]) => m.parameters.some((p) => p.id === id)));
  const errs = await commit({ kind: 'remove', title: `${g} entfernt`, snap: { model: m, values: v, locked: snap.locked.filter((id) => id in v) } });
  if (errs) notify('Entfernen nicht möglich.', 'error', { details: errs });
  else notify(`„${g}“ entfernt.`, 'info', { action: { label: 'Rückgängig', run: undo } });
}

// ---------- Ansicht ----------
let viewerSetView: ((v: ViewName) => void) | null = null;
export const registerViewer = (f: ((v: ViewName) => void) | null) => { viewerSetView = f; };
export function setView(v: ViewName) { set({ view: v }); viewerSetView?.(v); }
export const toggleDisplay = (k: 'dims' | 'edges' | 'grid') => set((s) => ({ display: { ...s.display, [k]: !s.display[k] } }));
export function toggleRatioLock() { set((s) => ({ ratioLock: !s.ratioLock })); }
export function toggleHistory() { const o = !get().historyOpen; set({ historyOpen: o }); try { localStorage.setItem('dk.historyOpen', o ? '1' : '0'); } catch { /* egal */ } }

// ---------- Einstellungen, CLI ----------
export const refreshCli = (fresh = false) => backendStatus(fresh).then((cli) => set({ cli }));
/** Billige Prüfung bei Fensterfokus: Dienst erreichbar? Nur wenn sich etwas geändert hat, den CLI-Status neu holen. */
export async function checkLive() {
  const ok = await ping();
  if (!ok) { set({ cli: null }); return; }
  if (get().cli === null || get().cli === undefined) void refreshCli();
}
export const setOnline = (online: boolean) => set({ online });
export const refreshRecent = () => { desktop?.recent().then((recent) => set({ recent })); };
const systemDark = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
export function applyTheme(st: AppSettings = get().settings) {
  const dark = st.theme === 'dunkel' ? true : st.theme === 'hell' ? false : !!systemDark();
  set({ dark });
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}
export async function loadSettings() {
  try { const s = await getSettings(); set({ settings: s.settings }); applyTheme(s.settings); } catch { applyTheme({}); }
}
export async function saveSettings(st: AppSettings) {
  const saved = await putSettings(st); set({ settings: saved }); applyTheme(saved); detectedSlicer = undefined; refreshCli();
}

// ---------- Automatische Sicherung ----------
let autosaveTimer: number | undefined;
let autosavePending = false;
const autosaveText = () => { const p = projectFile(); if (!p) return null; const s = get(); return JSON.stringify({ ...p, path: s.projectPath, saveState: s.saveState }); };
export function scheduleAutosave() {
  window.clearTimeout(autosaveTimer);
  autosavePending = true;
  autosaveTimer = window.setTimeout(() => void flushAutosave(), 800);
}
/** Sicherung sofort schreiben (beim Schließen). Ein Fehler erscheint in der Kopfzeile, nie still. */
export async function flushAutosave(): Promise<boolean> {
  window.clearTimeout(autosaveTimer);
  if (!autosavePending) return true;
  autosavePending = false;
  const text = autosaveText(); if (!text) return true;
  const err = await storeAutosave(text);
  set({ autosaveError: err });
  if (err) { autosavePending = true; return false; }
  return true;
}
/** Browserfenster wird geschlossen: ausstehende Sicherung ohne Warten abschicken */
export function beaconFlush() {
  if (!autosavePending || isDesktop) return;
  const text = autosaveText(); if (text && beaconAutosave(text)) autosavePending = false;
}
/** Schließen der Desktop-App: sichern; läuft eine Generierung, erst nachfragen (UX-013) */
export async function requestClose(): Promise<'ok' | 'wait'> {
  if (get().busy) { set({ dialog: 'quit' }); return 'wait'; }
  await flushAutosave();
  return 'ok';
}
export async function quitNow() {
  cancelGeneration();
  set({ dialog: null });
  await flushAutosave();
  desktop?.closeReply?.('ok');
}
const CRASH_KEY = 'ms.restoreCrashes';
const crashes = () => { try { return Number(localStorage.getItem(CRASH_KEY) || 0); } catch { return 0; } };
const setCrashes = (n: number) => { try { localStorage.setItem(CRASH_KEY, String(n)); } catch { /* egal */ } };
/** Wiederherstellung beim Start. Hat die Sicherung zweimal in Folge zum Absturz geführt, wird gefragt statt geladen (UX-070). */
export async function restoreAutosave(force = false) {
  const t = await loadAutosave(); if (!t) return;
  if (!force && crashes() >= 2) {
    notify('Die automatische Sicherung hat beim Laden zweimal einen Fehler ausgelöst und wurde nicht geöffnet.', 'error', { action: { label: 'Trotzdem laden', run: () => void restoreAutosave(true) } });
    return;
  }
  setCrashes(crashes() + 1);
  try {
    const j = JSON.parse(t);
    const ok = await loadProjectText('Automatische Sicherung', t, { quiet: true });
    if (ok) set({ projectPath: j.path ?? null, saveState: j.saveState ?? 'ungesichert' });
  } catch { /* beschädigte Sicherung ignorieren */ }
  // Hat die Oberfläche das Bauteil 3 s lang ohne Absturz gezeigt, gilt die Wiederherstellung als gelungen
  window.setTimeout(() => setCrashes(0), 3000);
}
export const restoreCrashCount = crashes;
