/**
 * 3MF-Import (nur Geometrie).
 * - ZIP gespeichert oder komprimiert (Deflate über DecompressionStream, im Browser und in Node verfügbar)
 * - Einheiten nach model@unit (Standard Millimeter)
 * - Bauteile aus <components>, auch in Unterdateien (Production-Erweiterung, wie bei Bambu Studio/OrcaSlicer)
 * - Transformationen von Build-Items und Komponenten
 * - Negativvolumen (Minuskörper) werden vom Objekt abgezogen (Bambu/Orca subtype="negative_part",
 *   PrusaSlicer volume_type="NegativeVolume")
 * - Ignoriert: Modifier- und Stützvolumen sowie Objekte mit type ≠ "model"
 * - Hinweis, wenn im Slicer der Vasenmodus aktiv ist (der Hohlraum steckt dann nicht in der Geometrie)
 */
import jscad from '@jscad/modeling';
import { meshToGeom, triangulate } from './geometry';

export class ThreeMfError extends Error {}

export interface ThreeMfObject { name: string; triangles: Float32Array; size: [number, number, number] }
/**
 * skipped: nicht übernommene Teile (Modifier, Stützvolumen …)
 * warnings: Hinweise zum Import (abgezogene Negativvolumen, Vasenmodus, fehlgeschlagene Subtraktion)
 */
export interface ThreeMfResult { objects: ThreeMfObject[]; skipped: string[]; warnings: string[] }

