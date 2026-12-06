/**
 * Größe der Oberfläche (UX-009): Strg+Plus/Minus/0 und Strg+Mausrad, 80–200 %, gespeichert.
 * In der Desktop-App über den Zoomfaktor von Electron (wie Browser-Zoom, alle Maße bleiben stimmig),
 * im Browser über CSS-Zoom (nur für die Entwicklung).
 */
import { desktop } from './platform';

export const ZOOM_STEPS = [0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];
const KEY = 'ms.zoom';
let current = 1;
const listeners = new Set<(z: number) => void>();

export function getZoom() { return current; }
export function onZoom(cb: (z: number) => void) { listeners.add(cb); return () => { listeners.delete(cb); }; }

export function setZoom(z: number) {
  const f = Math.min(2, Math.max(0.8, Math.round(z * 100) / 100));
  current = f;
  try { localStorage.setItem(KEY, String(f)); } catch { /* egal */ }
  if (desktop?.setZoom) desktop.setZoom(f);
  else document.documentElement.style.setProperty('zoom', f === 1 ? '' : String(f));
  listeners.forEach((l) => l(f));
  // Three.js misst die Ansicht neu
  window.dispatchEvent(new Event('resize'));
}

export function zoomStep(dir: 1 | -1) {
  const next = dir > 0 ? ZOOM_STEPS.find((s) => s > current + 1e-6) : [...ZOOM_STEPS].reverse().find((s) => s < current - 1e-6);
  if (next !== undefined) setZoom(next);
}

/** Beim Start: gespeicherten Wert anwenden und Tastatur/Mausrad anmelden */
export function initZoom() {
  let saved = 1;
  try { saved = Number(localStorage.getItem(KEY)) || 1; } catch { /* egal */ }
  if (saved !== 1) setZoom(saved); else current = 1;
  window.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') { e.preventDefault(); zoomStep(1); }
    else if (e.key === '-' || e.code === 'NumpadSubtract') { e.preventDefault(); zoomStep(-1); }
    else if (e.key === '0' || e.code === 'Numpad0') { e.preventDefault(); setZoom(1); }
  }, true);
  // Strg+Mausrad (auch Zwei-Finger-Zoom am Touchpad) vergrößert die Oberfläche, nicht das Modell
  window.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault(); e.stopPropagation();
    zoomStep(e.deltaY < 0 ? 1 : -1);
  }, { capture: true, passive: false });
}
