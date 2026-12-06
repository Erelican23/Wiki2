/**
 * Bauteilbibliothek in der Oberfläche (UX-011): automatisches Speichern jedes Bauteils, Liste, Papierkorb,
 * Wiederherstellen der letzten Sitzung, Schließen ohne Verlust.
 */
import * as H from '../../core/history';
import { packMorph } from '../../core/morphFile';
import { listLibrary, listTrash, readLibrary, restoreLibrary, trashLibrary, writeLibrary, writeThumb, type LibEntry } from '../api';
import { desktop, isDesktop } from '../platform';
import { renderThumb } from '../thumbs';
import { get, set, type AppState } from './store';
import { notify, show } from './core';
import { cancelGeneration } from './generation';
import { flushEdits } from './params';
import { legacyJson, loadProjectBytes, newProject, projectOf, usedAssets } from './document';

const OPEN_KEY = 'ms.openDoc';
export const rememberOpenDoc = (id: string | null) => { try { if (id) localStorage.setItem(OPEN_KEY, id); else localStorage.removeItem(OPEN_KEY); } catch { /* egal */ } };
const openDocId = () => { try { return localStorage.getItem(OPEN_KEY); } catch { return null; } };

/** .morph-Inhalt eines Zustands. Alles Nötige wird sofort gelesen, damit ein Dokumentwechsel währenddessen nichts vermischt. */
export async function serialize(s: Pick<AppState, 'history' | 'assets' | 'title'>, thumb?: Uint8Array): Promise<Uint8Array> {
  const p = projectOf(s.history, s.title);
  if (!p) throw new Error('Kein Stand vorhanden.');
  return packMorph(p, usedAssets(s.history, s.assets), thumb);
}

export function upsertLibraryEntry(e: LibEntry) {
  set((s) => ({ library: [e, ...(s.library ?? []).filter((x) => x.id !== e.id)].sort((a, b) => b.time - a.time) }));
}
export async function refreshLibrary() {
  const list = await listLibrary();
  if (list) set({ library: list });
  return list;
}
export async function refreshTrash() { set({ trash: await listTrash() }); }

// ---------- automatisch speichern ----------
let timer: number | undefined;
let pending = false;
let lastSaved: { docId: string; history: H.History; title: string } | null = null;
let lastThumb: { docId: string; tris: Float32Array; at: number } | null = null;
let chain: Promise<unknown> = Promise.resolve();

export function scheduleAutosave() {
  window.clearTimeout(timer);
  pending = true;
  timer = window.setTimeout(() => void flushAutosave(), 800);
}

/** Ausstehendes Speichern sofort schreiben (vor Dokumentwechsel und beim Schließen). Fehler erscheinen in der Kopfzeile. */
export function flushAutosave(): Promise<boolean> {
  window.clearTimeout(timer);
  pending = false;
  const s = get();
  const snapState = { docId: s.docId, history: s.history, assets: s.assets, title: s.title, origin: s.projectPath, shown: s.shown };
  // Nichts Neues zu schreiben: trotzdem auf laufende Schreibvorgänge warten
  if (!H.current(snapState.history)) return chain.then(() => true);
  if (lastSaved && lastSaved.docId === snapState.docId && lastSaved.history === snapState.history && lastSaved.title === snapState.title) {
    if (get().docId === snapState.docId) set({ saveState: 'gesichert' });
    return chain.then(() => true);
  }
  // Nacheinander schreiben, damit ein älterer Stand nie einen neueren überholt
  const job = chain.then(async () => {
    let bytes: Uint8Array;
    try { bytes = await serialize(snapState); } catch (e) { return fail((e as Error).message, snapState.docId); }
    const r = await writeLibrary(snapState.docId, bytes, snapState.title, snapState.origin);
    if ('error' in r) return fail(r.error, snapState.docId);
    lastSaved = { docId: snapState.docId, history: snapState.history, title: snapState.title };
    upsertLibraryEntry(r);
    if (get().docId === snapState.docId) {
      set({ saveState: 'gesichert', savedAt: r.time, autosaveError: null });
      rememberOpenDoc(snapState.docId);
    }
    // Vorschaubild höchstens alle 3 s und nur bei geänderter Geometrie
    const tris = snapState.shown?.triangles;
    if (tris && (!lastThumb || lastThumb.docId !== snapState.docId || (lastThumb.tris !== tris && Date.now() - lastThumb.at > 3000))) {
      lastThumb = { docId: snapState.docId, tris, at: Date.now() };
      try { void writeThumb(snapState.docId, renderThumb(tris, 200)); } catch { /* ohne WebGL kein Bild */ }
    }
    return true;
  });
  chain = job.catch(() => false);
  return job;
}
function fail(msg: string, docId: string) {
  if (get().docId === docId) { pending = true; set({ autosaveError: msg, saveState: 'ungesichert' }); }
  else notify('Ein Bauteil ließ sich nicht in der Bibliothek speichern.', 'error', { details: [msg] });
  return false;
}

