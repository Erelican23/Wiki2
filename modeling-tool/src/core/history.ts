/**
 * Ein gemeinsamer Verlauf für KI-Schritte, Maßänderungen, Elemente, Importe und Exporte.
 *
 * Einträge mit `snap` sind Zustände (Modell + Werte + Sperren nach der Aktion). Rückgängig/Wiederholen
 * bewegen den Zeiger `cursor` zwischen diesen Zustands-Einträgen. Einträge ohne `snap` (Rückfragen,
 * Hinweise, Fehler, Exporte) sind Markierungen: Sie stehen im Verlauf, werden aber beim Rückgängigmachen übersprungen.
 * Eine neue Aktion nach Rückgängig verwirft die rückgängig gemachten Zustände (wie in jedem Editor),
 * „Zurück zu hier“ dagegen legt einen neuen Eintrag an und verwirft nichts.
 */
import type { DiffEntry } from './diff';
import type { Frage, ModelDoc } from './model';

export interface Snap { model: ModelDoc; values: Record<string, number>; locked: string[] }

export type EntryKind = 'create' | 'ai' | 'edit' | 'element' | 'remove' | 'import' | 'template' | 'open' | 'restore' | 'accept'
  | 'prompt' | 'question' | 'note' | 'export';

export interface HistoryEntry {
  id: string;
  kind: EntryKind;
  time: number;
  title: string;
  /** Kurze zweite Zeile */
  detail?: string;
  /** Text, den der Nutzer an Claude geschickt hat */
  prompt?: string;
  hadImage?: boolean;
  hints?: string[];
  diff?: DiffEntry[];
  unchanged?: number;
  durationMs?: number;
  /** Rückfrage von Claude */
  questions?: Frage[];
  answered?: boolean;
  /** Antworten aus dem Rückfrage-Formular, je Frage */
  answers?: string[];
  /** Von Hand gesetzte Werte, die Claude trotzdem geändert hat (UX-028) */
  overrode?: { id: string; label: string; unit: string; mine: number; theirs: number }[];
  /** Hinweis oder Fehler */
  level?: 'info' | 'error';
  details?: string[];
  /** Fehlerart (für Text und Aktionen) und wie „Erneut versuchen“ sendet */
  errorKind?: string;
  retryMode?: 'new' | 'change' | 'answer';
  /** Zum Zusammenfassen schneller Änderungen am selben Maß */
  paramId?: string;
  /** Zustand nach der Aktion */
  snap?: Snap;
}

export interface History { entries: HistoryEntry[]; cursor: number }

export const emptyHistory = (): History => ({ entries: [], cursor: -1 });
export const MAX_ENTRIES = 300;

let uid = 0;
export const entryId = () => `${Date.now().toString(36)}-${(uid++).toString(36)}`;

const stateIdx = (h: History) => h.entries.map((e, i) => (e.snap ? i : -1)).filter((i) => i >= 0);

/** Aktueller Zustand (oder null = leeres Projekt) */
export function current(h: History): Snap | null {
  return h.cursor >= 0 ? h.entries[h.cursor]?.snap ?? null : null;
}

export function canUndo(h: History) { return h.cursor >= 0; }
export function canRedo(h: History) { return stateIdx(h).some((i) => i > h.cursor); }

/** Neuer Zustand. Mit `coalesce` wird eine schnelle Folgeänderung am selben Maß in den letzten Eintrag gefaltet. */
export function pushState(h: History, e: Omit<HistoryEntry, 'id' | 'time'> & { snap: Snap }, opts: { coalesceMs?: number; now?: number } = {}): History {
  const now = opts.now ?? Date.now();
  const last = h.cursor >= 0 ? h.entries[h.cursor] : undefined;
  const isTop = !canRedo(h);
  if (opts.coalesceMs && isTop && last && last.kind === 'edit' && e.kind === 'edit' && last.paramId && last.paramId === e.paramId && now - last.time < opts.coalesceMs) {
    const entries = h.entries.slice();
    entries[h.cursor] = { ...last, ...e, id: last.id, time: now };
    return { entries, cursor: h.cursor };
  }
  // Rückgängig gemachte Zustände verwerfen, Markierungen behalten
  const kept = h.entries.filter((x, i) => i <= h.cursor || !x.snap);
  const entries = [...kept, { ...e, id: entryId(), time: now }];
  return trim({ entries, cursor: entries.length - 1 });
}

