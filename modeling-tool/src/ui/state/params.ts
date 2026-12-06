/** Maße bearbeiten, zurücksetzen, sperren, Vorschläge übernehmen. */
import * as H from '../../core/history';
import { meshSizeParams } from '../../core/importers';
import { type ModelDoc } from '../../core/model';
import { usesMesh } from '../geomClient';
import { get, set } from './store';
import { commit, computeFor, currentModel, currentSnap, currentValues, fmt1, fitIfOutgrown, isLatestReq, nextReq, scheduleChecks } from './core';

// ---------- Maße ----------
let editTimer: number | undefined;
export function editParam(id: string, v: number | null) {
  const snap = currentSnap(); if (!snap) return;
  const s = get();
  const unreadable = s.unreadable.filter((x) => x !== id).concat(v === null ? [id] : []);
  const base = s.draft ?? snap.values;
  let draft = v === null ? base : { ...base, [id]: v };
  // Kettenschloss: übrige Maße eines importierten Teils im selben Verhältnis mitziehen
  const linked = meshSizeParams(snap.model);
  if (v !== null && v > 0 && s.ratioLock && linked?.includes(id) && (base[id] ?? 0) > 0) {
    const k = v / base[id];
    for (const o of linked) if (o !== id) draft = { ...draft, [o]: base[o] * k };
  }
  set({ unreadable, draft });
  if (v === null) return;
  window.clearTimeout(editTimer);
  editTimer = window.setTimeout(async () => {
    const cur = currentSnap(); if (!cur) return;
    const values = get().draft ?? cur.values;
    const rid = nextReq();
    const r = await computeFor(cur.model, values, get().assets);
    if (!isLatestReq(rid)) return;
    if (!r.ok) { set({ paramErrors: r.errors }); return; }
    const before = get().shown;
    const p = cur.model.parameters.find((x) => x.id === id);
    const changed = cur.model.parameters.filter((x) => Math.abs((values[x.id] ?? x.value) - (cur.values[x.id] ?? x.value)) > 1e-9);
    const prop = changed.length > 1 && !!p && (meshSizeParams(cur.model)?.includes(id) ?? false) && changed.every((x) => meshSizeParams(cur.model)!.includes(x.id));
    // Zurück auf den gespeicherten Wert (z. B. nach ungültiger Zwischeneingabe): kein eigener Verlaufseintrag
    if (!changed.length) { set({ shown: { model: cur.model, values: cur.values, result: r, triangles: r.triangles }, paramErrors: [], draft: get().draft === values ? null : get().draft }); scheduleChecks(); return; }
    const snap2: H.Snap = { model: cur.model, values, locked: cur.locked };
    set((st) => ({
      shown: { model: cur.model, values, result: r, triangles: r.triangles }, paramErrors: [], saveState: 'ungesichert',
      // Entwurf ist jetzt Teil des Verlaufs (außer es wurde inzwischen weitergetippt)
      draft: st.draft === values && !st.unreadable.length ? null : st.draft,
      history: H.pushState(st.history, { kind: 'edit', title: prop ? `${p!.label} ${fmt1(values[id])} ${p!.unit}, proportional` : changed.length === 1 && p ? `${p.label} ${fmt1(values[id])} ${p.unit}` : `${changed.length} Maße geändert`, detail: prop ? changed.map((x) => `${x.label} ${fmt1(values[x.id])}`).join(' · ') + ' mm' : p ? `${p.label}: ${fmt1(cur.values[id] ?? p.value)} → ${fmt1(values[id])} ${p.unit}` : undefined, paramId: id, snap: snap2 }, { coalesceMs: 1500 }),
    }));
    scheduleChecks();
    fitIfOutgrown(r.bbox.size);
    if (before) {
      const moved = r.derived.filter((d) => Math.abs((before.result.scope[d.id] ?? NaN) - d.value) > 1e-9).map((d) => d.id);
      if (moved.length) { set({ highlight: moved }); window.setTimeout(() => set({ highlight: [] }), 1200); }
    }
  }, usesMesh(snap.model) ? 250 : 40);
}

export function resetParam(id: string) {
  const m = currentModel(); const p = m?.parameters.find((x) => x.id === id);
  if (p) editParam(id, p.value);
}
export function revertDraft() { set({ draft: null, unreadable: [], paramErrors: [] }); }

/** Sperren ändert den aktuellen Zustand, legt aber keinen eigenen Verlaufseintrag an. */
export function toggleLock(id: string) {
  const h = get().history; const e = h.entries[h.cursor]; if (!e?.snap) return;
  const locked = e.snap.locked.includes(id) ? e.snap.locked.filter((x) => x !== id) : [...e.snap.locked, id];
  set({ history: H.updateEntry(h, e.id, { snap: { ...e.snap, locked } }), saveState: 'ungesichert' });
}

export async function acceptSuggestions(ids?: string[]) {
  const snap = currentSnap(); if (!snap) return;
  const values = currentValues();
  const take = ids ?? snap.model.parameters.filter((p) => p.source === 'vorschlag').map((p) => p.id);
  if (!take.length) return;
  const model: ModelDoc = { ...snap.model, parameters: snap.model.parameters.map((p) => (take.includes(p.id) ? { ...p, source: 'angegeben' as const, value: values[p.id] ?? p.value } : p)) };
  await commit({ kind: 'accept', title: take.length === 1 ? 'Vorschlag übernommen' : `${take.length} Vorschläge übernommen`, snap: { model, values, locked: snap.locked } });
}
