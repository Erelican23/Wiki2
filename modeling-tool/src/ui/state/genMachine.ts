/**
 * Generierung als expliziter Zustandsautomat (UX-030) und Bindung des Ergebnisses an Bauteil und Stand (UX-066).
 * Reine Funktionen ohne Seiteneffekte; generation.ts führt sie aus.
 *
 *   idle ──send──▶ running ──model──▶ idle
 *    ▲               │  │ └──question──▶ question ──send──▶ running
 *    │               │  └──error/abort──▶ idle (bzw. zurück zu question, wenn eine Rückfrage offen war)
 *    └──dismiss──────┴──────────────────── question
 *
 * Eine offene Rückfrage blockiert nichts (UX-005): Während sie offen ist, darf eine Änderung am aktuellen
 * Bauteil laufen; danach ist die Rückfrage wieder offen. Erst die Antwort (mode 'answer') oder ein neues
 * Bauteil schließt sie.
 */
import type { History, HistoryEntry } from '../../core/history';
import type { Frage } from '../../core/model';

/** Worauf eine Anfrage aufbaut */
export interface GenCtx {
  /** Kennung des Bauteils (Dokuments) beim Senden */
  docId: string;
  /** Titel des Bauteils beim Senden (für Angebote) */
  docTitle: string;
  /** Verlaufseintrag (Stand), auf dem die Änderung aufbaut; null bei neuem Bauteil */
  baseEntryId: string | null;
  mode: 'new' | 'change' | 'answer';
  /** Antwort auf eine Rückfrage, die Claude bei einer Änderung gestellt hat (mode 'change') */
  answering?: boolean;
  prompt: string;
  startedAt: number;
}
export interface Question {
  entryId: string; originalPrompt: string; questions: Frage[];
  /** Fragte Claude bei einem neuen Bauteil oder bei einer Änderung? (Standard: neu) */
  base?: 'new' | 'change';
}

export type GenState =
  | { phase: 'idle' }
  | { phase: 'running'; ctx: GenCtx; question: Question | null }
  | { phase: 'question'; question: Question };

export type GenEvent =
  | { type: 'send'; ctx: GenCtx }
  | { type: 'model' }
  | { type: 'question'; question: Question }
  | { type: 'error' }
  | { type: 'abort' }
  | { type: 'dismiss' };

export const idle: GenState = { phase: 'idle' };

/** Übergänge. Ungültige Ereignisse lassen den Zustand unverändert. */
export function genReduce(s: GenState, e: GenEvent): GenState {
  switch (e.type) {
    case 'send':
      if (s.phase === 'running') return s; // nie zwei Anfragen gleichzeitig
      return { phase: 'running', ctx: e.ctx, question: s.phase === 'question' ? s.question : null };
    case 'model':
      if (s.phase !== 'running') return s;
      return s.question && s.ctx.mode === 'change' && !s.ctx.answering ? { phase: 'question', question: s.question } : idle;
    case 'question':
      return s.phase === 'running' ? { phase: 'question', question: e.question } : s;
    case 'error':
    case 'abort':
      // Scheitert eine Antwort auf eine Rückfrage, bleibt die Rückfrage offen
      if (s.phase !== 'running') return s;
      return s.question ? { phase: 'question', question: s.question } : idle;
    case 'dismiss':
      return s.phase === 'question' ? idle : s;
  }
}

export type Binding =
  /** Bauteil und Stand unverändert: Ergebnis normal übernehmen */
  | { kind: 'apply' }
  /** Nur Maße wurden in der Wartezeit geändert: Ergebnis übernehmen, diese Maße danach erneut anwenden */
  | { kind: 'apply-reapply'; edits: HistoryEntry[] }
  /** Anderes Bauteil oder anderer Stand: nichts überschreiben, Ergebnis anbieten */
  | { kind: 'offer'; reason: 'other-part' | 'moved' };

/**
 * Entscheidet, wohin ein Ergebnis gehört. `docId`/`history` sind der Zustand bei Eintreffen der Antwort.
 * Ein neues Bauteil gehört nie in ein inzwischen anderes Dokument.
 */
export function bindResult(ctx: GenCtx, docId: string, history: History): Binding {
  if (docId !== ctx.docId) return { kind: 'offer', reason: 'other-part' };
  if (ctx.mode === 'new' || ctx.mode === 'answer') {
    // Neues Bauteil: in Ordnung, solange am (leeren oder unveränderten) Dokument nichts passiert ist
    const cur = history.cursor >= 0 ? history.entries[history.cursor]?.id ?? null : null;
    return cur === ctx.baseEntryId ? { kind: 'apply' } : { kind: 'offer', reason: 'moved' };
  }
  const cur = history.cursor >= 0 ? history.entries[history.cursor] : undefined;
  if (cur?.id === ctx.baseEntryId) return { kind: 'apply' };
  const baseIdx = history.entries.findIndex((e) => e.id === ctx.baseEntryId);
  if (baseIdx < 0 || baseIdx > history.cursor) return { kind: 'offer', reason: 'moved' };
  // Zwischen Basis und aktuellem Stand nur Maßänderungen (Markierungen ohne Stand zählen nicht)?
  const between = history.entries.slice(baseIdx + 1, history.cursor + 1).filter((e) => e.snap);
  if (between.length && between.every((e) => e.kind === 'edit')) return { kind: 'apply-reapply', edits: between };
  return { kind: 'offer', reason: 'moved' };
}

/**
 * Maßänderungen aus der Wartezeit auf ein neues Ergebnis übertragen: Werte, deren Parameter es noch gibt.
 * Liefert die neuen Werte und welche übernommen bzw. verworfen wurden.
 */
export function reapplyEdits(edits: HistoryEntry[], base: Record<string, number>, result: { values: Record<string, number>; paramIds: string[] }) {
  const values = { ...result.values };
  const applied: string[] = [], dropped: string[] = [];
  for (const e of edits) {
    if (!e.snap) continue;
    for (const [id, v] of Object.entries(e.snap.values)) {
      if (Math.abs((base[id] ?? NaN) - v) < 1e-9) continue; // in der Wartezeit nicht geändert
      if (result.paramIds.includes(id)) { values[id] = v; if (!applied.includes(id)) applied.push(id); }
      else if (!dropped.includes(id)) dropped.push(id);
    }
  }
  return { values, applied, dropped };
}
