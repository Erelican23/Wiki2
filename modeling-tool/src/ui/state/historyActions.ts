/** Rückgängig, Wiederholen, Zurück zu hier, Vergleich. */
import * as H from '../../core/history';
import { get, set } from './store';
import { computeFor, notify, show } from './core';
import { revertDraft } from './params';
import { restorePrevious } from './document';

// ---------- Verlauf ----------
export async function goto(h: H.History) {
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
