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

/** Art eines Fehlers bei der Generierung; die Oberfläche wählt danach Text und Lösungsweg (errors.ts). */
export type ErrorKind = 'missing' | 'auth' | 'limit' | 'too_long' | 'timeout' | 'failed' | 'invalid' | 'offline' | 'nonet' | 'busy' | 'aborted' | 'request' | 'unknown';
export class ApiError extends Error {
  constructor(message: string, public details: string[] = [], public kind: ErrorKind = 'unknown', public extra: { resetAt?: number; cli?: string } = {}) { super(message); }
}

export async function generateModel(body: GenerateBody, signal?: AbortSignal): Promise<{ response: GenerationResponse; attempts: number; durationMs: number }> {
  let res: Response;
  try {
    res = await fetch('/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new ApiError('Abgebrochen.', [], 'aborted');
    throw new ApiError('Keine Verbindung zum lokalen Dienst.', [(e as Error).message], 'offline');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const kind: ErrorKind = data.kind ?? (res.status === 400 ? 'request' : 'unknown');
    throw new ApiError(data.error || 'Unerwarteter Fehler.', [...(data.details || []), ...(kind === 'unknown' ? [`HTTP ${res.status}`] : [])], kind, { resetAt: data.resetAt, cli: data.cli });
  }
  return data;
}

/** Ist der lokale Dienst erreichbar? (startet keinen CLI-Prozess) */
export async function ping(): Promise<boolean> {
  try { return (await fetch('/api/ping')).ok; } catch { return false; }
}

export async function backendStatus(fresh = false): Promise<{ cli: string; source: string; version: string | null; loggedIn: boolean | null } | null> {
  try { const r = await fetch(`/api/status${fresh ? '?fresh=1' : ''}`); return r.ok ? await r.json() : null; } catch { return null; }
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
/** Schreibt die automatische Sicherung. Liefert null bei Erfolg, sonst die Ursache. */
export async function storeAutosave(text: string): Promise<string | null> {
  const d = (window as unknown as { desktop?: { autosave?: (t: string) => Promise<string | null> } }).desktop;
  if (d?.autosave) { try { return await d.autosave(text); } catch (e) { return (e as Error).message; } }
  try {
    const r = await fetch('/api/autosave', { method: 'PUT', headers: { 'Content-Type': 'text/plain' }, body: text });
    if (r.ok) return null;
    return r.status === 413 ? 'Das Projekt ist zu groß für die automatische Sicherung.' : `Der lokale Dienst hat die Sicherung abgelehnt (${r.status}).`;
  } catch { return 'Keine Verbindung zum lokalen Dienst.'; }
}
/** Beim Schließen des Browserfensters: Sicherung ohne auf die Antwort zu warten */
export const beaconAutosave = (text: string) => { try { return navigator.sendBeacon('/api/autosave', new Blob([text], { type: 'text/plain' })); } catch { return false; } };

export interface ClosedPart { id: string; title: string; time: number; bytes: number }
export async function closePart(text: string): Promise<string | null> {
  try { const r = await fetch('/api/closed', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: text }); return r.ok ? null : `Fehler ${r.status}`; } catch (e) { return (e as Error).message; }
}
export async function listClosed(): Promise<ClosedPart[]> {
  try { const r = await fetch('/api/closed'); return r.ok ? await r.json() : []; } catch { return []; }
}
export async function readClosed(id: string): Promise<string | null> {
  try { const r = await fetch(`/api/closed/${encodeURIComponent(id)}`); return r.ok ? await r.text() : null; } catch { return null; }
}
