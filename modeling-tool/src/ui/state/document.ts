/** Bauteil als Dokument: neu, Vorlage, öffnen, speichern, ablegen; automatische Sicherung. */
import * as H from '../../core/history';
import { upgradeImportScale, decodeMesh } from '../../core/importers';
import { defaultValues, type GeoNode, type ModelDoc } from '../../core/model';
import { makeProject, parseProject } from '../../core/project';
import { beaconAutosave, closePart, loadAutosave, readClosed, storeAutosave } from '../api';
import { baseName, desktop, fileName, isDesktop, openProjectDialog, saveAs, SaveError } from '../platform';
import { newDocId, get, set, type Assets } from './store';
import { enc, notify, show } from './core';
import { cancelGeneration, genDispatch } from './generation';
import { refreshRecent } from './settings';

// ---------- Projekt ----------
export function startFresh(title: string) {
  const s = get();
  // Leeres Projekt (z. B. direkt nach „Neu“) überschreibt das gesicherte vorherige nicht
  const prev = s.history.entries.length ? { docId: s.docId, history: s.history, assets: s.assets, title: s.title, projectPath: s.projectPath, saveState: s.saveState } : s.previous;
  // Das bisherige Bauteil dauerhaft ablegen (Projekt → Geschlossene Bauteile), nicht nur im einen Rückholplatz
  if (s.history.entries.length && H.current(s.history)) {
    const file = projectFileOf(s.history, s.assets, s.title);
    if (file) void closePart(JSON.stringify(file)).then((err) => { if (err) notify(`„${s.title}“ ließ sich nicht ablegen. Bitte über „Zurückholen“ wiederherstellen und speichern.`, 'error', { details: [err] }); });
  }
  // Eine offene Rückfrage gehört zum bisherigen Bauteil; eine laufende Anfrage bleibt an ihr Bauteil gebunden (UX-066)
  if (s.gen.phase === 'question') genDispatch({ type: 'dismiss' });
  set({ docId: newDocId(), previous: prev, notice: s.notice?.action ? null : s.notice, history: H.emptyHistory(), assets: {}, title, projectPath: null, saveState: 'leer', newPartHint: null, compare: null, tool: 'orbit', focusGroup: null });
  return prev;
}
export function restorePrevious() {
  const p = get().previous; if (!p) return;
  if (get().gen.phase === 'question') genDispatch({ type: 'dismiss' });
  set({ docId: p.docId, history: p.history, assets: p.assets, title: p.title, projectPath: p.projectPath, saveState: p.saveState, previous: null });
  void show(H.current(p.history), { fit: true, assets: p.assets });
  notify(`„${p.title}“ wiederhergestellt.`);
}
export function newProject() {
  const prev = startFresh('Neues Bauteil');
  void show(null);
  if (prev) notify(`Neues Bauteil begonnen. „${prev.title}“ liegt unter Projekt → Geschlossene Bauteile.`, 'info', { action: { label: 'Zurückholen', run: restorePrevious } });
}

export async function loadTemplate(t: { name: string; model: ModelDoc }) {
  set({ dialog: null });
  // Werte einer Vorlage sind Vorgaben der Vorlage, keine Vorschläge von Claude
  const model: ModelDoc = { ...t.model, parameters: t.model.parameters.map((p) => (p.source === 'vorschlag' ? { ...p, source: 'angegeben' as const } : p)) };
  const snap: H.Snap = { model, values: defaultValues(model), locked: [] };
  const errs = await show(snap, { fit: true, assets: {} });
  if (errs) { notify('Diese Vorlage lässt sich nicht berechnen.', 'error', { details: errs }); return; }
  const prev = startFresh(t.name);
  set((s) => ({ history: H.pushState(s.history, { kind: 'template', title: `Vorlage „${t.name}“`, detail: `${t.model.parameters.length} Maße`, snap }), saveState: 'ungesichert' }));
  if (prev) notify(`Vorlage „${t.name}“ geladen. „${prev.title}“ liegt unter Projekt → Geschlossene Bauteile.`, 'info', { action: { label: 'Zurückholen', run: restorePrevious } });
}

export function usedAssets(h: H.History, assets: Assets) {
  const refs = new Set<string>();
  const scan = (n: GeoNode) => { if (n.type === 'mesh') refs.add(n.ref); if ('children' in n) n.children.forEach(scan); };
  for (const e of h.entries) if (e.snap) scan(e.snap.model.geometry);
  return Object.fromEntries(Object.entries(assets).filter(([k]) => refs.has(k)));
}
export function projectFileOf(history: H.History, assets: Assets, title: string) {
  const snap = H.current(history); if (!snap) return null;
  const a = usedAssets(history, assets);
  return makeProject(snap.model, snap.values, { title, locked: snap.locked, history, ...(Object.keys(a).length ? { assets: Object.fromEntries(Object.entries(a).map(([k, m]) => [k, enc(m)])) } : {}) });
}
export const projectFile = () => { const s = get(); return projectFileOf(s.history, s.assets, s.title); };
/** Meldet einen Schreibfehler mit Ursache und dem Ausweg „Speichern unter …“ */
export function writeFailed(what: string, e: unknown) {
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
  set({ history, assets, title: p.project.title || p.project.model.name, projectPath: realPath, saveState: opts.quiet || !realPath ? 'ungesichert' : 'gesichert' });
  return true;
}
export async function open() {
  const f = await openProjectDialog();
  if (f) await loadProjectText(f.path, f.text);
  refreshRecent();
}
export async function openRecent(path: string) {
  const r = await desktop!.readFile(path);
  if ('error' in r) notify(r.error, 'error'); else await loadProjectText(r.path, r.text);
}
/** Geschlossenes Bauteil wieder öffnen (das aktuelle wird dabei seinerseits abgelegt) */
export async function openClosed(id: string, title: string) {
  const t = await readClosed(id);
  if (!t) { notify(`„${title}“ ist nicht mehr vorhanden.`, 'error'); return; }
  set({ dialog: null });
  if (await loadProjectText(title, t)) set({ saveState: 'ungesichert' });
}
export const setTitle = (title: string) => set({ title, saveState: get().shown ? 'ungesichert' : get().saveState });


// ---------- Automatische Sicherung ----------
let autosaveTimer: number | undefined;
let autosavePending = false;
export const autosaveText = () => { const p = projectFile(); if (!p) return null; const s = get(); return JSON.stringify({ ...p, path: s.projectPath, saveState: s.saveState }); };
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
export const CRASH_KEY = 'ms.restoreCrashes';
export const crashes = () => { try { return Number(localStorage.getItem(CRASH_KEY) || 0); } catch { return 0; } };
export const setCrashes = (n: number) => { try { localStorage.setItem(CRASH_KEY, String(n)); } catch { /* egal */ } };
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
