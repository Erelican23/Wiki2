/**
 * Von Hand geänderte Maße bei KI-Änderungen schützen (UX-028).
 * „Von Hand geändert“ = aktueller Wert weicht vom Wert im Modell ab. Das Modell trägt die Werte der letzten
 * KI-Antwort (bzw. der Vorlage); jede Maßänderung danach erzeugt genau diese Abweichung.
 */
import type { ModelDoc, Param } from './model';

const EPS = 1e-9;

export function manualParams(model: ModelDoc, values: Record<string, number>): string[] {
  return model.parameters.filter((p) => p.id in values && Math.abs(values[p.id] - p.value) > EPS).map((p) => p.id);
}

const norm = (s: string) => s.toLowerCase().normalize('NFC');

/** Nennt der Text dieses Maß (ID, Bezeichnung oder ein längeres Wort daraus)? */
export function mentionsParam(p: Pick<Param, 'id' | 'label'>, text: string): boolean {
  const t = norm(text);
  if (t.includes(norm(p.id)) || t.includes(norm(p.label))) return true;
  return norm(p.label).split(/[^a-zäöüß0-9]+/).some((w) => w.length >= 4 && t.includes(w));
}

/** Betrifft der Wunsch das ganze Teil (z. B. „alles 20 % größer“)? Dann wird nichts geschützt. */
export function isGlobalChange(text: string): boolean {
  return /\b(alle[sn]?|gesamte?[ns]?|insgesamt|komplett|proportional|überall)\b|\d+(?:[.,]\d+)?\s*%|skalier/i.test(text);
}

/** IDs, die mit diesem Wunsch als „bitte beibehalten“ an Claude gehen (gesperrte laufen getrennt). */
export function protectedFor(model: ModelDoc, values: Record<string, number>, locked: string[], text: string): string[] {
  if (isGlobalChange(text)) return [];
  return manualParams(model, values).filter((id) => !locked.includes(id) && !mentionsParam(model.parameters.find((p) => p.id === id)!, text));
}

/** Welche geschützten Werte hat Claude trotzdem geändert? */
export function overridden(prot: string[], sent: Record<string, number>, result: ModelDoc, resultValues: Record<string, number>) {
  return prot.flatMap((id) => {
    const p = result.parameters.find((x) => x.id === id);
    if (!p || !(id in sent) || Math.abs(resultValues[id] - sent[id]) <= EPS) return [];
    return [{ id, label: p.label, unit: p.unit, mine: sent[id], theirs: resultValues[id] }];
  });
}
