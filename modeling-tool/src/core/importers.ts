/**
 * Import fremder Netze (STL binär/ASCII, OBJ, STEP über OpenCascade) als feste Grundkörper.
 * Ergebnis ist immer eine flache Dreiecksliste in mm, mittig auf der Druckplatte (z ≥ 0).
 */

export interface MeshInfo {
  triangles: number;
  size: [number, number, number];
  /** Kanten, die nur zu einem Dreieck gehören (Loch im Netz) */
  openEdges: number;
  /** Kanten mit mehr als zwei Dreiecken */
  nonManifoldEdges: number;
  /** geschlossen und mannigfaltig: Bohrungen/Booleans zuverlässig */
  closed: boolean;
}
export interface ImportedMesh { name: string; format: 'stl' | 'obj' | 'step'; triangles: Float32Array; info: MeshInfo }

export const MAX_TRIANGLES = 250_000;
export const SLOW_TRIANGLES = 60_000;

export class ImportError extends Error {}

export function parseStl(buf: ArrayBuffer): Float32Array {
  const dv = new DataView(buf);
  if (buf.byteLength >= 84) {
    const n = dv.getUint32(80, true);
    if (84 + n * 50 === buf.byteLength) {
      const out = new Float32Array(n * 9);
      for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) out[i * 9 + k] = dv.getFloat32(84 + i * 50 + 12 + k * 4, true);
      return out;
    }
  }
  const text = new TextDecoder().decode(buf);
  if (!/^\s*solid/i.test(text) || !/vertex/i.test(text)) throw new ImportError('Die Datei ist keine gültige STL-Datei.');
  const nums: number[] = [];
  const re = /vertex\s+([-+\deE.]+)\s+([-+\deE.]+)\s+([-+\deE.]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) nums.push(Number(m[1]), Number(m[2]), Number(m[3]));
  if (nums.length % 9 !== 0 || nums.some((x) => !Number.isFinite(x))) throw new ImportError('Die ASCII-STL ist unvollständig.');
  return new Float32Array(nums);
}

export function parseObj(text: string): Float32Array {
  const v: number[][] = [];
  const out: number[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith('v ')) v.push(line.split(/\s+/).slice(1, 4).map(Number));
    else if (line.startsWith('f ')) {
      const idx = line.split(/\s+/).slice(1).map((t) => { const i = parseInt(t.split('/')[0], 10); return i < 0 ? v.length + i : i - 1; });
      for (let k = 1; k + 1 < idx.length; k++) for (const i of [idx[0], idx[k], idx[k + 1]]) { const p = v[i]; if (!p) throw new ImportError('OBJ verweist auf einen fehlenden Eckpunkt.'); out.push(p[0], p[1], p[2]); }
    }
  }
  if (!out.length) throw new ImportError('Die OBJ-Datei enthält keine Flächen.');
  return new Float32Array(out);
}

/** Ergebnis von occt-import-js (ReadStepFile) → Dreiecke */
export function occtToTriangles(res: { success: boolean; meshes: { attributes: { position: { array: ArrayLike<number> } }; index: { array: ArrayLike<number> } }[] }): Float32Array {
  if (!res?.success || !res.meshes?.length) throw new ImportError('Die STEP-Datei konnte nicht gelesen werden (keine Volumenkörper gefunden).');
  let n = 0;
  for (const m of res.meshes) n += m.index.array.length;
  const out = new Float32Array(n * 3);
  let o = 0;
  for (const m of res.meshes) {
    const p = m.attributes.position.array, idx = m.index.array;
    for (let i = 0; i < idx.length; i++) { const j = idx[i] * 3; out[o++] = p[j]; out[o++] = p[j + 1]; out[o++] = p[j + 2]; }
  }
  return out;
}

