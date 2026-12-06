/**
 * Fenstergröße und -position (UX-021): Start in min(1440 × 900, 90 % des Arbeitsbereichs), zentriert;
 * Größe, Position und Maximiert-Zustand werden gemerkt und nur wiederhergestellt, wenn sie noch auf einem Monitor liegen.
 */
import { app, screen, type BrowserWindow, type Rectangle } from 'electron';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

interface Saved { x: number; y: number; width: number; height: number; maximized: boolean }
export const MIN_W = 1000, MIN_H = 640;
const file = () => join(app.getPath('userData'), 'window.json');

/** Reine Rechnung, getestet: Startgröße für einen Arbeitsbereich */
export function defaultBounds(work: Rectangle): Rectangle {
  const width = Math.max(Math.min(MIN_W, work.width), Math.min(1440, Math.round(work.width * 0.9)));
  const height = Math.max(Math.min(MIN_H, work.height), Math.min(900, Math.round(work.height * 0.9)));
  return { width, height, x: work.x + Math.round((work.width - width) / 2), y: work.y + Math.round((work.height - height) / 2) };
}

/** Liegt die gespeicherte Fläche zu mindestens 50 % in einem Arbeitsbereich? Dann wird sie dort eingepasst. */
export function restoreBounds(saved: Rectangle, works: Rectangle[]): Rectangle | null {
  for (const w of works) {
    const ix = Math.max(0, Math.min(saved.x + saved.width, w.x + w.width) - Math.max(saved.x, w.x));
    const iy = Math.max(0, Math.min(saved.y + saved.height, w.y + w.height) - Math.max(saved.y, w.y));
    if (ix * iy < saved.width * saved.height * 0.5) continue;
    const width = Math.min(saved.width, w.width), height = Math.min(saved.height, w.height);
    const x = Math.min(Math.max(saved.x, w.x), w.x + w.width - width);
    const y = Math.min(Math.max(saved.y, w.y), w.y + w.height - height);
    return { x, y, width, height };
  }
  return null;
}

export function initialWindowState(): { bounds: Rectangle; maximized: boolean } {
  const works = screen.getAllDisplays().map((d) => d.workArea);
  try {
    const s = JSON.parse(readFileSync(file(), 'utf8')) as Saved;
    if ([s.x, s.y, s.width, s.height].every(Number.isFinite)) {
      const b = restoreBounds(s, works);
      if (b) return { bounds: b, maximized: !!s.maximized };
    }
  } catch { /* erster Start */ }
  const work = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  return { bounds: defaultBounds(work), maximized: false };
}

export function trackWindowState(win: BrowserWindow) {
  const save = () => {
    if (win.isDestroyed() || win.isMinimized()) return;
    const b = win.getNormalBounds();
    try { writeFileSync(file(), JSON.stringify({ ...b, maximized: win.isMaximized() })); } catch { /* egal */ }
  };
  let t: NodeJS.Timeout | undefined;
  const later = () => { clearTimeout(t); t = setTimeout(save, 500); };
  win.on('resize', later); win.on('move', later); win.on('maximize', save); win.on('unmaximize', save);
  win.on('close', save);
}
