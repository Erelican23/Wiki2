import { describe, expect, it } from 'vitest';
import { runChecks } from '../src/core/checks';
import { evaluateModel, resultTriangles, type EvalSuccess } from '../src/core/geometry';
import type { ModelDoc } from '../src/core/model';
import { fitsBed } from '../src/core/printers';

const ev = (geometry: unknown) => evaluateModel({ format: 'druckteil-modell', version: 1, name: 'T', parameters: [], geometry } as unknown as ModelDoc, {}) as EvalSuccess;
const checks = (r: EvalSuccess, bed?: [number, number, number]) => runChecks(resultTriangles(r), r.bodies, r.bbox.min[2], { minWall: 0.8, overhangAngle: 45, bed, size: r.bbox.size });
const tunnel = (gap: number, depth = 10) => ev({ type: 'subtract', children: [{ type: 'box', size: [gap + 20, depth, 10], center: [0, 0, 5] }, { type: 'box', size: [gap, depth + 2, 5], center: [0, 0, 2.5] }] });

describe('Druckregeln (UX-047)', () => {
  it('waagerechte M4-Bohrung erzeugt keinen Überhang-Hinweis', () => {
    const r = ev({ type: 'subtract', children: [{ type: 'box', size: [30, 20, 10], center: [0, 0, 5] }, { type: 'hole', standard: 'M4', kind: 'durchgang', depth: 22, center: [0, 10, 5], direction: 'y' }] });
    const c = checks(r);
    expect(c.find((x) => x.id === 'overhang')!.ok).toBe(true);
    expect(c.find((x) => x.id === 'bridge')).toBeUndefined();
  });
  it('8-mm-Brücke ohne Hinweis, auch wenn sie tief ist', () => {
    expect(checks(tunnel(8)).find((x) => x.id === 'bridge')).toBeUndefined();
    expect(checks(tunnel(8, 40)).find((x) => x.id === 'bridge')).toBeUndefined();
  });
  it('20-mm-Brücke: Hinweis mit Abhilfe und Stelle im Modell', () => {
    const b = checks(tunnel(20)).find((x) => x.id === 'bridge')!;
    expect(b.text).toMatch(/Brücke über (19|20) mm/);
    expect(b.text).toMatch(/Stützen/);
    expect(b.at).toBeDefined();
    expect(b.marks!.length).toBeGreaterThan(0);
  });
  it('dünnste Stelle hat eine Koordinate (UX-015)', () => {
    const w = checks(tunnel(8)).find((x) => x.id === 'wall')!;
    expect(w.at).toHaveLength(3);
  });
});

describe('Druckraum (UX-008)', () => {
  it('300 × 100 mm großes Teil passt nicht in den P1S (300 × 20 passt schräg)', () => {
    const r = ev({ type: 'box', size: [300, 100, 10], center: [0, 0, 5] });
    expect(checks(r, [256, 256, 256]).find((x) => x.id === 'bed')!.text).toBe('Passt nicht in den Druckraum (256 × 256 × 256 mm). Bauteil kleiner machen oder teilen.');
  });
  it('gedreht oder schräg', () => {
    expect(fitsBed([200, 100, 10], [256, 256, 256])).toBe('ok');
    expect(fitsBed([300, 100, 10], [320, 256, 256])).toBe('ok');
    expect(fitsBed([300, 100, 10], [256, 320, 256])).toBe('rotate');
    expect(fitsBed([300, 20, 10], [256, 256, 256])).toBe('diagonal');
    expect(fitsBed([100, 100, 300], [256, 256, 256])).toBe('no');
  });
});
