import { describe, expect, it } from 'vitest';
import { encodeMesh, finishMesh, importModel } from '../src/core/importers';
import { isZip, packMesh, packMorph, readProjectBytes, unpackMesh } from '../src/core/morphFile';
import { makeProject } from '../src/core/project';
import { defaultValues } from '../src/core/model';

/** Kugelähnliches, geschlossenes Netz mit n×n Segmenten (2·n² Dreiecke) */
function sphere(n: number): Float32Array {
  const p = (i: number, j: number) => { const t = (Math.PI * i) / n, f = (2 * Math.PI * j) / n; return [20 * Math.sin(t) * Math.cos(f), 20 * Math.sin(t) * Math.sin(f), 20 * Math.cos(t)]; };
  const out: number[] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = p(i, j), b = p(i + 1, j), c = p(i + 1, j + 1), d = p(i, j + 1); out.push(...a, ...b, ...c, ...a, ...c, ...d); }
  return new Float32Array(out);
}

describe('Kompaktes Projektformat (UX-048)', () => {
  it('Netz indiziert hin und zurück bitgenau', () => {
    const t = sphere(20);
    expect(Array.from(unpackMesh(packMesh(t)))).toEqual(Array.from(t));
  });
  it('Projekt mit 200 000-Dreieck-Netz ist mindestens 3× kleiner als das alte JSON und öffnet gleich', async () => {
    const tris = sphere(317); // 2·317² ≈ 201 000 Dreiecke
    const mesh = finishMesh(tris, 'kugel', 'stl');
    const doc = importModel(mesh);
    const proj = makeProject(doc, defaultValues(doc), { title: 'Kugel' });
    const oldJson = JSON.stringify({ ...proj, assets: { import1: encodeMesh(mesh) } });
    const morph = await packMorph(proj, { import1: mesh });
    expect(isZip(morph)).toBe(true);
    expect(oldJson.length / morph.length).toBeGreaterThanOrEqual(3);
    const r = await readProjectBytes(morph);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.project.title).toBe('Kugel');
      expect(r.meshes.import1.triangles.length).toBe(tris.length);
      expect(r.meshes.import1.info.triangles).toBe(mesh.info.triangles);
    }
  }, 30000);
  it('alte JSON-Projekte öffnen weiterhin', async () => {
    const mesh = finishMesh(sphere(8), 'k', 'stl');
    const doc = importModel(mesh);
    const json = JSON.stringify(makeProject(doc, defaultValues(doc), { title: 'Alt', assets: { import1: encodeMesh(mesh) } }));
    const r = await readProjectBytes(new TextEncoder().encode(json));
    expect(r.ok && r.project.title).toBe('Alt');
    expect(r.ok && r.meshes.import1.triangles.length).toBe(mesh.triangles.length);
  });
  it('beschädigte Dateien werden verständlich abgelehnt', async () => {
    expect((await readProjectBytes(new TextEncoder().encode('kein json'))).ok).toBe(false);
    const bad = new Uint8Array([0x50, 0x4b, 3, 4, 1, 2, 3]);
    const r = await readProjectBytes(bad);
    expect(r.ok).toBe(false);
  });
});