/** Markierung ohne Zustand (Rückfrage, Hinweis, Export …) */
export function pushMark(h: History, e: Omit<HistoryEntry, 'id' | 'time' | 'snap'>, now = Date.now()): History {
  return trim({ entries: [...h.entries, { ...e, id: entryId(), time: now }], cursor: h.cursor });
}

export function updateEntry(h: History, id: string, patch: Partial<HistoryEntry>): History {
  return { ...h, entries: h.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)) };
}

export function undo(h: History): History {
  if (!canUndo(h)) return h;
  const prev = stateIdx(h).filter((i) => i < h.cursor).pop();
  return { ...h, cursor: prev ?? -1 };
}
export function redo(h: History): History {
  const next = stateIdx(h).find((i) => i > h.cursor);
  return next === undefined ? h : { ...h, cursor: next };
}

/** „Zurück zu hier“: neuer Eintrag mit dem Zustand eines früheren Eintrags. */
export function restoreTo(h: History, id: string): History {
  const target = h.entries.find((e) => e.id === id);
  if (!target?.snap) return h;
  return pushState(h, { kind: 'restore', title: `Zurück zu „${target.title}“`, snap: target.snap });
}

/** Nummer eines Zustands („Stand N“, ab 1), passend zu den Export-Einträgen (UX-042); 0 = kein Zustand */
export function stateNumber(h: History, i: number): number {
  if (!h.entries[i]?.snap) return 0;
  let n = 0; for (let k = 0; k <= i; k++) if (h.entries[k].snap) n++;
  return n;
}
/** Titel des Schritts, den Rückgängig bzw. Wiederholen beträfe (UX-054) */
export function undoTitle(h: History): string | null { return h.cursor >= 0 ? h.entries[h.cursor]?.title ?? null : null; }
export function redoTitle(h: History): string | null { const i = stateIdx(h).find((k) => k > h.cursor); return i === undefined ? null : h.entries[i].title; }

/** Der Zustand vor einem Eintrag (für „Vergleichen“) */
export function before(h: History, id: string): Snap | null {
  const i = h.entries.findIndex((e) => e.id === id);
  for (let k = i - 1; k >= 0; k--) if (h.entries[k].snap) return h.entries[k].snap!;
  return null;
}

function trim(h: History): History {
  if (h.entries.length <= MAX_ENTRIES) return h;
  const drop = h.entries.length - MAX_ENTRIES;
  return { entries: h.entries.slice(drop), cursor: Math.max(-1, h.cursor - drop) };
}

// ---------- Speichern: gleiche Modelle nur einmal ablegen ----------
export interface StoredHistory { models: ModelDoc[]; entries: (Omit<HistoryEntry, 'snap'> & { snap?: { m: number; values: Record<string, number>; locked: string[] } })[]; cursor: number }

export function packHistory(h: History): StoredHistory {
  const models: ModelDoc[] = [];
  const byRef = new Map<ModelDoc, number>();
  const byJson = new Map<string, number>();
  const idx = (m: ModelDoc) => {
    let i = byRef.get(m);
    if (i !== undefined) return i;
    const j = JSON.stringify(m);
    i = byJson.get(j);
    if (i === undefined) { i = models.length; models.push(m); byJson.set(j, i); }
    byRef.set(m, i);
    return i;
  };
  return { models, cursor: h.cursor, entries: h.entries.map(({ snap, ...e }) => (snap ? { ...e, snap: { m: idx(snap.model), values: snap.values, locked: snap.locked } } : e)) };
}

export function unpackHistory(s: StoredHistory, valid: (m: ModelDoc) => boolean): History {
  const ok = s.models.map(valid);
  const entries: HistoryEntry[] = [];
  let cursor = -1;
  s.entries.forEach((e, i) => {
    const { snap, ...rest } = e;
    if (snap && !(ok[snap.m] && s.models[snap.m])) return; // ungültigen Zustand weglassen
    if (i <= s.cursor && snap) cursor = entries.length;
    entries.push(snap ? { ...rest, snap: { model: s.models[snap.m], values: snap.values, locked: snap.locked ?? [] } } : rest);
  });
  return { entries, cursor };
}
