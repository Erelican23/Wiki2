import type { StoredMesh } from './importers';
import { validateModelDoc, type ModelDoc } from './model';

export const PROJECT_FORMAT = 'druckteil-projekt';
export const PROJECT_VERSION = 1;

export interface ProjectFile {
  format: typeof PROJECT_FORMAT;
  version: typeof PROJECT_VERSION;
  savedAt: string;
  model: ModelDoc;
  values: Record<string, number>;
  /** Verlauf der Prompts, nur zur Information */
  history?: string[];
  /** Anzeigename des Projekts */
  title?: string;
  /** Gesperrte Parameter-IDs (Claude darf sie nicht ändern) */
  locked?: string[];
  /** Assistenten-Verlauf (nur Anzeige) */
  chat?: unknown[];
  /** Importierte Netze, auf die mesh-Knoten verweisen */
  assets?: Record<string, StoredMesh>;
}

export function makeProject(model: ModelDoc, values: Record<string, number>, history: string[] = [], extra: Pick<ProjectFile, 'title' | 'locked' | 'chat' | 'assets'> = {}): ProjectFile {
  return { format: PROJECT_FORMAT, version: PROJECT_VERSION, savedAt: new Date().toISOString(), model, values: { ...values }, history, ...extra };
}

export function parseProject(text: string): { ok: true; project: ProjectFile } | { ok: false; errors: string[] } {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return { ok: false, errors: ['Die Datei enthält kein gültiges JSON'] }; }
  const d = data as Partial<ProjectFile>;
  if (!d || d.format !== PROJECT_FORMAT) return { ok: false, errors: ['Keine Projektdatei dieses Werkzeugs (format fehlt)'] };
  if (d.version !== PROJECT_VERSION) return { ok: false, errors: [`Projektversion ${String(d.version)} wird nicht unterstützt`] };
  const errs = validateModelDoc(d.model, { meshRefs: Object.keys(d.assets ?? {}) });
  if (errs.length) return { ok: false, errors: errs };
  const values: Record<string, number> = {};
  for (const p of d.model!.parameters) {
    const v = d.values?.[p.id];
    values[p.id] = typeof v === 'number' && Number.isFinite(v) ? v : p.value;
  }
  return { ok: true, project: { ...(d as ProjectFile), values } };
}
