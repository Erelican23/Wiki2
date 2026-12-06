import { evaluateModel } from '../src/core/geometry';
import { defaultValues, validateResponse, type GenerationResponse } from '../src/core/model';
import { askClaude, extractJson } from './claude';
import { buildPrompt, buildRepairPrompt, type GenerateRequest } from './prompt';
import { loadSettings } from './settings';

export interface GenerateResult {
  response: GenerationResponse;
  attempts: number;
  durationMs: number;
}

/** Prüft eine Antwort vollständig: Format, Ausdrücke und berechenbare, zusammenhängende Geometrie. */
export function checkOutput(text: string, meshes: GenerateRequest['meshes'] = {}): { ok: true; value: GenerationResponse } | { ok: false; errors: string[] } {
  let json: unknown;
  try { json = extractJson(text); } catch (e) { return { ok: false, errors: [(e as Error).message] }; }
  const refs = Object.keys(meshes ?? {});
  const v = validateResponse(json, { meshRefs: refs });
  if (!v.ok) return v;
  if (v.value.status === 'modell') {
    const m = v.value.modell;
    // Importierte Netze: Quader gleicher Größe als Platzhalter (die echten Dreiecke hat nur die Oberfläche)
    const r = evaluateModel(m, defaultValues(m), Object.fromEntries(refs.map((k) => [k, { size: meshes![k].size }])));
    if (!r.ok) return { ok: false, errors: r.errors.map((e) => `Mit den Standardwerten: ${e}`) };
    if (r.bodies > 1 && !refs.length) return { ok: false, errors: r.warnings };
  }
  return v;
}

export async function generate(req: GenerateRequest, log: (s: string) => void = () => {}, signal?: AbortSignal): Promise<GenerateResult> {
  const t0 = Date.now();
  const prompt = buildPrompt(req, loadSettings().tolerances);
  let current = prompt;
  let lastErrors: string[] = [];
  for (let attempt = 1; attempt <= 2; attempt++) {
    log(`Claude-Aufruf ${attempt} (${current.length} Zeichen)`);
    const { text } = await askClaude(current, req.image, signal);
    const c = checkOutput(text, req.meshes);
    if (c.ok) return { response: c.value, attempts: attempt, durationMs: Date.now() - t0 };
    lastErrors = c.errors;
    log(`Antwort abgelehnt: ${c.errors.slice(0, 5).join(' | ')}`);
    current = buildRepairPrompt(prompt, text, c.errors);
  }
  const err = new Error('Claude Code hat keine gültige Modellbeschreibung geliefert.') as Error & { details?: string[] };
  err.details = lastErrors;
  throw err;
}
