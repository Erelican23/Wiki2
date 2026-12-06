import { describe, expect, it } from 'vitest';
import { isGlobalChange, manualParams, mentionsParam, overridden, protectedFor } from '../src/core/manual';
import type { ModelDoc } from '../src/core/model';

const m = { format: 'druckteil-modell', version: 1, name: 'x', parameters: [
  { id: 'laenge', label: 'Länge', unit: 'mm', value: 80 },
  { id: 'lochDurchmesser', label: 'Bohrungsdurchmesser', unit: 'mm', value: 4.5 },
  { id: 'wand', label: 'Wandstärke', unit: 'mm', value: 3 },
], geometry: { type: 'box', size: ['laenge', 10, 'wand'] } } as unknown as ModelDoc;

describe('Hand-Werte schützen (UX-028)', () => {
  it('erkennt von Hand geänderte Werte', () => {
    expect(manualParams(m, { laenge: 90, lochDurchmesser: 4.5, wand: 3 })).toEqual(['laenge']);
  });
  it('nennt der Wunsch das Maß, ist es frei', () => {
    expect(mentionsParam(m.parameters[0], 'Länge auf 100')).toBe(true);
    expect(mentionsParam(m.parameters[1], 'Bohrungen als Langloch')).toBe(false);
    expect(mentionsParam(m.parameters[2], 'wandstärke 4')).toBe(true);
  });
  it('ganzes Teil: nichts geschützt', () => {
    expect(isGlobalChange('alles 20 % größer')).toBe(true);
    expect(isGlobalChange('Bohrungen als Langloch')).toBe(false);
    const v = { laenge: 90, lochDurchmesser: 5, wand: 3 };
    expect(protectedFor(m, v, [], 'Bohrungen als Langloch')).toEqual(['laenge', 'lochDurchmesser']);
    expect(protectedFor(m, v, ['laenge'], 'Bohrungen als Langloch')).toEqual(['lochDurchmesser']);
    expect(protectedFor(m, v, [], 'alles 20 % größer')).toEqual([]);
  });
  it('meldet, welche geschützten Werte Claude geändert hat', () => {
    expect(overridden(['laenge', 'wand'], { laenge: 90, wand: 3 }, m, { laenge: 80, lochDurchmesser: 4.5, wand: 3 })).toEqual([{ id: 'laenge', label: 'Länge', unit: 'mm', mine: 90, theirs: 80 }]);
  });
});
