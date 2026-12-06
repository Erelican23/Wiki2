/** Rückgängig, Wiederholen, Zurück zu hier, Vergleich. */
import * as H from '../../core/history';
import { get, set } from './store';
import { clearActionNotices, computeFor, notify, show } from './core';
import { revertDraft } from './params';

// ---------- Verlauf ----------
export async function goto(h: H.History) {
  const snap = H.current(h);
  const errs = await show(snap);
  if (errs) { notify('Dieser Stand lässt sich nicht mehr berechnen.', 'error', { details: errs }); return; }
  set({ history: h, saveState: 'ungesichert', compare: null });
}
export function undo() {
  const s = get();
  clearActionNotices();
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
/** „Vorher zeigen“ vergleicht genau diesen Schritt: Stand n−1 ↔ Stand n (UX-071) */
export async function compareEntry(id: string) {
  const s = get();
  const i = s.history.entries.findIndex((e) => e.id === id);
  const entry = s.history.entries[i];
  const prev = H.before(s.history, id);
  if (!prev || !entry?.snap) { notify('Für diesen Schritt gibt es keinen früheren Stand.'); return; }
  const r = await computeFor(prev.model, prev.values, s.assets);
  if (!r.ok) { notify('Der frühere Stand lässt sich nicht mehr berechnen.', 'error'); return; }
  let view: Float32Array | null = null;
  if (i !== s.history.cursor) {
    const a = await computeFor(entry.snap.model, entry.snap.values, s.assets);
    if (!a.ok) { notify('Dieser Stand lässt sich nicht mehr berechnen.', 'error'); return; }
    view = a.triangles;
  }
  const n = H.stateNumber(s.history, i);
  set({ compare: { triangles: r.triangles, label: prev.model.name, before: n - 1, after: n, view } });
}
export const endCompare = () => set({ compare: null });