// ---------- ZIP ----------
export async function unzip(buf: ArrayBuffer): Promise<Map<string, Uint8Array>> {
  const dv = new DataView(buf);
  const u8 = new Uint8Array(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new ThreeMfError('Die Datei ist kein gültiges 3MF (kein ZIP-Archiv).');
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const out = new Map<string, Uint8Array>();
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new ThreeMfError('Das 3MF-Archiv ist beschädigt.');
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen)).replace(/^\/+/, '');
    p += 46 + nlen + xlen + clen;
    if (name.endsWith('/')) continue;
    const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    const raw = u8.subarray(start, start + csize);
    if (method === 0) out.set(name, raw);
    else if (method === 8) out.set(name, await inflateRaw(raw));
    else throw new ThreeMfError(`Komprimierungsverfahren ${method} in „${name}“ wird nicht unterstützt.`);
  }
  return out;
}
async function inflateRaw(d: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate-raw');
  const stream = new Blob([d as BlobPart]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// ---------- XML (bewusst schlank: nur die benötigten Elemente) ----------
const attrs = (s: string): Record<string, string> => {
  const a: Record<string, string> = {};
  const re = /([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) a[m[1]] = m[3] ?? m[4];
  return a;
};
const tag = (name: string) => `<(?:[\\w-]+:)?${name}\\b`;
const UNIT: Record<string, number> = { micron: 0.001, millimeter: 1, centimeter: 10, inch: 25.4, foot: 304.8, meter: 1000 };

type M = number[]; // 4×3-Matrix, Zeilenvektor-Konvention wie im 3MF-Standard
const IDENT: M = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
const parseM = (s?: string): M => {
  if (!s) return IDENT;
  const v = s.trim().split(/\s+/).map(Number);
  return v.length === 12 && v.every(Number.isFinite) ? v : IDENT;
};
// a anwenden, dann b
const mul = (a: M, b: M): M => {
  const r: M = new Array(12).fill(0);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    let s = i === 3 ? b[9 + j] : 0;
    for (let k = 0; k < 3; k++) s += a[i * 3 + k] * b[k * 3 + j];
    r[i * 3 + j] = s;
  }
  return r;
};

interface Obj { id: string; name?: string; type: string; verts?: Float64Array; tris?: Uint32Array; comps?: { objectid: string; path?: string; m: M }[] }
interface ModelFile { unit: number; objects: Map<string, Obj>; items: { objectid: string; m: M; printable: boolean }[] }

function parseModel(xml: string): ModelFile {
  const unitAttr = new RegExp(`${tag('model')}([^>]*)>`).exec(xml);
  const unit = UNIT[(unitAttr ? attrs(unitAttr[1]).unit : '') || 'millimeter'] ?? 1;
  const objects = new Map<string, Obj>();
  const objRe = new RegExp(`${tag('object')}([^>]*?)(\\/>|>([\\s\\S]*?)<\\/(?:[\\w-]+:)?object>)`, 'g');
  let m: RegExpExecArray | null;
  while ((m = objRe.exec(xml))) {
    const a = attrs(m[1]);
    const body = m[3] ?? '';
    const o: Obj = { id: a.id, name: a.name, type: (a.type || 'model').toLowerCase() };
    const vRe = new RegExp(`${tag('vertex')}([^>]*)\\/?>`, 'g');
    const verts: number[] = [];
    let v: RegExpExecArray | null;
    while ((v = vRe.exec(body))) { const va = attrs(v[1]); verts.push(+va.x, +va.y, +va.z); }
    if (verts.length) {
      o.verts = Float64Array.from(verts);
      const tRe = new RegExp(`${tag('triangle')}([^>]*)\\/?>`, 'g');
      const tris: number[] = [];
      let t: RegExpExecArray | null;
      while ((t = tRe.exec(body))) { const ta = attrs(t[1]); tris.push(+ta.v1, +ta.v2, +ta.v3); }
      o.tris = Uint32Array.from(tris);
    }
    const cRe = new RegExp(`${tag('component')}([^>]*)\\/?>`, 'g');
    let c: RegExpExecArray | null;
    while ((c = cRe.exec(body))) {
      const ca = attrs(c[1]);
      (o.comps ??= []).push({ objectid: ca.objectid, path: ca['p:path'] ?? Object.entries(ca).find(([k]) => k.endsWith(':path'))?.[1], m: parseM(ca.transform) });
    }
    objects.set(o.id, o);
  }
  const items: ModelFile['items'] = [];
  const build = new RegExp(`${tag('build')}[^>]*>([\\s\\S]*?)<\\/(?:[\\w-]+:)?build>`).exec(xml);
  if (build) {
    const iRe = new RegExp(`${tag('item')}([^>]*)\\/?>`, 'g');
    let i: RegExpExecArray | null;
    while ((i = iRe.exec(build[1]))) { const ia = attrs(i[1]); items.push({ objectid: ia.objectid, m: parseM(ia.transform), printable: ia.printable !== '0' }); }
  }
  return { unit, objects, items };
}

const SUBTYPE: Record<string, string> = { modifier_part: 'Modifier', support_blocker: 'Stützblocker', support_enforcer: 'Stützerzwinger' };
const PRUSA_TYPE: Record<string, string> = { ParameterModifier: 'Modifier', ModifierVolume: 'Modifier', SupportBlocker: 'Stützblocker', SupportEnforcer: 'Stützerzwinger' };
type Range = [number, number];

/**
 * Bambu/Orca: Teile mit subtype ≠ normal_part (Negativteile werden abgezogen, der Rest übersprungen);
 * PrusaSlicer: Dreiecksbereiche von Negativ-, Modifier- und Stützvolumen. Dazu der Vasenmodus.
 */
function slicerConfig(files: Map<string, Uint8Array>) {
  const dec = new TextDecoder();
  const bambuSkip = new Set<string>(); // "objektId:teilId"
  const bambuNeg = new Set<string>();
  const names = new Map<string, string>();
  const prusaSkip = new Map<string, Range[]>(); // Objekt-ID → Dreiecksbereiche
  const prusaNeg = new Map<string, Range[]>();
  const negNames = new Map<string, string[]>(); // Objekt-ID → Namen der Negativvolumen
  const skippedNames: string[] = [];
  let vaseGlobal = false;
  const vaseObjects = new Map<string, boolean>(); // Objekt-ID → Einstellung pro Objekt
  const push = <T,>(m: Map<string, T[]>, k: string, v: T) => { (m.get(k) ?? m.set(k, []).get(k)!).push(v); };
  const bambu = files.get('Metadata/model_settings.config');
  if (bambu) {
    const x = dec.decode(bambu);
    const oRe = /<object\b([^>]*)>([\s\S]*?)<\/object>/g;
    let o: RegExpExecArray | null;
    while ((o = oRe.exec(x))) {
      const oid = attrs(o[1]).id;
      const own = o[2].replace(/<part\b[\s\S]*?<\/part>/g, '');
      const nm = /<metadata\b[^>]*key="name"[^>]*value="([^"]*)"/.exec(own);
      if (nm) names.set(oid, nm[1]);
      const sp = /<metadata\b[^>]*key="spiral_mode"[^>]*value="([^"]*)"/.exec(own);
      if (sp) vaseObjects.set(oid, sp[1] === '1' || sp[1] === 'true');
      const pRe = /<part\b([^>]*)>([\s\S]*?)<\/part>/g;
      let p: RegExpExecArray | null;
      while ((p = pRe.exec(o[2]))) {
        const pa = attrs(p[1]);
        if (!pa.subtype || pa.subtype === 'normal_part') continue;
        const pn = /key="name"[^>]*value="([^"]*)"/.exec(p[2]);
        const label = pn ? pn[1] : `Teil ${pa.id}`;
        if (pa.subtype === 'negative_part') { bambuNeg.add(`${oid}:${pa.id}`); push(negNames, oid, label); }
        else { bambuSkip.add(`${oid}:${pa.id}`); skippedNames.push(`${label} (${SUBTYPE[pa.subtype] ?? pa.subtype})`); }
      }
    }
  }
  const proj = files.get('Metadata/project_settings.config');
  if (proj) {
    const sp = /"spiral_mode"\s*:\s*"?([^",}\s]*)/.exec(dec.decode(proj));
    if (sp) vaseGlobal = sp[1] === '1' || sp[1] === 'true';
  }
  const prusaGlobal = files.get('Metadata/Slic3r_PE.config');
  if (prusaGlobal) {
    const sp = /^;\s*spiral_vase\s*=\s*(\S+)/m.exec(dec.decode(prusaGlobal));
    if (sp) vaseGlobal = sp[1] === '1';
  }
  const prusa = files.get('Metadata/Slic3r_PE_model.config');
  if (prusa) {
    const x = dec.decode(prusa);
    const oRe = /<object\b([^>]*)>([\s\S]*?)<\/object>/g;
    let o: RegExpExecArray | null;
    while ((o = oRe.exec(x))) {
      const oid = attrs(o[1]).id;
      const sp = /<metadata\b[^>]*key="spiral_vase"[^>]*value="([^"]*)"/.exec(o[2].replace(/<volume\b[\s\S]*?<\/volume>/g, ''));
      if (sp) vaseObjects.set(oid, sp[1] === '1');
      const vRe = /<volume\b([^>]*)>([\s\S]*?)<\/volume>/g;
      let v: RegExpExecArray | null;
      while ((v = vRe.exec(o[2]))) {
        const va = attrs(v[1]);
        const range: Range = [+va.firstid, +va.lastid];
        const vn = /key="name"[^>]*value="([^"]*)"/.exec(v[2]);
        const label = vn ? vn[1] : 'Volumen';
        const type = /key="volume_type"[^>]*value="([^"]*)"/.exec(v[2])?.[1];
        if (type === 'NegativeVolume') { push(prusaNeg, oid, range); push(negNames, oid, label); }
        else if ((type && type !== 'ModelPart') || /key="modifier"[^>]*value="1"/.test(v[2])) {
          push(prusaSkip, oid, range);
          skippedNames.push(`${label} (${(type && PRUSA_TYPE[type]) ?? 'Modifier'})`);
        }
      }
    }
  }
  return { bambuSkip, bambuNeg, names, prusaSkip, prusaNeg, negNames, skippedNames, vaseGlobal, vaseObjects };
}