/** Mittig auf die Druckplatte stellen und Netzqualität prüfen. */
export function finishMesh(tris: Float32Array, name: string, format: ImportedMesh['format']): ImportedMesh {
  const count = tris.length / 9;
  if (!count) throw new ImportError('Die Datei enthält keine Dreiecke.');
  if (count > MAX_TRIANGLES) throw new ImportError(`Das Netz hat ${count.toLocaleString('de-DE')} Dreiecke; unterstützt werden bis ${MAX_TRIANGLES.toLocaleString('de-DE')}. Bitte vorher im CAD/Slicer vereinfachen.`);
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < tris.length; i++) { const k = i % 3; const x = tris[i]; if (!Number.isFinite(x)) throw new ImportError('Das Netz enthält ungültige Koordinaten.'); if (x < mn[k]) mn[k] = x; if (x > mx[k]) mx[k] = x; }
  const off = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, mn[2]];
  const out = new Float32Array(tris.length);
  for (let i = 0; i < tris.length; i++) out[i] = tris[i] - off[i % 3];
  const size = [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]] as [number, number, number];
  if (size.some((s) => !(s > 1e-6))) throw new ImportError('Das Netz ist flach (keine Ausdehnung in einer Richtung).');
  // Kanten über verschweißte Eckpunkte zählen
  const q = Math.max(...size) * 1e-6;
  const key = (i: number) => `${Math.round(out[i] / q)},${Math.round(out[i + 1] / q)},${Math.round(out[i + 2] / q)}`;
  const ids = new Map<string, number>();
  const vid = (i: number) => { const k = key(i); let v = ids.get(k); if (v === undefined) { v = ids.size; ids.set(k, v); } return v; };
  const edges = new Map<string, number>();
  for (let t = 0; t < count; t++) {
    const a = vid(t * 9), b = vid(t * 9 + 3), c = vid(t * 9 + 6);
    if (a === b || b === c || a === c) continue;
    for (const [u, w] of [[a, b], [b, c], [c, a]]) { const k = u < w ? `${u}_${w}` : `${w}_${u}`; edges.set(k, (edges.get(k) ?? 0) + 1); }
  }
  let open = 0, nonMan = 0;
  for (const c of edges.values()) { if (c === 1) open++; else if (c > 2) nonMan++; }
  return { name, format, triangles: out, info: { triangles: count, size, openEdges: open, nonManifoldEdges: nonMan, closed: open === 0 && nonMan === 0 } };
}

export function detectFormat(fileName: string): ImportedMesh['format'] | null {
  const e = fileName.toLowerCase().split('.').pop();
  return e === 'stl' ? 'stl' : e === 'obj' ? 'obj' : e === 'step' || e === 'stp' ? 'step' : null;
}

// ---------- Ablage in Projektdateien ----------
export interface StoredMesh { name: string; format: ImportedMesh['format']; encoding: 'f32-base64'; data: string; info: MeshInfo }

export function encodeMesh(m: ImportedMesh): StoredMesh {
  const bytes = new Uint8Array(m.triangles.buffer, m.triangles.byteOffset, m.triangles.byteLength);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { name: m.name, format: m.format, encoding: 'f32-base64', data: btoa(s), info: m.info };
}
export function decodeMesh(s: StoredMesh): ImportedMesh {
  if (s?.encoding !== 'f32-base64' || typeof s.data !== 'string') throw new ImportError('Eingebettetes Netz hat ein unbekanntes Format.');
  const bin = atob(s.data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  if (bytes.length % 36 !== 0) throw new ImportError('Eingebettetes Netz ist beschädigt.');
  return { name: s.name, format: s.format, triangles: new Float32Array(bytes.buffer), info: s.info };
}

/** Startmodell für ein importiertes Netz: fester Grundkörper mit Skalierung und Drehung als Parameter. */
export function importModel(m: ImportedMesh, ref = 'import1'): import('./model').ModelDoc {
  const f = (n: number) => Math.round(n * 10) / 10;
  const g = 'Importiertes Teil';
  return {
    format: 'druckteil-modell', version: 1,
    name: m.name,
    description: `Importiert aus ${m.format.toUpperCase()} (${f(m.info.size[0])} × ${f(m.info.size[1])} × ${f(m.info.size[2])} mm, ${m.info.triangles} Dreiecke). Fester Grundkörper, nur skalierbar und drehbar.`,
    parameters: [
      { id: 'skalierung', label: 'Skalierung', unit: '%', value: 100, min: 1, max: 1000, step: 1, source: 'angegeben', group: g },
      { id: 'drehungX', label: 'Drehung um X', unit: '°', value: 0, min: -180, max: 180, step: 90, source: 'angegeben', group: g },
      { id: 'drehungY', label: 'Drehung um Y', unit: '°', value: 0, min: -180, max: 180, step: 90, source: 'angegeben', group: g },
      { id: 'drehungZ', label: 'Drehung um Z', unit: '°', value: 0, min: -180, max: 180, step: 90, source: 'angegeben', group: g },
    ],
    derived: [],
    constraints: [],
    geometry: { type: 'mesh', ref, scale: 'skalierung / 100', rotate: ['drehungX', 'drehungY', 'drehungZ'], label: m.name },
  } as import('./model').ModelDoc;
}
