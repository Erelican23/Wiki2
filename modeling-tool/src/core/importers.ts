/**
 * Import fremder Netze (STL binär/ASCII, OBJ, 3MF, STEP über OpenCascade) als feste Grundkörper.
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
export interface ImportedMesh { name: string; format: 'stl' | 'obj' | 'step' | '3mf'; triangles: Float32Array; info: MeshInfo }

/** Harte Grenze (Speicher); darüber im CAD oder Slicer vereinfachen */
export const MAX_TRIANGLES = 3_000_000;
/** Ab hier fragt der Import, ob vereinfacht werden soll (Bohrungen und Anbauten wären sonst zu langsam) */
export const SIMPLIFY_AT = 300_000;
/** Zielanzahl beim Vereinfachen */
export const SIMPLIFY_TO = 200_000;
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
  if (count > MAX_TRIANGLES) throw new ImportError(`Das Netz hat ${count.toLocaleString('de-DE')} Dreiecke; unterstützt werden bis ${MAX_TRIANGLES.toLocaleString('de-DE')}. Bitte vorher im CAD-Programm oder Slicer vereinfachen.`);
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
  const edges = new Map<string, { n: number; u: number; w: number; i: number }>();
  const pos: number[] = [];
  for (let t = 0; t < count; t++) {
    const ia = t * 9, ib = t * 9 + 3, ic = t * 9 + 6;
    const a = vid(ia), b = vid(ib), c = vid(ic);
    for (const [v, i] of [[a, ia], [b, ib], [c, ic]]) if (pos[v * 3] === undefined) { pos[v * 3] = out[i]; pos[v * 3 + 1] = out[i + 1]; pos[v * 3 + 2] = out[i + 2]; }
    if (a === b || b === c || a === c) continue;
    for (const [u, w] of [[a, b], [b, c], [c, a]]) {
      const k = u < w ? `${u}_${w}` : `${w}_${u}`;
      const e = edges.get(k);
      if (e) e.n++; else edges.set(k, { n: 1, u, w, i: 0 });
    }
  }
  let nonMan = 0;
  const openEdges: { u: number; w: number }[] = [];
  for (const e of edges.values()) { if (e.n === 1) openEdges.push(e); else if (e.n > 2) nonMan++; }
  const open = realOpenEdges(openEdges, pos, Math.max(...size));
  return { name, format, triangles: out, info: { triangles: count, size, openEdges: open, nonManifoldEdges: nonMan, closed: open === 0 && nonMan === 0 } };
}

/**
 * Offene Kanten, die wirklich Löcher sind. Boolesche Operationen (auch die eigenen) erzeugen T-Stöße:
 * eine lange Kante auf der einen Seite, mehrere kurze, kollineare auf der anderen. Das Netz ist trotzdem dicht.
 * Pro Gerade wird die gerichtete Überdeckung aufsummiert; nur Abschnitte mit Rest ≠ 0 zählen als offen.
 */
function realOpenEdges(edges: { u: number; w: number }[], pos: number[], scale: number): number {
  if (!edges.length) return 0;
  const eps = scale * 1e-5;
  const lines = new Map<string, { a: number; b: number; s: number }[]>();
  for (const { u, w } of edges) {
    const p = [pos[u * 3], pos[u * 3 + 1], pos[u * 3 + 2]], q = [pos[w * 3], pos[w * 3 + 1], pos[w * 3 + 2]];
    let d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const len = Math.hypot(d[0], d[1], d[2]);
    if (len < eps) continue;
    d = d.map((x) => x / len);
    const k = Math.abs(d[0]) > 1e-9 ? 0 : Math.abs(d[1]) > 1e-9 ? 1 : 2;
    const sign = d[k] > 0 ? 1 : -1;
    d = d.map((x) => x * sign);
    const tp = p[0] * d[0] + p[1] * d[1] + p[2] * d[2], tq = q[0] * d[0] + q[1] * d[1] + q[2] * d[2];
    const foot = [p[0] - tp * d[0], p[1] - tp * d[1], p[2] - tp * d[2]];
    const r = (x: number, st: number) => Math.round(x / st);
    const key = `${d.map((x) => r(x, 1e-4)).join(',')}|${foot.map((x) => r(x, eps * 10)).join(',')}`;
    (lines.get(key) ?? lines.set(key, []).get(key)!).push({ a: Math.min(tp, tq), b: Math.max(tp, tq), s: tq > tp ? 1 : -1 });
  }
  let open = 0;
  for (const segs of lines.values()) {
    const ev: [number, number][] = [];
    for (const g of segs) ev.push([g.a, g.s], [g.b, -g.s]);
    ev.sort((x, y) => x[0] - y[0]);
    let net = 0, last = ev[0][0], bad = false;
    for (const [t, ds] of ev) { if (net !== 0 && t - last > eps) bad = true; net += ds; last = t; }
    if (bad) open += segs.length;
  }
  return open;
}

