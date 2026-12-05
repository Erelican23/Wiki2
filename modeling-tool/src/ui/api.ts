import type { GenerationResponse, ModelDoc } from '../core/model';

export interface GenerateBody {
  prompt: string;
  model?: ModelDoc;
  values?: Record<string, number>;
  clarification?: { originalPrompt: string; questions: string[] };
  allowSuggestions?: boolean;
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
