/** Ergebnis einer Generierung einordnen: Maße aus der Wartezeit, Einpassen, Angebote (UX-066). */
import * as H from '../../core/history';
import { get, set } from './store';
import { commit, fitIfOutgrown, notify, show } from './core';
import { startFresh } from './document';
import { reapplyEdits } from './genMachine';

/** Maße, die während der Wartezeit geändert wurden, als eigenen Stand auf das Ergebnis anwenden (UX-066, ersetzt UX-014) */
export async function reapplyWaitingEdits(edits: H.HistoryEntry[], base: Record<string, number>, result: H.Snap) {
  const r = reapplyEdits(edits, base, { values: result.values, paramIds: result.model.parameters.map((p) => p.id) });
  if (r.applied.length) {
    const labels = r.applied.map((id) => result.model.parameters.find((p) => p.id === id)?.label ?? id);
    const errs = await commit({ kind: 'edit', title: 'Maße aus der Wartezeit übernommen', detail: labels.join(', '), snap: { ...result, values: r.values } });
    if (errs) notify('Die in der Wartezeit geänderten Maße passen nicht zum neuen Modell und wurden nicht übernommen.', 'error', { details: errs });
  }
  if (r.dropped.length) notify(`In der Wartezeit geänderte Maße gibt es im neuen Modell nicht mehr: ${r.dropped.join(', ')}`, 'info');
}

/** Nach einer KI-Änderung einpassen, wenn sich die Hüllbox um mehr als 30 % ändert */
export function fitIfGrown(before?: [number, number, number] | number[]) {
  const after = get().shown?.result.bbox.size;
  if (!before || !after) return;
  const k = Math.max(...after.map((a, i) => Math.abs(a - before[i]) / Math.max(1, before[i])));
  if (k > 0.3) fitIfOutgrown(after, true);
}

/** Angebot annehmen: als neues Bauteil öffnen */
export async function offerAsNew() {
  const o = get().offer; if (!o) return;
  const entry = { ...o.entry, kind: 'create' as const, title: `Erstellt: ${o.entry.snap.model.name}`, diff: undefined, unchanged: undefined, detail: `aus der Anfrage für „${o.ctx.docTitle}“` };
  const errs = await show(entry.snap, { fit: true, assets: o.ctx.docId === get().docId ? get().assets : {} });
  if (errs) { notify('Das Ergebnis lässt sich nicht berechnen.', 'error', { details: errs }); return; }
  const assets = o.ctx.docId === get().docId ? get().assets : {};
  startFresh(o.entry.snap.model.name);
  set((st) => ({ history: H.pushState(st.history, entry), assets, saveState: 'ungesichert', offer: null }));
}
/** Angebot annehmen: trotzdem auf den aktuellen Stand anwenden (nur im selben Bauteil) */
export async function offerApply() {
  const o = get().offer; if (!o || o.ctx.docId !== get().docId) return;
  const errs = await commit(o.entry);
  if (errs) { notify('Das Ergebnis passt nicht zum aktuellen Stand.', 'error', { details: errs }); return; }
  set({ offer: null });
}
export const offerDismiss = () => set({ offer: null });