export function detectFormat(fileName: string): ImportedMesh['format'] | null {
  const e = fileName.toLowerCase().split('.').pop();
  return e === 'stl' ? 'stl' : e === 'obj' ? 'obj' : e === 'step' || e === 'stp' ? 'step' : e === '3mf' ? '3mf' : null;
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
    description: `Importiert aus ${m.format.toUpperCase()} (${f(m.info.size[0])} × ${f(m.info.size[1])} × ${f(m.info.size[2])} mm, ${m.info.triangles} Dreiecke). Fester Grundkörper, auf Maße skalierbar und drehbar.`,
    parameters: [
      ...(['X', 'Y', 'Z'] as const).map((a, i) => ({
        id: `groesse${a}`, label: ['Breite (X)', 'Tiefe (Y)', 'Höhe (Z)'][i], unit: 'mm', value: Math.round(m.info.size[i] * 100) / 100, min: 0.1, max: Math.max(2000, m.info.size[i] * 10), step: 1,
        source: 'angegeben', group: g, hint: `Original ${f(m.info.size[i])} mm. Maß vor der Drehung.`,
      })),
      { id: 'drehungX', label: 'Drehung um X', unit: '°', value: 0, min: -180, max: 180, step: 90, source: 'angegeben', group: g },
      { id: 'drehungY', label: 'Drehung um Y', unit: '°', value: 0, min: -180, max: 180, step: 90, source: 'angegeben', group: g },
      { id: 'drehungZ', label: 'Drehung um Z', unit: '°', value: 0, min: -180, max: 180, step: 90, source: 'angegeben', group: g },
    ],
    derived: (['X', 'Y', 'Z'] as const).map((a, i) => ({ id: `massstab${a}`, label: `Maßstab ${a}`, unit: '%', expr: `groesse${a} / ${Math.round(m.info.size[i] * 100) / 100} * 100` })),
    constraints: [],
    geometry: { type: 'mesh', ref, size: ['groesseX', 'groesseY', 'groesseZ'], rotate: ['drehungX', 'drehungY', 'drehungZ'], label: m.name },
  } as import('./model').ModelDoc;
}

/** Parameter-Kennungen der Zielmaße eines importierten Netzes (für proportionales Skalieren), sonst null. */
export function meshSizeParams(doc: import('./model').ModelDoc): string[] | null {
  const find = (n: import('./model').GeoNode): string[] | null => {
    if (n.type === 'mesh' && Array.isArray(n.size) && n.size.every((x) => typeof x === 'string' && doc.parameters.some((p) => p.id === x))) return n.size as string[];
    if ('children' in n) for (const c of n.children) { const r = find(c); if (r) return r; }
    return null;
  };
  return find(doc.geometry);
}

/**
 * Ältere Importe (vor 0.6.1) skalierten mit einem Prozentwert „skalierung“. Wandelt sie in Zielmaße X/Y/Z in mm um,
 * damit sich auch alte Projekte auf Maß bringen lassen. Liefert null, wenn nichts umzuwandeln ist.
 */
export function upgradeImportScale(doc: import('./model').ModelDoc, values: Record<string, number>, sizes: Record<string, [number, number, number]>):
  { doc: import('./model').ModelDoc; values: Record<string, number> } | null {
  type N = import('./model').GeoNode;
  const sp = doc.parameters.find((p) => p.id === 'skalierung' && p.unit === '%');
  if (!sp || doc.parameters.some((p) => p.id === 'groesseX')) return null;
  let ref: string | null = null;
  const conv = (n: N): N => {
    if (n.type === 'mesh' && n.scale === 'skalierung / 100' && sizes[n.ref] && !ref) {
      ref = n.ref;
      const { scale: _s, ...rest } = n; void _s;
      return { ...rest, size: ['groesseX', 'groesseY', 'groesseZ'] };
    }
    return 'children' in n ? ({ ...n, children: n.children.map(conv) } as N) : n;
  };
  const geometry = conv(doc.geometry);
  if (!ref) return null;
  const native = sizes[ref].map((x) => Math.round(x * 100) / 100);
  const k = (values.skalierung ?? sp.value) / 100;
  const sizeParams = (['X', 'Y', 'Z'] as const).map((a, i) => ({
    id: `groesse${a}`, label: ['Breite (X)', 'Tiefe (Y)', 'Höhe (Z)'][i], unit: 'mm', value: native[i], min: 0.1, max: Math.max(2000, native[i] * 10), step: 1,
    source: 'angegeben' as const, group: sp.group, hint: `Original ${native[i]} mm. Maß vor der Drehung.`,
  }));
  const i = doc.parameters.indexOf(sp);
  const parameters = [...doc.parameters.slice(0, i), ...sizeParams, ...doc.parameters.slice(i + 1)];
  const derived = [...(doc.derived ?? []), ...(['X', 'Y', 'Z'] as const).map((a, j) => ({ id: `massstab${a}`, label: `Maßstab ${a}`, unit: '%', expr: `groesse${a} / ${native[j]} * 100` }))];
  // Ältere Elemente auf dem Netz (Bohrungsgrenzen, Bedingungen) rechnen noch mit „skalierung“.
  // Ersatz: kleinster Maßstab der drei Achsen, also die vorsichtigste Grenze, wenn die Achsen getrennt skaliert werden.
  const pct = `(min(groesseX / ${native[0]}, groesseY / ${native[1]}, groesseZ / ${native[2]}) * 100)`;
  const TEXT = new Set(['id', 'label', 'hint', 'message', 'description', 'name', 'title', 'unit', 'type', 'ref', 'source', 'group', 'standard', 'kind']);
  const fix = <T,>(v: T, key = ''): T => {
    if (typeof v === 'string') return (TEXT.has(key) ? v : v.replace(/\bskalierung\b/g, pct)) as T;
    if (Array.isArray(v)) return v.map((x) => fix(x, key)) as T;
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([kk, x]) => [kk, fix(x, kk)])) as T;
    return v;
  };
  const { skalierung: _k, ...rest } = values; void _k;
  const out = fix({ ...doc, parameters, derived, geometry });
  return { doc: out, values: { ...rest, groesseX: native[0] * k, groesseY: native[1] * k, groesseZ: native[2] * k } };
}
