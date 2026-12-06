/** Export als STL/3MF und Übergabe an den Slicer. */
import * as H from '../../core/history';
import { trianglesToStl } from '../../core/stl';
import { trianglesTo3mf } from '../../core/threemf';
import { baseName, desktop, fileName, saveAs } from '../platform';
import { get, set } from './store';
import { fmt1, isStale, notify } from './core';

// ---------- Export ----------
export const make3mf = () => { const s = get().shown!; const b = trianglesTo3mf(s.triangles, s.model.name); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
export function exportMark(title: string) {
  const s = get(); const sh = s.shown!; const size = sh.result.bbox.size;
  const n = s.history.entries.filter((e) => e.snap).indexOf(s.history.entries[s.history.cursor]) + 1;
  set({ history: H.pushMark(s.history, { kind: 'export', title, detail: `Stand ${n} · ${size.map(fmt1).join(' × ')} mm` }) });
  try { localStorage.setItem('dk.lastExport', title.startsWith('STL') ? 'stl' : title.startsWith('3MF') ? '3mf' : 'slicer'); } catch { /* egal */ }
}
export function staleWarning() { if (isStale()) notify('Hinweis: Exportiert wurde der letzte gültige Stand, nicht die ungültige Eingabe.', 'info'); }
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
export const resetSlicerCache = () => { detectedSlicer = undefined; };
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
