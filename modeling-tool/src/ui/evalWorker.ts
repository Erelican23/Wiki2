/// <reference lib="webworker" />
// Geometrie-Berechnung für Modelle mit importierten Netzen: läuft im Hintergrund, damit die Oberfläche
// bei großen Netzen bedienbar bleibt; die App bricht nach einem Zeitlimit ab.
import { evaluateModel, resultTriangles, type MeshStore } from '../core/geometry';
import type { ModelDoc } from '../core/model';

const meshes: MeshStore = {};
type Msg = { type: 'mesh'; ref: string; triangles: Float32Array } | { type: 'eval'; id: number; doc: ModelDoc; values: Record<string, number> };

self.onmessage = (e: MessageEvent<Msg>) => {
  const m = e.data;
  if (m.type === 'mesh') { meshes[m.ref] = { triangles: m.triangles }; return; }
  try {
    const r = evaluateModel(m.doc, m.values, meshes);
    if (!r.ok) { self.postMessage({ id: m.id, ok: false, errors: r.errors }); return; }
    const triangles = resultTriangles(r);
    const { geom: _g, triangles: _t, ...rest } = r; // eslint-disable-line @typescript-eslint/no-unused-vars
    (self as unknown as Worker).postMessage({ id: m.id, ...rest, triangles }, [triangles.buffer]);
  } catch (err) {
    self.postMessage({ id: m.id, ok: false, errors: [`Geometrie konnte nicht berechnet werden: ${(err as Error).message}`] });
  }
};
