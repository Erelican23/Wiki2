/**
 * Zentraler Zustand der Oberfläche. Ein kleiner Store mit useSyncExternalStore:
 * Komponenten lesen per Selektor, Befehle (actions.ts) schreiben über set().
 */
import { useSyncExternalStore } from 'react';
import type { PrintCheck } from '../../core/checks';
import { emptyHistory, type History } from '../../core/history';
import type { ImportedMesh } from '../../core/importers';
import type { Frage, HoleStandard, ModelDoc } from '../../core/model';
import type { ThreeMfObject } from '../../core/threemfImport';
import type { AppSettings } from '../api';
import type { Computed } from '../geomClient';
import type { LibEntry } from '../api';
import type { GenCtx, GenState } from './genMachine';
import type { HistoryEntry } from '../../core/history';
import type { Measurement, ViewName } from '../Viewer';
import type { Arrangement } from '../../core/place';

/** Ab dieser Breite (CSS-px) ist der Verlauf ohne gespeicherte Wahl offen; das Modell behält ≥ 800 px (UX-034) */
export const HISTORY_OPEN_AT = 1360;
export interface CliStatus { cli: string; source: string; version: string | null; loggedIn: boolean | null }
export interface Shown { model: ModelDoc; values: Record<string, number>; result: Computed; triangles: Float32Array }
export type Tool = 'orbit' | 'insert' | 'measure' | 'cut';
export type Assets = Record<string, ImportedMesh>;
/** Meldung. `kind` ordnet sie einer Art zu (z. B. 'export'): eine spätere Erfolgsmeldung derselben Art ersetzt einen Fehler. */
export interface Notice { id: number; text: string; level: 'info' | 'error' | 'ok'; details?: string[]; action?: { label: string; run: () => void }; kind?: string }
export interface GenStep { key: string; label: string; startedAt: number; endedAt?: number }
export type Dialog = null | 'settings' | 'templates' | 'shortcuts' | 'trash' | 'quit';


/** Ergebnis einer Generierung, das nicht mehr zum offenen Bauteil/Stand passt (UX-066) */
export interface Offer { ctx: GenCtx; entry: Omit<HistoryEntry, 'id' | 'time'> & { snap: NonNullable<HistoryEntry['snap']> }; reason: 'other-part' | 'moved' }