/** Browserfenster wird geschlossen: ausstehenden Stand ohne Warten abschicken (älteres JSON-Format, das geht synchron) */
export function beaconFlush() {
  flushEdits();
  if (!pending || isDesktop) return;
  const s = get();
  const text = legacyJson(s.history, s.assets, s.title); if (!text) return;
  try { if (navigator.sendBeacon(`/api/library/${encodeURIComponent(s.docId)}?title=${encodeURIComponent(s.title)}`, new Blob([text], { type: 'application/octet-stream' }))) pending = false; } catch { /* nichts zu tun */ }
}

/** Schließen der Desktop-App: speichern; läuft eine Generierung, erst nachfragen (UX-013) */
export async function requestClose(): Promise<'ok' | 'wait'> {
  if (get().busy) { set({ dialog: 'quit' }); return 'wait'; }
  flushEdits();
  await flushAutosave();
  return 'ok';
}
export async function quitNow() {
  cancelGeneration();
  set({ dialog: null });
  await flushAutosave();
  desktop?.closeReply?.('ok');
}

// ---------- Bibliothek bedienen ----------
export async function openFromLibrary(id: string): Promise<boolean> {
  if (id === get().docId && get().shown) return true;
  await flushAutosave();
  const bytes = await readLibrary(id);
  const e = get().library?.find((x) => x.id === id);
  if (!bytes) { notify(`„${e?.title ?? 'Bauteil'}“ ist nicht mehr vorhanden.`, 'error'); void refreshLibrary(); return false; }
  const ok = await loadProjectBytes(e?.title ?? 'Bauteil', bytes, { docId: id, origin: e?.origin ?? null });
  if (ok) { const s = get(); lastSaved = { docId: id, history: s.history, title: s.title }; set({ savedAt: e?.time ?? null, dialog: null }); }
  return ok;
}

export async function deleteFromLibrary(id: string) {
  const e = get().library?.find((x) => x.id === id);
  if (id === get().docId) { pending = false; newProject(); }
  if (!(await trashLibrary(id))) { notify('Löschen fehlgeschlagen.', 'error'); return; }
  set((s) => ({ library: (s.library ?? []).filter((x) => x.id !== id) }));
  notify(`„${e?.title ?? 'Bauteil'}“ in den Papierkorb verschoben (30 Tage wiederherstellbar).`, 'info', { action: { label: 'Rückgängig', run: () => void restoreFromTrash(id) } });
}
export async function restoreFromTrash(id: string) {
  if (!(await restoreLibrary(id))) { notify('Wiederherstellen fehlgeschlagen.', 'error'); return; }
  await Promise.all([refreshLibrary(), refreshTrash()]);
  notify('Bauteil wiederhergestellt.', 'ok');
}

// ---------- Start ----------
export const CRASH_KEY = 'ms.restoreCrashes';
export const crashes = () => { try { return Number(localStorage.getItem(CRASH_KEY) || 0); } catch { return 0; } };
export const setCrashes = (n: number) => { try { localStorage.setItem(CRASH_KEY, String(n)); } catch { /* egal */ } };
/**
 * Beim Start: Bibliothek laden (übernimmt beim ersten Mal alte Sicherung und Dateien) und das zuletzt offene
 * Bauteil wieder öffnen. Hat das zweimal in Folge zum Absturz geführt, wird gefragt statt geladen (UX-070).
 */
export async function restoreSession(force = false) {
  set({ restoring: true });
  try {
    const list = await refreshLibrary();
    const id = openDocId();
    if (!list || !id || !list.some((e) => e.id === id)) return;
    if (!force && crashes() >= 2) {
      notify('Das zuletzt offene Bauteil hat beim Laden zweimal einen Fehler ausgelöst und wurde nicht geöffnet.', 'error', { action: { label: 'Trotzdem öffnen', run: () => void restoreSession(true) } });
      return;
    }
    setCrashes(crashes() + 1);
    await openFromLibrary(id);
    // Hat die Oberfläche das Bauteil 3 s lang ohne Absturz gezeigt, gilt die Wiederherstellung als gelungen
    window.setTimeout(() => setCrashes(0), 3000);
  } finally { set({ restoring: false }); }
}
export const restoreCrashCount = crashes;
/** Für Tests: interne Merker zurücksetzen */
export const resetLibraryState = () => { pending = false; lastSaved = null; lastThumb = null; chain = Promise.resolve(); void show; };
