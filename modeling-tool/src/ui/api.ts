import type { Frage, GenerationResponse, ModelDoc } from '../core/model';

export interface GenerateBody {
  prompt: string;
  model?: ModelDoc;
  values?: Record<string, number>;
  clarification?: { originalPrompt: string; questions: Frage[] };
  allowSuggestions?: boolean;
  locked?: string[];
  image?: string;
}

export class ApiError extends Error {
  constructor(message: string, public details: string[] = []) { super(message); }
}

export async function generateModel(body: GenerateBody, signal?: AbortSignal): Promise<{ response: GenerationResponse; attempts: number; durationMs: number }> {
  let res: Response;
  try {
    res = await fetch('/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new ApiError('Abgebrochen.');
    throw new ApiError('Das lokale Backend ist nicht erreichbar. Läuft „npm start“?');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || `Fehler ${res.status}`, data.details || []);
  return data;
}

export async function backendStatus(): Promise<{ cli: string; source: string; version: string | null; loggedIn: boolean | null } | null> {
  try { const r = await fetch('/api/status'); return r.ok ? await r.json() : null; } catch { return null; }
}

export interface AppSettings {
  cliPath?: string | null; model?: string | null; slicerPath?: string | null; theme?: 'hell' | 'dunkel' | null;
  tolerances?: { fit: number; loose: number; screw: number; nozzle: number } | null;
}
export async function getSettings(): Promise<{ settings: AppSettings; detected: { path: string; source: string } | null; desktopApp: string | null }> {
  return fetch('/api/settings').then((r) => r.json());
}
export async function putSettings(s: AppSettings): Promise<AppSettings> {
  return (await fetch('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(s) }).then((r) => r.json())).settings;
}
export async function loadAutosave(): Promise<string | null> {
  try { const r = await fetch('/api/autosave'); return r.status === 200 ? await r.text() : null; } catch { return null; }
}
export function storeAutosave(text: string) {
  return fetch('/api/autosave', { method: 'PUT', headers: { 'Content-Type': 'text/plain' }, body: text }).catch(() => {});
}