export const newDocId = () => `doc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export interface AppState {
  /** Kennung des offenen Bauteils (wechselt bei Neu, Vorlage, Öffnen, Import) */
  docId: string;
  history: History;
  assets: Assets;
  /** Werte, wie sie in den Feldern stehen (können ungültig sein); null = Werte des aktuellen Zustands */
  draft: Record<string, number> | null;
  unreadable: string[];
  paramErrors: string[];
  /** Zuletzt gültig berechneter Stand (Vorschau) */
  shown: Shown | null;
  title: string;
  /** Verknüpfte Datei (geöffnet oder exportiert); Strg+S aktualisiert sie */
  projectPath: string | null;
  /** Verlauf beim letzten Schreiben der verknüpften Datei (ungleich = Datei nicht aktuell) */
  fileSnapshot: History | null;
  /** Speicherstand in der Bibliothek */
  saveState: 'leer' | 'gesichert' | 'ungesichert';
  savedAt: number | null;
  /** Bauteilbibliothek (null = noch nicht geladen) und Papierkorb */
  library: LibEntry[] | null;
  trash: LibEntry[] | null;
  /** Letzte Sitzung wird gerade wiederhergestellt */
  restoring: boolean;
  /** Ursache, falls die automatische Sicherung zuletzt fehlgeschlagen ist */
  autosaveError: string | null;
  /** Internetverbindung laut Browser */
  online: boolean;

  /** Zustandsautomat der Generierung; busy und question werden daraus abgeleitet */
  gen: GenState;
  busy: { startedAt: number; prompt: string; isChange: boolean } | null;
  offer: Offer | null;
  /** Offene Rückfrage (auch während nebenher eine Änderung läuft) */
  question: { entryId: string; originalPrompt: string; questions: Frage[]; base?: 'new' | 'change' } | null;
  /** Antworten im Rückfrage-Formular, je Frage ein Feld (UX-005) */
  qAnswers: string[];
  /** Phasen der laufenden Anfrage mit Zeit je Schritt (UX-022) */
  genSteps: GenStep[];
  image: { name: string; dataUrl: string } | null;
  newPartHint: string | null;
  /** Kettenschloss: Maße eines importierten Teils proportional ändern */
  ratioLock: boolean;
  /** Text in der Eingabezeile (geteilt zwischen Startansicht, Eingabezeile und Antwort-Chips) */
  prompt: string;

  tool: Tool;
  insert: { item: string; standard: HoleStandard; diameter: number | null; arrange: Arrangement };
  clip: { axis: 'x' | 'y' | 'z'; pos: number; flip: boolean };
  measurement: Measurement | null;
  /** Vergleich „Stand before ↔ Stand after“ (UX-071). Ist after nicht der aktuelle Stand, zeigt die Ansicht vorübergehend `view`. */
  compare: { triangles: Float32Array; label: string; before: number; after: number; view: Float32Array | null } | null;
  display: { dims: boolean; edges: boolean; grid: boolean; overhangs: boolean };
  /** Angeklickter Druckbarkeitsbefund, im Modell markiert (UX-015) */
  focusCheck: string | null;
  view: ViewName;
  fitKey: number;
  checks: PrintCheck[] | null;
  highlight: string[];
  focusGroup: string | null;
  computing: boolean;
  importing: string | null;

  historyOpen: boolean;
  inspectorOpen: boolean;
  dialog: Dialog;
  /** Sehr großes Netz beim Import: vereinfachen oder unverändert übernehmen (UX-007) */
  bigImport: { file: string; name: string; format: 'stl' | 'obj' | 'step' | '3mf'; tris: Float32Array; count: number; simple: { triangles: Float32Array; count: number; deviation: number }; skipped: string[]; warnings: string[] } | null;
  pick3mf: { file: string; objects: ThreeMfObject[]; skipped: string[]; warnings: string[] } | null;
  /** Im Modell gewählte Fläche als Kontext für den nächsten Änderungswunsch (UX-040) */
  selection: { text: string; point: [number, number, number]; normal: [number, number, number]; size?: [number, number] } | null;
  /** Stapel von höchstens 3 Meldungen, neueste zuletzt (UX-027) */
  notices: Notice[];
  cli: CliStatus | null | undefined;
  settings: AppSettings;
  dark: boolean;
}

const readPref = (k: string, d: boolean) => { try { const v = localStorage.getItem(k); return v === null ? d : v === '1'; } catch { return d; } };

export const initialState = (): AppState => ({
  docId: newDocId(), gen: { phase: 'idle' }, offer: null,
  history: emptyHistory(), assets: {}, draft: null, unreadable: [], paramErrors: [], shown: null,
  title: 'Neues Bauteil', projectPath: null, fileSnapshot: null, saveState: 'leer', savedAt: null, library: null, trash: null, restoring: false, autosaveError: null, online: typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  busy: null, question: null, qAnswers: [], genSteps: [], image: null, newPartHint: null, prompt: '', ratioLock: true,
  tool: 'orbit', insert: { item: 'durchgang', standard: 'M3', diameter: null, arrange: { kind: 'single', axis: 'X', n1: 4, n2: 2, pitch1: 10, pitch2: 10 } }, clip: { axis: 'x', pos: 0.5, flip: false }, measurement: null, compare: null,
  display: { dims: true, edges: true, grid: true, overhangs: false }, focusCheck: null, view: 'iso', fitKey: 0, checks: null, highlight: [], focusGroup: null, computing: false, importing: null,
  historyOpen: readPref('dk.historyOpen', typeof window !== 'undefined' ? window.innerWidth >= HISTORY_OPEN_AT : true), inspectorOpen: true,
  dialog: null, bigImport: null, pick3mf: null, notices: [], selection: null, cli: undefined, settings: {}, dark: false,
});

let state: AppState = initialState();
const listeners = new Set<() => void>();

export const get = () => state;
export function set(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) {
  const p = typeof patch === 'function' ? patch(state) : patch;
  state = { ...state, ...p };
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export function useApp<T>(sel: (s: AppState) => T): T {
  return useSyncExternalStore(subscribe, () => sel(state));
}

/** Nur für Tests: Zustand zurücksetzen */
export function resetStore() { state = initialState(); listeners.forEach((l) => l()); }
