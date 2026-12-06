import { describe, expect, it } from 'vitest';
import tpl from '../src/templates/templates.json';
import { evaluateModel, resultTriangles } from '../src/core/geometry';
import { faceHit, listFaces, placeElement } from '../src/core/place';
import { validateModelDoc, type ModelDoc } from '../src/core/model';

const T = ((tpl as unknown as { templates?: unknown[] }).templates ?? tpl) as { id: string; model: ModelDoc }[];
const plate = T.find((x) => x.id === 'montageplatte')!.model;
const vals = Object.fromEntries(plate.parameters.map((p) => [p.id, p.value]));
const ev = (m: ModelDoc, v: Record<string, number>) => { const r = evaluateModel(m, v, {}); if (!r.ok) throw new Error(r.errors.join()); return r; };

describe('Einfügen ohne Maus und Anordnungen (UX-024, UX-025)', () => {
  const r0 = ev(plate, vals);
  const faces = listFaces(plate, r0.scope, resultTriangles(r0));
  it('Flächenliste nennt die Oberseite zuerst', () => {
    expect(faces[0].name).toMatch(/^Oben – Platte, 80 × 50 mm/);
  });
  it('M3-Durchgang mittig auf der Oberseite, ohne Einrasten verschoben', () => {
    const res = placeElement(plate, vals, r0.scope, faceHit(faces[0], 1.2, 0), { kind: 'hole', holeKind: 'durchgang' }, 'M3');
    if ('error' in res) throw new Error(res.error);
    expect(res.values.bohrung1X).toBe(1.2);
  });
  it('Gespiegelt: zwei Bohrungen, ein gemeinsamer Abstandsparameter', () => {
    const res = placeElement(plate, vals, r0.scope, faceHit(faces[0], 0, 0), { kind: 'hole', holeKind: 'durchgang', arrange: { kind: 'mirror', axis: 'X' } }, 'M3');
    if ('error' in res) throw new Error(res.error);
    expect(validateModelDoc(res.model)).toEqual([]);
    expect(res.values.bohrung1X).toBe(20);
    const before = ev(plate, vals), after = ev(res.model, res.values);
    expect(after.bodies).toBe(1);
    // zwei Löcher: Volumen sinkt um 2 × π·(3,4/2)²·5 (Platte 5 mm, Norm-Durchgang M3 3,4 mm) ± Segmentierung
    const vol = (t: Float32Array) => { let v = 0; for (let i = 0; i < t.length; i += 9) v += (t[i] * (t[i + 4] * t[i + 8] - t[i + 5] * t[i + 7]) - t[i + 1] * (t[i + 3] * t[i + 8] - t[i + 5] * t[i + 6]) + t[i + 2] * (t[i + 3] * t[i + 7] - t[i + 4] * t[i + 6])) / 6; return v; };
    const dv = vol(resultTriangles(before)) - vol(resultTriangles(after));
    expect(dv).toBeGreaterThan(2 * Math.PI * 1.7 ** 2 * 5 * 0.95);
    expect(dv).toBeLessThan(2 * Math.PI * 1.7 ** 2 * 5 * 1.05);
  });
  it('Reihe mit 4 Bohrungen hat „Anzahl“ und „Abstand“; Anzahl ist änderbar', () => {
    const res = placeElement(plate, vals, r0.scope, faceHit(faces[0], 0, 0), { kind: 'hole', holeKind: 'durchgang', arrange: { kind: 'row', axis: 'X', n1: 4, pitch1: 10 } }, 'M3');
    if ('error' in res) throw new Error(res.error);
    const labels = res.model.parameters.filter((p) => p.group === res.group).map((p) => p.label);
    expect(labels).toContain('Anzahl'); expect(labels).toContain('Abstand in X');
    const a = ev(res.model, res.values), b = ev(res.model, { ...res.values, bohrung1AnzahlX: 2 });
    expect(resultTriangles(a).length).toBeGreaterThan(resultTriangles(b).length);
  });
});