/** Körper minus Negativvolumen (JSCAD-Boolesche Operation); null, wenn nichts übrig bleibt. */
export function subtractMeshes(pos: Float32Array, neg: Float32Array): Float32Array | null {
  const g = jscad.booleans.subtract(meshToGeom(pos), meshToGeom(neg));
  const t = triangulate(g);
  return t.length ? t : null;
}

export async function parse3mf(buf: ArrayBuffer): Promise<ThreeMfResult> {
  const files = await unzip(buf);
  const dec = new TextDecoder();
  const rels = files.get('_rels/.rels');
  let rootPath = '3D/3dmodel.model';
  if (rels) {
    const r = /<Relationship\b[^>]*Target="([^"]+)"[^>]*Type="[^"]*3dmodel"/i.exec(dec.decode(rels)) ?? /<Relationship\b[^>]*Type="[^"]*3dmodel"[^>]*Target="([^"]+)"/i.exec(dec.decode(rels));
    if (r) rootPath = r[1].replace(/^\/+/, '');
  }
  if (!files.has(rootPath)) rootPath = [...files.keys()].find((k) => /\.model$/i.test(k)) ?? '';
  if (!rootPath) throw new ThreeMfError('Im 3MF wurde kein 3D-Modell gefunden.');
  const cache = new Map<string, ModelFile>();
  const load = (path: string): ModelFile => {
    let mf = cache.get(path);
    if (!mf) { const d = files.get(path); if (!d) throw new ThreeMfError(`Im 3MF fehlt die Datei „${path}“.`); mf = parseModel(dec.decode(d)); cache.set(path, mf); }
    return mf;
  };
  const root = load(rootPath);
  const cfg = slicerConfig(files);
  const scale = root.unit;
  const skipped = [...cfg.skippedNames];
  const warnings: string[] = [];

  /** Schreibt die Dreiecke eines Objekts nach out, Negativvolumen nach neg (Teile darunter erben die Rolle). */
  const emit = (path: string, id: string, m: M, out: number[], neg: number[], depth: number, buildObj: string | null) => {
    if (depth > 12) throw new ThreeMfError('Die Bauteil-Verschachtelung im 3MF ist zu tief.');
    const o = load(path).objects.get(id);
    if (!o) throw new ThreeMfError(`Objekt ${id} fehlt in „${path}“.`);
    if (o.type !== 'model') { skipped.push(`${o.name ?? `Objekt ${id}`} (${o.type})`); return; }
    if (o.verts && o.tris) {
      const ranges = depth === 0 ? cfg.prusaSkip.get(id) ?? [] : [];
      const negRanges = depth === 0 ? cfg.prusaNeg.get(id) ?? [] : [];
      const V = o.verts;
      for (let t = 0; t < o.tris.length / 3; t++) {
        if (ranges.some(([a, b]) => t >= a && t <= b)) continue;
        const dst = negRanges.some(([a, b]) => t >= a && t <= b) ? neg : out;
        for (let k = 0; k < 3; k++) {
          const i = o.tris[t * 3 + k] * 3;
          const x = V[i], y = V[i + 1], z = V[i + 2];
          if (x === undefined) throw new ThreeMfError('Ein Dreieck im 3MF verweist auf einen fehlenden Eckpunkt.');
          dst.push((x * m[0] + y * m[3] + z * m[6] + m[9]) * scale, (x * m[1] + y * m[4] + z * m[7] + m[10]) * scale, (x * m[2] + y * m[5] + z * m[8] + m[11]) * scale);
        }
      }
    }
    for (const c of o.comps ?? []) {
      const key = `${buildObj}:${c.objectid}`;
      if (depth === 0 && buildObj && cfg.bambuSkip.has(key)) continue;
      const isNeg = depth === 0 && !!buildObj && cfg.bambuNeg.has(key);
      emit(c.path ? c.path.replace(/^\/+/, '') : path, c.objectid, mul(c.m, m), isNeg ? neg : out, neg, depth + 1, null);
    }
  };

  const items = root.items.length ? root.items : [...root.objects.values()].filter((o) => o.type === 'model' && ![...root.objects.values()].some((p) => p.comps?.some((c) => !c.path && c.objectid === o.id))).map((o) => ({ objectid: o.id, m: IDENT, printable: true }));
  const objects: ThreeMfObject[] = [];
  const seen = new Map<string, number>();
  const vaseNames: string[] = [];
  for (const it of items) {
    if (!it.printable) continue;
    const out: number[] = [], neg: number[] = [];
    emit(rootPath, it.objectid, it.m, out, neg, 0, it.objectid);
    if (!out.length) continue;
    const base = cfg.names.get(it.objectid) ?? root.objects.get(it.objectid)?.name ?? `Objekt ${it.objectid}`;
    const n = (seen.get(base) ?? 0) + 1; seen.set(base, n);
    const name = n > 1 ? `${base} (${n})` : base;
    let tris: Float32Array = Float32Array.from(out);
    if (neg.length) {
      const list = (cfg.negNames.get(it.objectid) ?? []).map((x) => `„${x}“`).join(', ') || 'Negativvolumen';
      try {
        const r = subtractMeshes(tris, Float32Array.from(neg));
        if (!r) { warnings.push(`„${name}“: Die Negativvolumen schneiden das ganze Objekt weg, es wurde übersprungen.`); continue; }
        tris = r;
        warnings.push(`„${name}“: Negativvolumen abgezogen (${list}).`);
      } catch (e) {
        warnings.push(`„${name}“: Negativvolumen ${list} konnten nicht abgezogen werden (${(e as Error).message}); übernommen wurde nur der Körper.`);
      }
    }
    if (cfg.vaseObjects.get(it.objectid) ?? cfg.vaseGlobal) vaseNames.push(name);
    objects.push({ name, triangles: tris, size: bboxSize(tris) });
  }
  if (!objects.length) throw new ThreeMfError('Das 3MF enthält keine druckbaren Objekte.');
  if (vaseNames.length) {
    const who = vaseNames.length === objects.length ? 'Das Projekt' : `${vaseNames.map((x) => `„${x}“`).join(', ')}`;
    warnings.push(`${who} ist im Slicer auf Vasenmodus gestellt: gedruckt wird nur eine dünne Außenwand ohne Füllung und Deckel. Dieser Hohlraum ist eine Slicer-Einstellung und steckt nicht in der Form, darum wird das Objekt hier massiv angezeigt. Für den hohlen Druck im Slicer den Vasenmodus wieder einschalten.`);
  }
  return { objects, skipped, warnings };
}

const bboxSize = (t: Float32Array): [number, number, number] => {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < t.length; i++) { const k = i % 3; if (t[i] < mn[k]) mn[k] = t[i]; if (t[i] > mx[k]) mx[k] = t[i]; }
  return [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]];
};

export function mergeObjects(objs: ThreeMfObject[]): Float32Array {
  const out = new Float32Array(objs.reduce((s, o) => s + o.triangles.length, 0));
  let o = 0; for (const x of objs) { out.set(x.triangles, o); o += x.triangles.length; }
  return out;
}
