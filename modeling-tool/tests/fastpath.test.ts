import { describe, expect, it } from 'vitest';
import { evaluateModel, meshBodies, triangulate, type EvalSuccess } from '../src/core/geometry';
import { finishMesh, importModel } from '../src/core/importers';
import { defaultValues, type ModelDoc } from '../src/core/model';

// Prüfkörper: Box mit Bohrung (unsymmetrisch), als Netz importiert
const src = evaluateModel({ format: 'druckteil-modell', version: 1, name: 'P', parameters: [], geometry: { type: 'subtract', children: [{ type: 'box', size: [30, 20, 10], center: [0, 0, 5] }, { type: 'cylinder', diameter: 6, height: 12, center: [8, 3, 5] }] } } as unknown as ModelDoc, {}) as EvalSuccess;
const mesh = finishMesh(triangulate(src.geom), 'p', 'stl');
const doc = importModel(mesh);

describe('Schnellpfad für importierte Netze (UX-006)', () => {
  for (const [label, v] of [['Original', {}], ['skaliert', { groesseX: 45, groesseZ: 4 }], ['gedreht', { drehungX: 30, drehungY: 45, drehungZ: 60 }], ['beides', { groesseY: 33, drehungZ: 90, drehungX: -20 }]] as const) {
    it(`${label}: gleiche Hüllbox und Dreiecksanzahl wie der CSG-Pfad`, () => {
      const vals = { ...defaultValues(doc), ...v };
      const fast = evaluateModel(doc, vals, { import1: { triangles: mesh.triangles } }) as EvalSuccess;
      const csg = evaluateModel(doc, vals, { import1: { triangles: mesh.triangles } }, { noFastPath: true }) as EvalSuccess;
      expect(fast.ok && csg.ok).toBe(true);
      expect(fast.triangles).toBeDefined();
      for (let i = 0; i < 3; i++) {
        expect(Math.abs(fast.bbox.min[i] - csg.bbox.min[i])).toBeLessThan(1e-4);
        expect(Math.abs(fast.bbox.max[i] - csg.bbox.max[i])).toBeLessThan(1e-4);
      }
      expect(fast.triangles!.length).toBe(triangulate(csg.geom).length);
      expect(fast.bodies).toBe(csg.bodies);
    });
  }
  it('zählt getrennte Teile', () => {
    const t = mesh.triangles;
    const two = new Float32Array(t.length * 2); two.set(t); for (let i = 0; i < t.length; i++) two[t.length + i] = t[i] + (i % 3 === 0 ? 100 : 0);
    expect(meshBodies(t)).toBe(1);
    expect(meshBodies(two)).toBe(2);
  });
});
