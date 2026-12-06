/**
 * Kompaktes Projektformat „.morph“ (UX-048): ZIP-Container wie 3MF.
 *   project.json      – Projekt (Modell, Werte, Verlauf); Netze nur als Verweis
 *   meshes/<ref>.bin  – Netze binär und indiziert (doppelte Eckpunkte zusammengefasst), komprimiert
 *   thumb.png         – Vorschaubild (optional, unkomprimiert)
 * Ältere JSON-Projekte (eingebettete Netze als Base64) werden weiterhin gelesen.
 */
import type { ImportedMesh } from './importers';
import { decodeMesh, ImportError } from './importers';
import { parseProject, type OpenedProject, type ProjectFile } from './project';
import { crc32 } from './threemf';
import { unzip } from './threemfImport';

export const MORPH_EXT = 'morph';

// ---------- ZIP mit Deflate ----------
async function deflateRaw(d: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([d as BlobPart]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
export async function zipFiles(files: { name: string; data: Uint8Array; compress?: boolean }[]): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = []; const central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name); const crc = crc32(f.data);
    const body = f.compress ? await deflateRaw(f.data) : f.data;
    const method = f.compress ? 8 : 0;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, method, true);
    h.setUint32(14, crc, true); h.setUint32(18, body.length, true); h.setUint32(22, f.data.length, true); h.setUint16(26, name.length, true);
    parts.push(new Uint8Array(h.buffer), name, body);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, method, true);
    c.setUint32(16, crc, true); c.setUint32(20, body.length, true); c.setUint32(24, f.data.length, true); c.setUint16(28, name.length, true);
    c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), name);
    offset += 30 + name.length + body.length;
  }
  const cdSize = central.reduce((s, p) => s + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
  let o = 0; for (const p of all) { out.set(p, o); o += p.length; }
  return out;
}

// ---------- Netze indiziert ----------
const MAGIC = 0x3148534d; // "MSH1"
/** Dreiecke → [Kopf | Eckpunkte f32 | Indizes u32]; gleiche Eckpunkte (bitgenau) nur einmal */
// Autosave packt bei jeder Änderung alle Netze neu; das Schweißen kostet bei großen Netzen ~0,6 s.
// Die Dreiecksfelder ändern sich nach dem Import nicht, also reicht ein Zwischenspeicher je Feld.
const packCache = new WeakMap<Float32Array, Uint8Array>();
export function packMesh(tris: Float32Array): Uint8Array {
  const hit = packCache.get(tris);
  if (hit) return hit;
  const r = packMeshRaw(tris);
  packCache.set(tris, r);
  return r;
}
function packMeshRaw(tris: Float32Array): Uint8Array {
  const bits = new Uint32Array(tris.buffer, tris.byteOffset, tris.length);
  const map = new Map<string, number>();
  const verts: number[] = [];
  const idx = new Uint32Array(tris.length / 3);
  for (let i = 0; i < idx.length; i++) {
    const k = `${bits[i * 3]},${bits[i * 3 + 1]},${bits[i * 3 + 2]}`;
    let n = map.get(k);
    if (n === undefined) { n = verts.length / 3; map.set(k, n); verts.push(tris[i * 3], tris[i * 3 + 1], tris[i * 3 + 2]); }
    idx[i] = n;
  }
  const v = new Float32Array(verts);
  const out = new Uint8Array(12 + v.byteLength + idx.byteLength);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, MAGIC, true); dv.setUint32(4, v.length / 3, true); dv.setUint32(8, idx.length / 3, true);
  out.set(new Uint8Array(v.buffer), 12);
  out.set(new Uint8Array(idx.buffer), 12 + v.byteLength);
  return out;
}
export function unpackMesh(b: Uint8Array): Float32Array {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.byteLength < 12 || dv.getUint32(0, true) !== MAGIC) throw new ImportError('Eingebettetes Netz ist beschädigt.');
  const nv = dv.getUint32(4, true), nt = dv.getUint32(8, true);
  if (b.byteLength !== 12 + nv * 12 + nt * 12) throw new ImportError('Eingebettetes Netz ist beschädigt.');
  const copy = b.slice(12); // ausgerichtete Kopie
  const v = new Float32Array(copy.buffer, 0, nv * 3);
  const idx = new Uint32Array(copy.buffer, nv * 12, nt * 3);
  const tris = new Float32Array(nt * 9);
  for (let i = 0; i < idx.length; i++) { const n = idx[i]; if (n >= nv) throw new ImportError('Eingebettetes Netz ist beschädigt.'); tris[i * 3] = v[n * 3]; tris[i * 3 + 1] = v[n * 3 + 1]; tris[i * 3 + 2] = v[n * 3 + 2]; }
  return tris;
}

