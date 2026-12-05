/**
 * 3MF-Import (nur Geometrie).
 * - ZIP gespeichert oder komprimiert (Deflate über DecompressionStream, im Browser und in Node verfügbar)
 * - Einheiten nach model@unit (Standard Millimeter)
 * - Bauteile aus <components>, auch in Unterdateien (Production-Erweiterung, wie bei Bambu Studio/OrcaSlicer)
 * - Transformationen von Build-Items und Komponenten
 * - Ignoriert: Modifier-, Negativ- und Stützvolumen (Bambu/Orca model_settings.config, PrusaSlicer Slic3r_PE_model.config)
 *   sowie Objekte mit type ≠ "model"
 */

export class ThreeMfError extends Error {}

export interface ThreeMfObject { name: string; triangles: Float32Array; size: [number, number, number] }
export interface ThreeMfResult { objects: ThreeMfObject[]; skipped: string[] }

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

/** Bambu/Orca: Teile mit subtype ≠ normal_part; PrusaSlicer: Dreiecksbereiche von Modifier-Volumen. */
function slicerConfig(files: Map<string, Uint8Array>) {
  const dec = new TextDecoder();
  const bambuSkip = new Set<string>(); // "objektId:teilId"
  const names = new Map<string, string>();
  const prusaSkip = new Map<string, [number, number][]>(); // Objekt-ID → Dreiecksbereiche
  const skippedNames: string[] = [];
  const bambu = files.get('Metadata/model_settings.config');
  if (bambu) {
    const x = dec.decode(bambu);
    const oRe = /<object\b([^>]*)>([\s\S]*?)<\/object>/g;
    let o: RegExpExecArray | null;
    while ((o = oRe.exec(x))) {
      const oid = attrs(o[1]).id;
      const nm = /<metadata\b[^>]*key="name"[^>]*value="([^"]*)"/.exec(o[2].replace(/<part\b[\s\S]*?<\/part>/g, ''));
      if (nm) names.set(oid, nm[1]);
      const pRe = /<part\b([^>]*)>([\s\S]*?)<\/part>/g;
      let p: RegExpExecArray | null;
      while ((p = pRe.exec(o[2]))) {
        const pa = attrs(p[1]);
        if (pa.subtype && pa.subtype !== 'normal_part') {
          bambuSkip.add(`${oid}:${pa.id}`);
          const pn = /key="name"[^>]*value="([^"]*)"/.exec(p[2]);
          skippedNames.push(`${pn ? pn[1] : `Teil ${pa.id}`} (${pa.subtype.replace('_part', '').replace('modifier', 'Modifier').replace('negative', 'Negativvolumen').replace('support_blocker', 'Stützblocker').replace('support_enforcer', 'Stützerzwinger')})`);
        }
      }
    }
  }
  const prusa = files.get('Metadata/Slic3r_PE_model.config');
  if (prusa) {
    const x = dec.decode(prusa);
    const oRe = /<object\b([^>]*)>([\s\S]*?)<\/object>/g;
    let o: RegExpExecArray | null;
    while ((o = oRe.exec(x))) {
      const oid = attrs(o[1]).id;
      const vRe = /<volume\b([^>]*)>([\s\S]*?)<\/volume>/g;
      let v: RegExpExecArray | null;
      while ((v = vRe.exec(o[2]))) {
        const va = attrs(v[1]);
        const mod = /key="modifier"[^>]*value="1"/.test(v[2]) || /key="volume_type"[^>]*value="(ModifierVolume|NegativeVolume|SupportBlocker|SupportEnforcer)"/.test(v[2]);
        if (mod) {
          (prusaSkip.get(oid) ?? prusaSkip.set(oid, []).get(oid)!).push([+va.firstid, +va.lastid]);
          const vn = /key="name"[^>]*value="([^"]*)"/.exec(v[2]);
          skippedNames.push(`${vn ? vn[1] : 'Volumen'} (Modifier)`);
        }
      }
    }
  }
  return { bambuSkip, names, prusaSkip, skippedNames };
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

  const emit = (path: string, id: string, m: M, out: number[], depth: number, buildObj: string | null) => {
    if (depth > 12) throw new ThreeMfError('Die Bauteil-Verschachtelung im 3MF ist zu tief.');
    const o = load(path).objects.get(id);
    if (!o) throw new ThreeMfError(`Objekt ${id} fehlt in „${path}“.`);
    if (o.type !== 'model') { skipped.push(`${o.name ?? `Objekt ${id}`} (${o.type})`); return; }
    if (o.verts && o.tris) {
      const ranges = depth === 0 ? cfg.prusaSkip.get(id) ?? [] : [];
      const V = o.verts;
      for (let t = 0; t < o.tris.length / 3; t++) {
        if (ranges.some(([a, b]) => t >= a && t <= b)) continue;
        for (let k = 0; k < 3; k++) {
          const i = o.tris[t * 3 + k] * 3;
          const x = V[i], y = V[i + 1], z = V[i + 2];
          if (x === undefined) throw new ThreeMfError('Ein Dreieck im 3MF verweist auf einen fehlenden Eckpunkt.');
          out.push((x * m[0] + y * m[3] + z * m[6] + m[9]) * scale, (x * m[1] + y * m[4] + z * m[7] + m[10]) * scale, (x * m[2] + y * m[5] + z * m[8] + m[11]) * scale);
        }
      }
    }
    for (const c of o.comps ?? []) {
      if (depth === 0 && buildObj && cfg.bambuSkip.has(`${buildObj}:${c.objectid}`)) continue;
      emit(c.path ? c.path.replace(/^\/+/, '') : path, c.objectid, mul(c.m, m), out, depth + 1, null);
    }
  };

  const items = root.items.length ? root.items : [...root.objects.values()].filter((o) => o.type === 'model' && ![...root.objects.values()].some((p) => p.comps?.some((c) => !c.path && c.objectid === o.id))).map((o) => ({ objectid: o.id, m: IDENT, printable: true }));
  const objects: ThreeMfObject[] = [];
  const seen = new Map<string, number>();
  for (const it of items) {
    if (!it.printable) continue;
    const out: number[] = [];
    emit(rootPath, it.objectid, it.m, out, 0, it.objectid);
    if (!out.length) continue;
    const tris = Float32Array.from(out);
    const base = cfg.names.get(it.objectid) ?? root.objects.get(it.objectid)?.name ?? `Objekt ${it.objectid}`;
    const n = (seen.get(base) ?? 0) + 1; seen.set(base, n);
    objects.push({ name: n > 1 ? `${base} (${n})` : base, triangles: tris, size: bboxSize(tris) });
  }
  if (!objects.length) throw new ThreeMfError('Das 3MF enthält keine druckbaren Objekte.');
  return { objects, skipped };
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
