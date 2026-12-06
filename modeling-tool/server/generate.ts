import { evaluateModel } from '../src/core/geometry';
import { defaultValues, validateResponse, type GenerationResponse } from '../src/core/model';
import { askClaude, extractJson } from './claude';
import { applyHoleProfile } from '../src/core/holes';
import { buildPrompt, buildRepairPrompt, type GenerateRequest } from './prompt';
import { loadSettings } from './settings';

/** Fortschritt für die Oberfläche (UX-022) */
export type GenPhase =
  | { phase: 'draft'; attempt: number }
  | { phase: 'check'; attempt: number }
  | { phase: 'repair'; attempt: number; reason: string };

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

/** Ein verständlicher Satz, warum eine Korrektur nötig ist (die Rohfehler gehen nur an Claude) */
export function repairReason(errors: string[]): string {
  const e = errors.join(' | ');
  if (/kein JSON|kein gültiges JSON/i.test(e)) return 'Die Antwort war kein lesbares Modell.';
  if (/getrennt|Körper/i.test(e)) return 'Teile des Modells hängen nicht zusammen.';
  if (/Standardwerten/i.test(e)) return 'Das Modell ließ sich mit den eigenen Werten nicht berechnen.';
  if (/Knotentyp|unbekannt|nicht erlaubt/i.test(e)) return 'Das Modell nutzt eine Form, die MorphSmith nicht kennt.';
  if (/Ausdruck|Parameter/i.test(e)) return 'Ein Maß im Modell ist fehlerhaft.';
  return 'Die Antwort war unvollständig.';
}

export async function generate(req: GenerateRequest, log: (s: string) => void = () => {}, signal?: AbortSignal, onPhase: (p: GenPhase) => void = () => {}): Promise<GenerateResult> {
  const t0 = Date.now();
  const prompt = buildPrompt(req, loadSettings().tolerances);
  let current = prompt;
  let lastErrors: string[] = [];
  for (let attempt = 1; attempt <= 2; attempt++) {
    log(`Claude-Aufruf ${attempt} (${current.length} Zeichen)`);
    if (attempt === 1) onPhase({ phase: 'draft', attempt });
    const { text } = await askClaude(current, req.image, signal);
    onPhase({ phase: 'check', attempt });
    const c = checkOutput(text, req.meshes);
    if (c.ok) {
      // Normbohrungen bekommen den Durchmesser aus dem Toleranzprofil, wie beim Einfügen (UX-068)
      const tol = loadSettings().tolerances;
      const response = c.value.status === 'modell' && tol ? { ...c.value, modell: applyHoleProfile(c.value.modell, { screw: tol.screw }) } : c.value;
      return { response, attempts: attempt, durationMs: Date.now() - t0 };
    }
    lastErrors = c.errors;
    log(`Antwort abgelehnt: ${c.errors.slice(0, 5).join(' | ')}`);
    current = buildRepairPrompt(prompt, text, c.errors);
    if (attempt < 2) onPhase({ phase: 'repair', attempt: attempt + 1, reason: repairReason(c.errors) });
  }
  const err = new Error('Claude Code hat keine gültige Modellbeschreibung geliefert.') as Error & { details?: string[] };
  err.details = lastErrors;
  throw err;
}
