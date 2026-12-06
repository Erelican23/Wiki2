/** Werkzeuge, Elemente platzieren/entfernen, Ansicht und Anzeige. */
import { findFace, PALETTE, placeElement, removeElement, type DropHit } from '../../core/place';
import { formatGermanNumber } from '../../core/expr';
import type { ViewName } from '../Viewer';
import { get, set, type Tool } from './store';
import { commit, currentSnap, isStale, notify } from './core';
import { undo } from './historyActions';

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
  const spec = { ...item.spec, ...(item.spec.kind === 'hole' && s.insert.diameter ? { diameter: s.insert.diameter } : {}), arrange: s.insert.arrange };
  const res = placeElement(snap.model, snap.values, s.shown.result.scope, hit, spec, s.insert.standard, s.settings.tolerances ? { screw: s.settings.tolerances.screw } : null);
  if ('error' in res) { notify(res.error, 'error'); return; }
  const errs = await commit({ kind: 'element', title: res.group, detail: res.message.replace(res.group, '').trim(), snap: { model: res.model, values: res.values, locked: snap.locked } });
  if (errs) { notify('Das Element passt hier nicht.', 'error', { details: errs }); return; }
  set({ focusGroup: res.group, highlight: res.newIds });
  window.setTimeout(() => set({ highlight: [] }), 1500);
}
/** Klick ins Modell (Werkzeug Drehen): Fläche als Kontext wählen bzw. Auswahl aufheben (UX-040) */
export function selectAt(hit: DropHit | null) {
  const s = get(); const snap = currentSnap();
  if (!hit || !s.shown || !snap || hit.normal.every((x) => x === 0)) { if (s.selection) set({ selection: null }); return; }
  const f = findFace(snap.model, s.shown.result.scope, hit);
  const side = (n: number[]) => { const i = n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs))); return [['Links', 'Rechts'], ['Vorne', 'Hinten'], ['Unten', 'Oben']][i][n[i] > 0 ? 1 : 0]; };
  const r1 = (v: number) => formatGermanNumber(v, 1);
  let text: string, size: [number, number] | undefined;
  if (!('error' in f) && f.owner !== 'mesh') {
    const o = ([0, 1, 2] as const).filter((k) => k !== f.axis);
    size = [f.size[o[0]], f.size[o[1]]];
    text = `${side(hit.normal)}${f.label ? ` „${f.label}“` : ''}, ${f.round ? `Ø ${r1(size[0])}` : `${r1(size[0])} × ${r1(size[1])}`} mm, ${'xyz'[f.axis]} = ${r1(f.plane)}`;
  } else text = `${side(hit.normal)}, Punkt ${hit.point.map(r1).join(' / ')} mm`;
  set({ selection: { text, point: hit.point, normal: hit.normal, size } });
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
export const focusCheck = (id: string) => set((s) => ({ focusCheck: s.focusCheck === id ? null : id }));
export const toggleDisplay = (k: 'dims' | 'edges' | 'grid' | 'overhangs') => set((s) => ({ display: { ...s.display, [k]: !s.display[k] } }));
export function toggleRatioLock() { set((s) => ({ ratioLock: !s.ratioLock })); }
/** Verlauf als Überlagerung (schmales Fenster) schließen, ohne die gespeicherte Wahl zu ändern (UX-035) */
export const historyIsOverlay = () => typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 1199px)').matches;
export function closeHistoryOverlay() { if (get().historyOpen && historyIsOverlay()) { set({ historyOpen: false }); return true; } return false; }
export function toggleHistory() { const o = !get().historyOpen; set({ historyOpen: o }); try { localStorage.setItem('dk.historyOpen', o ? '1' : '0'); } catch { /* egal */ } }
