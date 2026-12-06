/** Gemeinsame Grundlagen: Rückmeldungen, abgeleitete Werte, Berechnung und Übernahme in den Verlauf. */
import { runChecks } from '../../core/checks';
import { formatGermanNumber } from '../../core/expr';
import * as H from '../../core/history';
import { encodeMesh, type ImportedMesh, type StoredMesh } from '../../core/importers';
import { type ModelDoc } from '../../core/model';
import { compute as computeGeo, usesMesh, type Computed } from '../geomClient';
import { get, set, type Assets, type Notice } from './store';


export const fmt1 = (n: number) => formatGermanNumber(n, 1);
export const trisOf = (a: Assets) => Object.fromEntries(Object.entries(a).map(([k, m]) => [k, m.triangles]));
export const encCache = new WeakMap<ImportedMesh, StoredMesh>();
export const enc = (m: ImportedMesh) => { let e = encCache.get(m); if (!e) { e = encodeMesh(m); encCache.set(m, e); } return e; };

// ---------- Rückmeldungen ----------
// Meldungen mit Aktion bleiben, bis sie geschlossen werden oder am Bauteil weitergearbeitet wird; Bestätigungen
// verschwinden nach 5 s, Fehler ohne Aktion nach 12 s; beides pausiert bei Maus oder Fokus (UX-027).
let noticeSeq = 0;
const noticeTimers = new Map<number, number>();
const lifetime = (n: Notice) => (n.action ? 0 : n.level === 'error' ? 12000 : 5000);
function scheduleNotice(n: Notice) {
  window.clearTimeout(noticeTimers.get(n.id));
  const ms = lifetime(n); if (!ms) return;
  noticeTimers.set(n.id, window.setTimeout(() => dismissNotice(n.id), ms));
}
export function notify(text: string, level: Notice['level'] = 'info', extra: Partial<Notice> = {}) {
  const n: Notice = { id: ++noticeSeq, text, level, ...extra };
  set((s) => {
    let list = s.notices.filter((x) => x.text !== text);
    if (n.kind && level !== 'error') list = list.filter((x) => !(x.kind === n.kind && x.level === 'error'));
    list = [...list, n];
    // höchstens 3; zuerst fallen Meldungen ohne Aktion weg, damit eine Rettungsaktion nicht verdrängt wird
    while (list.length > 3) { const i = list.findIndex((x) => !x.action); list.splice(i >= 0 ? i : 0, 1); }
    return { notices: list };
  });
  scheduleNotice(n);
}
export function dismissNotice(id?: number) {
  if (id === undefined) { noticeTimers.forEach((t) => window.clearTimeout(t)); noticeTimers.clear(); set({ notices: [] }); return; }
  window.clearTimeout(noticeTimers.get(id)); noticeTimers.delete(id);
  set((s) => ({ notices: s.notices.filter((x) => x.id !== id) }));
}
export const pauseNotice = (id: number) => { window.clearTimeout(noticeTimers.get(id)); };
export const resumeNotice = (id: number) => { const n = get().notices.find((x) => x.id === id); if (n) scheduleNotice(n); };
/** Nächste Aktion am Bauteil: Meldungen mit Aktion (Rückgängig, Zurück zu …) sind dann veraltet */
export const clearActionNotices = () => { if (get().notices.some((x) => x.action)) set((s) => ({ notices: s.notices.filter((x) => !x.action) })); };


// ---------- abgeleitete Werte ----------
export const currentSnap = () => H.current(get().history);
export const currentModel = () => currentSnap()?.model ?? null;
export const currentValues = () => get().draft ?? currentSnap()?.values ?? {};
export const isStale = () => { const s = get(); return !!s.shown && (s.paramErrors.length > 0 || s.unreadable.length > 0); };


// ---------- Berechnung ----------
let reqId = 0;
/** Neue Berechnungsanfrage; nur die jüngste darf das Ergebnis anzeigen */
export const nextReq = () => ++reqId;
export const isLatestReq = (id: number) => id === reqId;
export async function computeFor(m: ModelDoc, v: Record<string, number>, a: Assets): Promise<Computed | { ok: false; errors: string[] }> {
  const slow = usesMesh(m);
  if (slow) set({ computing: true });
  try { return await computeGeo(m, v, trisOf(a)); } finally { if (slow) set({ computing: false }); }
}

let checksTimer: number | undefined;
export function scheduleChecks() {
  set({ checks: null });
  window.clearTimeout(checksTimer);
  checksTimer = window.setTimeout(() => {
    const s = get().shown; if (!s) return;
    const st = get().settings;
    const nozzle = st.printer?.nozzle ?? st.tolerances?.nozzle ?? 0.4;
    set({ checks: runChecks(s.triangles, s.result.bodies, s.result.bbox.min[2], { minWall: Math.max(0.4, nozzle * 2), overhangAngle: 45, bed: st.printer?.bed ?? null, size: s.result.bbox.size }) });
  }, 250);
}

let fitBase = 0;
/** Kamera neu einpassen, wenn das Teil über das 1,5-Fache des zuletzt eingepassten Ausschnitts wächst
 *  (z. B. Länge 80 → 250 mm). Sonst steht die Kamera im Teil und der Ausschnitt zeigt nur eine graue Fläche. */
export function fitIfOutgrown(size: ArrayLike<number>, force = false) {
  const big = Math.max(size[0], size[1], size[2]);
  if (!force && big <= fitBase * 1.5) return;
  fitBase = big;
  set((s) => ({ fitKey: s.fitKey + 1 }));
}
/** Zeigt einen Zustand an. Liefert Fehler, wenn er sich nicht berechnen lässt (dann bleibt alles, wie es war). */
export async function show(snap: H.Snap | null, opts: { fit?: boolean; assets?: Assets } = {}): Promise<string[] | null> {
  const id = ++reqId;
  if (!snap) {
    set({ shown: null, draft: null, unreadable: [], paramErrors: [], checks: null, compare: null, tool: 'orbit' });
    return null;
  }
  const r = await computeFor(snap.model, snap.values, opts.assets ?? get().assets);
  if (!r.ok) return r.errors;
  if (id !== reqId) return null;
  set({ shown: { model: snap.model, values: snap.values, result: r, triangles: r.triangles }, draft: null, unreadable: [], paramErrors: [] });
  fitIfOutgrown(r.bbox.size, opts.fit);
  scheduleChecks();
  return null;
}

/** Neuen Zustand prüfen, berechnen und in den Verlauf schreiben. */
export async function commit(entry: Omit<H.HistoryEntry, 'id' | 'time'> & { snap: H.Snap }, opts: { fit?: boolean; assets?: Assets; coalesceMs?: number } = {}): Promise<string[] | null> {
  const errs = await show(entry.snap, opts);
  if (errs) return errs;
  clearActionNotices();
  set((s) => ({ history: H.pushState(s.history, entry, { coalesceMs: opts.coalesceMs }), saveState: 'ungesichert', compare: null, ...(opts.assets ? { assets: opts.assets } : {}) }));
  return null;
}
