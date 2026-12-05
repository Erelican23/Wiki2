import type { ModelDoc } from './model';

export interface DiffEntry { kind: 'neu' | 'geaendert' | 'umbenannt' | 'entfernt'; text: string; id?: string }

const f = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 2 });

/** Unterschiede der Parameter zwischen altem Stand (mit eingestellten Werten) und neuem Modell. */
export function diffParams(oldM: ModelDoc, oldV: Record<string, number>, newM: ModelDoc): { entries: DiffEntry[]; unchanged: number } {
  const entries: DiffEntry[] = [];
  const old = new Map(oldM.parameters.map((p) => [p.id, p]));
  const added = [] as ModelDoc['parameters'];
  let unchanged = 0;
  for (const p of newM.parameters) {
    const o = old.get(p.id);
    if (!o) { added.push(p); continue; }
    const ov = oldV[p.id] ?? o.value;
    if (Math.abs(ov - p.value) > 1e-9) entries.push({ kind: 'geaendert', id: p.id, text: `${p.label}: ${f(ov)} → ${f(p.value)} ${p.unit}`.trim() });
    else if (o.label !== p.label) entries.push({ kind: 'umbenannt', id: p.id, text: `${o.label} → ${p.label}` });
    else unchanged++;
    old.delete(p.id);
  }
  // Umbenennung erkennen: entfernter und neuer Parameter mit gleichem Wert und gleicher Einheit
  for (const p of added) {
    const match = [...old.values()].find((o) => o.unit === p.unit && Math.abs((oldV[o.id] ?? o.value) - p.value) < 1e-9);
    if (match) { entries.push({ kind: 'umbenannt', id: p.id, text: `${match.label} → ${p.label} (${f(p.value)} ${p.unit} übernommen)`.trim() }); old.delete(match.id); }
    else entries.push({ kind: 'neu', id: p.id, text: `${p.label} ${f(p.value)} ${p.unit}`.trim() });
  }
  for (const o of old.values()) entries.push({ kind: 'entfernt', id: o.id, text: o.label });
  const order = { neu: 0, geaendert: 1, umbenannt: 2, entfernt: 3 };
  entries.sort((a, b) => order[a.kind] - order[b.kind]);
  return { entries, unchanged };
}
