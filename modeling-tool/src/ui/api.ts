import type { Frage, GenerationResponse, ModelDoc } from '../core/model';

export interface GenerateBody {
  prompt: string;
  model?: ModelDoc;
  values?: Record<string, number>;
  clarification?: { originalPrompt: string; questions: Frage[]; answers?: string[] };
  allowSuggestions?: boolean;
  locked?: string[];
  protected?: string[];
  image?: string;
  selection?: { text: string; point: [number, number, number]; normal: [number, number, number]; size?: [number, number] };
}

/** Art eines Fehlers bei der Generierung; die Oberfläche wählt danach Text und Lösungsweg (errors.ts). */
export type ErrorKind = 'missing' | 'auth' | 'model' | 'limit' | 'too_long' | 'timeout' | 'failed' | 'invalid' | 'offline' | 'nonet' | 'busy' | 'aborted' | 'request' | 'unknown';
export class ApiError extends Error {
  constructor(message: string, public details: string[] = [], public kind: ErrorKind = 'unknown', public extra: { resetAt?: number; cli?: string } = {}) { super(message); }
}

/** Fortschritt vom Server (UX-022) */
export type GenPhase = { phase: 'draft' | 'check'; attempt: number; t: number } | { phase: 'repair'; attempt: number; reason: string; t: number };
type GenResult = { response: GenerationResponse; attempts: number; durationMs: number };

const toError = (status: number, data: { error?: string; kind?: ErrorKind; details?: string[]; resetAt?: number; cli?: string }) => {
  const kind: ErrorKind = data.kind ?? (status === 400 ? 'request' : 'unknown');
  return new ApiError(data.error || 'Unerwarteter Fehler.', [...(data.details || []), ...(kind === 'unknown' ? [`HTTP ${status}`] : [])], kind, { resetAt: data.resetAt, cli: data.cli });
};

/** Schickt eine Anfrage und liest den Fortschritt zeilenweise mit (NDJSON). */
export async function generateModel(body: GenerateBody, signal?: AbortSignal, onPhase?: (p: GenPhase) => void): Promise<GenResult> {
  const aborted = () => new ApiError('Abgebrochen.', [], 'aborted');
  let res: Response;
  try {
    res = await fetch('/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' }, body: JSON.stringify(body), signal });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw aborted();
    throw new ApiError('Keine Verbindung zum lokalen Dienst.', [(e as Error).message], 'offline');
  }
  if (!res.ok || !/ndjson/.test(res.headers.get('Content-Type') ?? '') || !res.body) {
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw toError(res.status, data);
    return data;
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (value) buf += dec.decode(value, { stream: true });
      let nl: number;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const raw = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
        if (!raw) continue;
        const msg = JSON.parse(raw);
        if (msg.type === 'phase') onPhase?.(msg);
        else if (msg.type === 'result') return msg;
        else if (msg.type === 'error') throw toError(msg.status ?? 500, msg);
      }
      if (done) break;
    }
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if ((e as Error).name === 'AbortError' || signal?.aborted) throw aborted();
    throw new ApiError('Die Verbindung zum lokalen Dienst ist abgebrochen.', [(e as Error).message], 'offline');
  }
  if (signal?.aborted) throw aborted();
  throw new ApiError('Die Verbindung zum lokalen Dienst ist abgebrochen.', ['Antwort ohne Ergebnis beendet'], 'offline');
}

export interface ConnectionTest { ok: boolean; version: string | null; loggedIn: boolean | null; ms: number | null; model: string | null; error?: string; kind?: ErrorKind; raw?: string }
export async function testConnection(model: string | null): Promise<ConnectionTest> {
  try { return await (await fetch('/api/cli-test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model }) })).json(); }
  catch { return { ok: false, version: null, loggedIn: null, ms: null, model, error: 'Keine Verbindung zum lokalen Dienst.', kind: 'offline' }; }
}
export async function genLog(): Promise<{ path: string; lines: { time: string; mode: string; status: string; durationMs: number; attempts: number; kind?: string; promptLength: number }[] } | null> {
  try { const r = await fetch('/api/genlog'); return r.ok ? await r.json() : null; } catch { return null; }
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
  logPrompts?: boolean;
  printer?: { id: string; bed: [number, number, number]; nozzle: number } | null;
}
export async function getSettings(): Promise<{ settings: AppSettings; detected: { path: string; source: string } | null; desktopApp: string | null }> {
  return fetch('/api/settings').then((r) => r.json());
}
export async function putSettings(s: AppSettings): Promise<AppSettings> {
  return (await fetch('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(s) }).then((r) => r.json())).settings;
}
export interface LibEntry { id: string; title: string; time: number; bytes: number; origin?: string | null; deletedAt?: number }
const enc = (v: string) => encodeURIComponent(v);
export async function listLibrary(): Promise<LibEntry[] | null> {
  try { const r = await fetch('/api/library'); return r.ok ? await r.json() : null; } catch { return null; }
}
export async function listTrash(): Promise<LibEntry[]> {
  try { const r = await fetch('/api/library/trash'); return r.ok ? await r.json() : []; } catch { return []; }
}
export async function readLibrary(id: string): Promise<Uint8Array | null> {
  try { const r = await fetch(`/api/library/${enc(id)}`); return r.ok ? new Uint8Array(await r.arrayBuffer()) : null; } catch { return null; }
}
/** Schreibt ein Bauteil in die Bibliothek. Liefert den Eintrag oder die Fehlerursache. */
export async function writeLibrary(id: string, data: Uint8Array, title: string, origin?: string | null): Promise<LibEntry | { error: string }> {
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/octet-stream', 'X-Title': enc(title) };
    if (origin !== undefined) headers['X-Origin'] = enc(origin ?? '');
    const r = await fetch(`/api/library/${enc(id)}`, { method: 'PUT', headers, body: data as BodyInit });
    if (r.ok) return await r.json();
    return { error: r.status === 413 ? 'Das Bauteil ist zu groß zum Speichern.' : 'Der lokale Dienst konnte das Bauteil nicht speichern. Erneut versuchen oder als Datei sichern.' };
  } catch { return { error: 'Keine Verbindung zum lokalen Dienst.' }; }
}
export const writeThumb = (id: string, dataUrl: string) => fetch(`/api/library/${enc(id)}/thumb`, { method: 'PUT', headers: { 'Content-Type': 'text/plain' }, body: dataUrl }).then(() => undefined, () => undefined);
export async function readThumb(id: string): Promise<string | null> {
  try { const r = await fetch(`/api/library/${enc(id)}/thumb`); return r.status === 200 ? await r.text() : null; } catch { return null; }
}
export const patchLibrary = (id: string, patch: { title?: string; origin?: string | null }) => fetch(`/api/library/${enc(id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) }).then(() => undefined, () => undefined);
export const trashLibrary = async (id: string) => { try { return (await fetch(`/api/library/${enc(id)}`, { method: 'DELETE' })).ok; } catch { return false; } };
export const restoreLibrary = async (id: string) => { try { return (await fetch(`/api/library/${enc(id)}/restore`, { method: 'POST' })).ok; } catch { return false; } };