// ---------- Projekt ----------
interface MeshRef { name: string; format: ImportedMesh['format']; encoding: 'indexed-bin'; file: string; info: ImportedMesh['info'] }

/** Projekt als .morph-Container. `project.assets` wird durch Verweise ersetzt, die Netze kommen aus `meshes`. */
export async function packMorph(project: ProjectFile, meshes: Record<string, ImportedMesh>, thumb?: Uint8Array): Promise<Uint8Array> {
  const refs: Record<string, MeshRef> = {};
  const files: { name: string; data: Uint8Array; compress?: boolean }[] = [];
  for (const [k, m] of Object.entries(meshes)) {
    const file = `meshes/${k.replace(/[^\w-]/g, '_')}.bin`;
    refs[k] = { name: m.name, format: m.format, encoding: 'indexed-bin', file, info: m.info };
    files.push({ name: file, data: packMesh(m.triangles), compress: true });
  }
  const { assets: _drop, ...rest } = project; void _drop;
  const json = { ...rest, ...(Object.keys(refs).length ? { assets: refs } : {}) };
  return zipFiles([
    { name: 'project.json', data: new TextEncoder().encode(JSON.stringify(json)), compress: true },
    ...files,
    ...(thumb ? [{ name: 'thumb.png', data: thumb }] : []),
  ]);
}

export const isZip = (b: Uint8Array) => b.length > 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 3 && b[3] === 4;

export type ReadResult = { ok: true; project: OpenedProject; meshes: Record<string, ImportedMesh>; thumb?: Uint8Array } | { ok: false; errors: string[] };

/** Liest .morph (ZIP) oder ein älteres JSON-Projekt. */
export async function readProjectBytes(bytes: Uint8Array): Promise<ReadResult> {
  if (!isZip(bytes)) {
    const p = parseProject(new TextDecoder().decode(bytes));
    if (!p.ok) return p;
    try { return { ok: true, project: p.project, meshes: Object.fromEntries(Object.entries(p.project.assets).map(([k, x]) => [k, decodeMesh(x)])) }; }
    catch (e) { return { ok: false, errors: [`Eingebettetes Netz ist beschädigt: ${(e as Error).message}`] }; }
  }
  let files: Map<string, Uint8Array>;
  try { files = await unzip(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer); }
  catch { return { ok: false, errors: ['Die Datei ist beschädigt (kein gültiges Archiv).'] }; }
  const pj = files.get('project.json');
  if (!pj) return { ok: false, errors: ['Das ist keine MorphSmith-Projektdatei (project.json fehlt).'] };
  const raw = JSON.parse(new TextDecoder().decode(pj)) as Omit<ProjectFile, 'assets'> & { assets?: Record<string, MeshRef> };
  const meshes: Record<string, ImportedMesh> = {};
  try {
    for (const [k, r] of Object.entries(raw.assets ?? {})) {
      const b = files.get(r.file); if (!b) throw new ImportError(`Netz „${r.name}“ fehlt in der Datei.`);
      meshes[k] = { name: r.name, format: r.format, triangles: unpackMesh(b), info: r.info };
    }
  } catch (e) { return { ok: false, errors: [(e as Error).message] }; }
  // Für die Prüfung genügen Platzhalter: parseProject braucht nur die Netzkennungen
  const placeholder = Object.fromEntries(Object.keys(meshes).map((k) => [k, { name: meshes[k].name, format: meshes[k].format, encoding: 'f32-base64' as const, data: '', info: meshes[k].info }]));
  const p = parseProject(JSON.stringify({ ...raw, assets: placeholder }));
  if (!p.ok) return p;
  return { ok: true, project: p.project, meshes, thumb: files.get('thumb.png') };
}
