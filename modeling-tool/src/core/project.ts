import { packHistory, unpackHistory, type History, type StoredHistory } from './history';
import type { StoredMesh } from './importers';
import { validateModelDoc, type ModelDoc } from './model';

export const PROJECT_FORMAT = 'druckteil-projekt';
/** v2: Verlauf mit Zuständen. v1-Dateien werden weiterhin gelesen. */
export const PROJECT_VERSION = 2;

export interface ProjectFile {
  format: typeof PROJECT_FORMAT;
  version: 1 | 2;
  savedAt: string;
  model: ModelDoc;
  values: Record<string, number>;
  /** Anzeigename des Projekts */
  title?: string;
  /** Gesperrte Parameter-IDs (Claude darf sie nicht ändern) */
  locked?: string[];
  /** Importierte Netze, auf die mesh-Knoten verweisen */
  assets?: Record<string, StoredMesh>;
  /** v2: Verlauf (gleiche Modelle nur einmal) */
  timeline?: StoredHistory;
  /** v1: Prompt-Liste bzw. Assistenten-Verlauf, nur Anzeige (wird beim Öffnen nicht übernommen) */
  history?: string[];
  chat?: unknown[];
}

export interface OpenedProject { model: ModelDoc; values: Record<string, number>; title?: string; locked: string[]; assets: Record<string, StoredMesh>; history: History | null }

export function makeProject(model: ModelDoc, values: Record<string, number>, extra: { title?: string; locked?: string[]; assets?: Record<string, StoredMesh>; history?: History } = {}): ProjectFile {
  const { history, ...rest } = extra;
  return {
    format: PROJECT_FORMAT, version: PROJECT_VERSION, savedAt: new Date().toISOString(), model, values: { ...values }, ...rest,
    ...(history && history.entries.length ? { timeline: packHistory(history) } : {}),
  };
}

const fillValues = (m: ModelDoc, v: Record<string, number> | undefined) => {
  const values: Record<string, number> = {};
  for (const p of m.parameters) { const x = v?.[p.id]; values[p.id] = typeof x === 'number' && Number.isFinite(x) ? x : p.value; }
  return values;
};

export function parseProject(text: string): { ok: true; project: OpenedProject } | { ok: false; errors: string[] } {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return { ok: false, errors: ['Die Datei enthält kein gültiges JSON.'] }; }
  const d = data as Partial<ProjectFile>;
  if (!d || d.format !== PROJECT_FORMAT) return { ok: false, errors: ['Das ist keine Projektdatei des Druckteil-Konstrukteurs.'] };
  if (d.version !== 1 && d.version !== 2) return { ok: false, errors: [`Projektversion ${String(d.version)} wird nicht unterstützt. Bitte die App aktualisieren.`] };
  const meshRefs = Object.keys(d.assets ?? {});
  const errs = validateModelDoc(d.model, { meshRefs });
  if (errs.length) return { ok: false, errors: errs };
  const model = d.model!;
  let history: History | null = null;
  if (d.version === 2 && d.timeline && Array.isArray(d.timeline.entries) && Array.isArray(d.timeline.models)) {
    try { history = unpackHistory(d.timeline, (m) => validateModelDoc(m, { meshRefs }).length === 0); } catch { history = null; }
    if (history && history.entries.length === 0) history = null;
  }
  return { ok: true, project: { model, values: fillValues(model, d.values), title: d.title, locked: Array.isArray(d.locked) ? d.locked : [], assets: d.assets ?? {}, history } };
}
