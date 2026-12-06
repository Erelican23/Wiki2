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
}
export function staleWarning() { if (isStale()) notify('Hinweis: Exportiert wurde der letzte gültige Stand, nicht die ungültige Eingabe.', 'info'); }
export async function exportStl() {
  const s = get(); if (!s.shown) return;
  let target: string | null;
  try { target = await saveAs(`${fileName(s.title)}.stl`, trianglesToStl(s.shown.triangles, s.shown.model.name), 'stl'); }
  catch (e) { notify('STL-Export fehlgeschlagen.', 'error', { kind: 'export', details: [(e as Error).message, 'Anderen Ordner wählen.'] }); return; }
  if (target) { exportMark('STL exportiert'); notify(`STL gespeichert: ${baseName(target)}`, 'ok', { kind: 'export' }); staleWarning(); }
}
export async function export3mf() {
  const s = get(); if (!s.shown) return;
  let target: string | null;
  try { target = await saveAs(`${fileName(s.title)}.3mf`, make3mf(), '3mf'); }
  catch (e) { notify('3MF-Export fehlgeschlagen.', 'error', { kind: 'export', details: [(e as Error).message, 'Anderen Ordner wählen.'] }); return; }
  if (target) { exportMark('3MF exportiert'); notify(`3MF gespeichert: ${baseName(target)}`, 'ok', { kind: 'export' }); staleWarning(); }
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
/** Eindeutiger Dateiname für die Übergabe (UX-031): Name, Stand, Uhrzeit */
let lastHandoff = '';
let handoffSeq = 1;
export function handoffName(title: string, stand: number, now = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  const base = `${fileName(title)}-stand${stand}-${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}`;
  // Zweite Übergabe in derselben Sekunde: trotzdem eine neue Datei
  if (base === lastHandoff) handoffSeq++; else handoffSeq = 1;
  lastHandoff = base;
  return `${base}${handoffSeq > 1 ? `-${handoffSeq}` : ''}.3mf`;
}
export async function sendToSlicer() {
  const s = get(); if (!s.shown || !desktop) return;
  const stand = s.history.entries.filter((e) => e.snap).indexOf(s.history.entries[s.history.cursor]) + 1;
  const file = await desktop.tempWrite(handoffName(s.title, stand), make3mf());
  if (typeof file !== 'string') { notify('Die Datei für den Slicer ließ sich nicht schreiben.', 'error', { kind: 'export', details: [file.error] }); return; }
  const slicer = await slicerName();
  // Läuft der Slicer schon, übernimmt die laufende Instanz die Datei manchmal nicht sichtbar
  const running = slicer && desktop.isRunning ? await desktop.isRunning(slicer) : false;
  const err = slicer ? await desktop.openWith(slicer, file) : await desktop.openPath(file);
  if (err) { notify('Der Slicer ließ sich nicht starten.', 'error', { kind: 'export', details: [err, 'Pfad in den Einstellungen prüfen.'] }); return; }
  const name = slicer ? prettySlicer(slicer) : null;
  exportMark(name ? `An ${name} gesendet` : 'Mit Standardprogramm geöffnet');
  // Einmaliger Hinweis auf die Herkunftsfrage von Bambu Studio (UX-062)
  let first = false;
  try { first = !localStorage.getItem('ms.slicerHint'); localStorage.setItem('ms.slicerHint', '1'); } catch { /* egal */ }
  const hint = first && name && /bambu/i.test(name) ? ' Bambu Studio fragt eventuell, ob es die Datei laden soll; das ist normal.' : '';
  const show = { label: 'Im Explorer zeigen', run: () => void desktop!.showInFolder?.(file) };
  if (running) notify(`An ${name} gesendet.${hint} Falls ${name} die Datei nicht zeigt: im Explorer zeigen und hineinziehen.`, 'ok', { action: show, kind: 'export' });
  else notify(name ? `An ${name} gesendet.${hint}` : 'Mit dem Standardprogramm für 3MF geöffnet.', 'ok', { action: show, kind: 'export' });
  staleWarning();
}
/** Primäraktion (Knopf und Strg+E): an den Slicer, ohne Slicer 3MF speichern (UX-043) */
export async function runPrimaryExport() {
  if (desktop && (await slicerName())) return sendToSlicer();
  return export3mf();
}
