/**
 * Interpretiert eine validierte Modellbeschreibung mit konkreten Parameterwerten
 * zu JSCAD-Geometrie. Läuft identisch im Browser (Vorschau, STL) und in Node (Tests, Backend-Prüfung).
 */
import jscad from '@jscad/modeling';
import { ExprError, evalValue, type Expr, type Value } from './expr';
import { HOLE_TABLE, NUT_PLAY, holeDefaultDiameter } from './holes';
import { derivedOrder, type GeoNode, type ModelDoc, type Vec3 } from './model';

const { primitives, transforms, booleans, measurements, geometries, hulls, extrusions } = jscad;
type Geom3 = jscad.geometries.geom3.Geom3;

export interface DerivedValue { id: string; label: string; unit: string; value: number }

export interface EvalSuccess {
  ok: true;
  geom: Geom3;
  scope: Record<string, number>;
  derived: DerivedValue[];
  bbox: { min: [number, number, number]; max: [number, number, number]; size: [number, number, number] };
  bodies: number;
  warnings: string[];
  /** Schnellpfad (UX-006): fertige Dreiecke ohne CSG; geom ist dann leer */
  triangles?: Float32Array;
}
export interface EvalFailure { ok: false; errors: string[] }
export type EvalResult = EvalSuccess | EvalFailure;

class GeoError extends Error {}

function fmt(n: number) { return Math.round(n * 1000) / 1000; }

/**
 * Daten importierter Netze: echte Dreiecke (Vorschau, Export) oder nur die Größe als Platzhalter
 * (Backend-Prüfung, dort wird ein Quader gleicher Größe eingesetzt).
 */
export type MeshData = { triangles: Float32Array } | { size: [number, number, number] };
export type MeshStore = Record<string, MeshData>;

/** Dreiecksliste → JSCAD-Körper (Dreiecke mit Fläche 0 werden verworfen). */
export function meshToGeom(tris: Float32Array): Geom3 {
  const polys: [number, number, number][][] = [];
  for (let i = 0; i + 8 < tris.length; i += 9) {
    const a: [number, number, number] = [tris[i], tris[i + 1], tris[i + 2]], b: [number, number, number] = [tris[i + 3], tris[i + 4], tris[i + 5]], c: [number, number, number] = [tris[i + 6], tris[i + 7], tris[i + 8]];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * cx + cy * cy + cz * cz < 1e-18) continue;
    polys.push([a, b, c]);
  }
  return geometries.geom3.fromPoints(polys);
}
const meshCache = new WeakMap<Float32Array, Geom3>();

// ---------- Schnellpfad für importierte Netze (UX-006) ----------
/** Netz ohne Dreiecke mit Fläche 0 (wie meshToGeom), zwischengespeichert */
const cleanCache = new WeakMap<Float32Array, { tris: Float32Array; min: number[]; max: number[]; bodies: number }>();
function cleanMesh(src: Float32Array) {
  let c = cleanCache.get(src);
  if (c) return c;
  const keep: number[] = [];
  for (let i = 0; i + 8 < src.length; i += 9) {
    const ux = src[i + 3] - src[i], uy = src[i + 4] - src[i + 1], uz = src[i + 5] - src[i + 2], vx = src[i + 6] - src[i], vy = src[i + 7] - src[i + 1], vz = src[i + 8] - src[i + 2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * cx + cy * cy + cz * cz >= 1e-18) keep.push(i);
  }
  const tris = keep.length * 9 === src.length ? src : new Float32Array(keep.length * 9);
  if (tris !== src) keep.forEach((i, k) => tris.set(src.subarray(i, i + 9), k * 9));
  const { min, max } = boundsOf(tris);
  c = { tris, min, max, bodies: meshBodies(tris) };
  cleanCache.set(src, c);
  return c;
}
export function boundsOf(t: Float32Array) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < t.length; i++) { const k = i % 3, x = t[i]; if (x < min[k]) min[k] = x; if (x > max[k]) max[k] = x; }
  return { min, max };
}
/** Zusammenhängende Teile eines Netzes über gemeinsame Eckpunkte */
export function meshBodies(t: Float32Array): number {
  const n = t.length / 9;
  if (!n) return 0;
  const { min, max } = boundsOf(t);
  const q = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2], 1e-9) * 1e-6;
  const ids = new Map<string, number>();
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (i: number): number => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (let i = 0; i < n; i++) for (let v = 0; v < 3; v++) {
    const b = i * 9 + v * 3;
    const k = `${Math.round(t[b] / q)},${Math.round(t[b + 1] / q)},${Math.round(t[b + 2] / q)}`;
    const o = ids.get(k);
    if (o === undefined) ids.set(k, i); else { const a = find(i), c = find(o); if (a !== c) parent[a] = c; }
  }
  let roots = 0;
  for (let i = 0; i < n; i++) if (find(i) === i) roots++;
  return roots;
}
/** Drehmatrix wie JSCAD transforms.rotate([ax, ay, az]): erst um X, dann Y, dann Z */
function rotMatrix(a: [number, number, number]) {
  const [cx, cy, cz] = a.map(Math.cos), [sx, sy, sz] = a.map(Math.sin);
  return [
    cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx,
    sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx,
    -sy, cy * sx, cy * cx,
  ];
}
function applyRot(t: Float32Array, m: number[]) {
  const o = new Float32Array(t.length);
  for (let i = 0; i < t.length; i += 3) {
    const x = t[i], y = t[i + 1], z = t[i + 2];
    o[i] = m[0] * x + m[1] * y + m[2] * z; o[i + 1] = m[3] * x + m[4] * y + m[5] * z; o[i + 2] = m[6] * x + m[7] * y + m[8] * z;
  }
  return o;
}
function translateT(t: Float32Array, d: number[], inPlace = false) {
  const o = inPlace ? t : new Float32Array(t.length);
  for (let i = 0; i < t.length; i += 3) { o[i] = t[i] + d[0]; o[i + 1] = t[i + 1] + d[1]; o[i + 2] = t[i + 2] + d[2]; }
  return o;
}
/** Nur Netz mit Skalierung/Drehung/Verschiebung, ohne Booleans? Dann reicht eine Matrix. */
function fastable(n: GeoNode, meshes: MeshStore): boolean {
  if (n.type === 'mesh') { const m = meshes[n.ref]; return !!m && 'triangles' in m; }
  return (n.type === 'translate' || n.type === 'rotate' || n.type === 'union') && n.children.length === 1 && fastable(n.children[0], meshes);
}

export function evaluateModel(doc: ModelDoc, values: Record<string, number>, meshes: MeshStore = {}, opts: { noFastPath?: boolean } = {}): EvalResult {
  const errors: string[] = [];
  const cache = new Map<string, Expr>();
  const scope: Record<string, number> = Object.create(null);

  for (const p of doc.parameters) {
    const v = values[p.id] ?? p.value;
    if (typeof v !== 'number' || !Number.isFinite(v)) { errors.push(`${p.label}: kein gültiger Zahlenwert`); continue; }
    if (p.integer && !Number.isInteger(v)) errors.push(`${p.label}: muss eine ganze Zahl sein`);
    scope[p.id] = v;
  }
  if (errors.length) return { ok: false, errors };

  // Grenzen (dürfen von anderen Parametern abhängen)
  for (const p of doc.parameters) {
    const v = scope[p.id];
    try {
      if (p.min !== undefined) { const m = evalValue(p.min, scope, cache); if (v < m - 1e-9) errors.push(`${p.label}: mindestens ${fmt(m)} ${p.unit}`.trim()); }
      if (p.max !== undefined) { const m = evalValue(p.max, scope, cache); if (v > m + 1e-9) errors.push(`${p.label}: höchstens ${fmt(m)} ${p.unit}`.trim()); }
    } catch (e) { errors.push(`${p.label}: Grenze nicht berechenbar (${(e as Error).message})`); }
  }

  const derived: DerivedValue[] = [];
  try {
    for (const d of derivedOrder(doc.derived ?? [])) {
      scope[d.id] = evalValue(d.expr, scope, cache);
      if (d.label) derived.push({ id: d.id, label: d.label, unit: d.unit ?? 'mm', value: scope[d.id] });
    }
  } catch (e) { return { ok: false, errors: [...errors, (e as Error).message] }; }

  for (const c of doc.constraints ?? []) {
    try {
      const v = evalValue(c.expr, scope, cache);
      if ((c.min !== undefined && v < c.min - 1e-9) || (c.max !== undefined && v > c.max + 1e-9)) errors.push(c.message);
    } catch (e) { errors.push(`${c.message} (${(e as Error).message})`); }
  }
  if (errors.length) return { ok: false, errors };

  const warnings: string[] = [];
  const num = (v: Value, where: string) => {
    try { return evalValue(v, scope, cache); } catch (e) { throw new GeoError(`${where}: ${(e as Error).message}`); }
  };
  const vec = (v: Vec3 | undefined, where: string, def: [number, number, number] = [0, 0, 0]): [number, number, number] =>
    v ? [num(v[0], where), num(v[1], where), num(v[2], where)] : def;
  const name = (n: GeoNode, w: string) => (n.label ? `${n.type} „${n.label}“` : `${n.type} (${w})`);

  const build = (n: GeoNode, w: string): Geom3 => {
    switch (n.type) {
      case 'box': {
        const size = vec(n.size, name(n, w));
        if (size.some((s) => !(s > 1e-6))) throw new GeoError(`${name(n, w)}: Maße müssen größer als 0 sein (ergibt ${size.map(fmt).join(' × ')} mm)`);
        const center = vec(n.center, name(n, w));
        const r = n.rounding !== undefined ? num(n.rounding, name(n, w)) : 0;
        const c = n.chamfer !== undefined ? num(n.chamfer, name(n, w)) : 0;
        if (r < 0 || c < 0) throw new GeoError(`${name(n, w)}: Rundung/Fase darf nicht negativ sein`);
        if (r <= 1e-6 && c <= 1e-6) return primitives.cuboid({ size, center });
        const all = n.edges === 'all';
        const lim = all ? Math.min(...size) / 2 : Math.min(size[0], size[1]) / 2;
        const e = r || c;
        if (e >= lim - 1e-6) throw new GeoError(`${name(n, w)}: ${r ? 'Rundung' : 'Fase'} ${fmt(e)} mm ist zu groß (höchstens knapp ${fmt(lim)} mm)`);
        let g: Geom3;
        if (all && r) g = primitives.roundedCuboid({ size, roundRadius: r, segments: 4 * Math.max(4, Math.min(12, Math.round(r * 2))) });
        else if (all) g = hulls.hull(
          primitives.cuboid({ size: [size[0], size[1] - 2 * c, size[2] - 2 * c] }),
          primitives.cuboid({ size: [size[0] - 2 * c, size[1], size[2] - 2 * c] }),
          primitives.cuboid({ size: [size[0] - 2 * c, size[1] - 2 * c, size[2]] }));
        else {
          const [x, y] = [size[0] / 2, size[1] / 2];
          const shape = r
            ? primitives.roundedRectangle({ size: [size[0], size[1]], roundRadius: r, segments: 4 * Math.max(4, Math.min(12, Math.round(r * 2))) })
            : primitives.polygon({ points: [[x - c, -y], [x, -y + c], [x, y - c], [x - c, y], [-x + c, y], [-x, y - c], [-x, -y + c], [-x + c, -y]] });
          g = transforms.translateZ(-size[2] / 2, extrusions.extrudeLinear({ height: size[2] }, shape));
        }
        return transforms.translate(center, g);
      }
      case 'cylinder': {
        const d = num(n.diameter, name(n, w)), h = num(n.height, name(n, w));
        if (!(d > 1e-6) || !(h > 1e-6)) throw new GeoError(`${name(n, w)}: Durchmesser und Höhe müssen größer als 0 sein (ergibt ⌀${fmt(d)} × ${fmt(h)} mm)`);
        // Vielfaches von 4, damit die Außenmaße in X/Y exakt dem Durchmesser entsprechen
        const segments = n.segments ?? 4 * Math.max(8, Math.min(32, Math.round((Math.PI * d) / 2.4)));
        let g: Geom3;
        if (n.diameterTop !== undefined) {
          const dt = num(n.diameterTop, name(n, w));
          if (dt < 0 || (dt < 1e-6 && d < 1e-6)) throw new GeoError(`${name(n, w)}: oberer Durchmesser ungültig`);
          g = primitives.cylinderElliptic({ height: h, startRadius: [d / 2, d / 2], endRadius: [Math.max(dt, 1e-3) / 2, Math.max(dt, 1e-3) / 2], segments });
        } else if (n.chamfer !== undefined || n.rounding !== undefined) {
          const e = num((n.chamfer ?? n.rounding)!, name(n, w));
          if (!(e >= 0) || e >= Math.min(d / 2, h / 2) - 1e-6) throw new GeoError(`${name(n, w)}: ${n.chamfer !== undefined ? 'Fase' : 'Rundung'} ${fmt(e)} mm ist zu groß für ⌀${fmt(d)} × ${fmt(h)} mm`);
          if (e < 1e-6) g = primitives.cylinder({ radius: d / 2, height: h, segments });
          else if (n.chamfer !== undefined) g = hulls.hull(primitives.cylinder({ radius: d / 2, height: h - 2 * e, segments }), primitives.cylinder({ radius: d / 2 - e, height: h, segments }));
          else g = primitives.roundedCylinder({ radius: d / 2, height: h, roundRadius: e, segments });
        } else g = primitives.cylinder({ radius: d / 2, height: h, segments });
        if (n.axis === 'x') g = transforms.rotateY(Math.PI / 2, g);
        else if (n.axis === 'y') g = transforms.rotateX(Math.PI / 2, g);
        return transforms.translate(vec(n.center, name(n, w)), g);
      }
      case 'translate':
        return transforms.translate(vec(n.offset, name(n, w)), unionOf(n.children, w));
      case 'rotate': {
        const a = vec(n.angles, name(n, w)).map((x) => (x * Math.PI) / 180) as [number, number, number];
        return transforms.rotate(a, unionOf(n.children, w));
      }
      case 'union':
        return unionOf(n.children, w);
      case 'pattern': {
        const cnt = (v: Value) => { const c = Math.round(num(v, name(n, w))); if (!(c >= 1 && c <= 100)) throw new GeoError(`${name(n, w)}: Anzahl muss zwischen 1 und 100 liegen (ergibt ${fmt(c)})`); return c; };
        const c1 = cnt(n.count), c2 = n.count2 !== undefined ? cnt(n.count2) : 1;
        if (c1 * c2 > 400) throw new GeoError(`${name(n, w)}: höchstens 400 Kopien`);
        const s1 = vec(n.step, name(n, w)), s2 = n.step2 ? vec(n.step2, name(n, w)) : [0, 0, 0];
        const base = unionOf(n.children, w);
        const copies: Geom3[] = [];
        for (let i = 0; i < c1; i++) for (let j = 0; j < c2; j++) copies.push(transforms.translate([s1[0] * i + s2[0] * j, s1[1] * i + s2[1] * j, s1[2] * i + s2[2] * j], base));
        return copies.length === 1 ? copies[0] : booleans.union(...copies);
      }
      case 'mesh': {
        const m = meshes[n.ref];
        if (!m) throw new GeoError(`${name(n, w)}: importiertes Netz „${n.ref}“ fehlt`);
        let g: Geom3;
        if ('triangles' in m) {
          let base = meshCache.get(m.triangles);
          if (!base) { base = meshToGeom(m.triangles); meshCache.set(m.triangles, base); }
          g = base;
        } else g = primitives.cuboid({ size: m.size, center: [0, 0, m.size[2] / 2] });
        let sc: [number, number, number];
        if (n.size !== undefined) {
          // Zielmaße in mm: Faktor je Achse aus der Größe des Originalnetzes
          const target = vec(n.size, name(n, w));
          if (!target.every((x) => x > 1e-6)) throw new GeoError(`${name(n, w)}: Maße müssen größer als 0 sein`);
          const [bmn, bmx] = measurements.measureBoundingBox(g);
          sc = target.map((t, i) => t / Math.max(1e-9, bmx[i] - bmn[i])) as [number, number, number];
        } else {
          const s = n.scale !== undefined ? num(n.scale, name(n, w)) : 1;
          if (!(s > 1e-6)) throw new GeoError(`${name(n, w)}: Skalierung muss größer als 0 sein`);
          sc = [s, s, s];
        }
        if (sc.some((x) => Math.abs(x - 1) > 1e-12)) g = transforms.scale(sc, g);
        if (n.rotate) {
          const a = vec(n.rotate, name(n, w)).map((x) => (x * Math.PI) / 180) as [number, number, number];
          if (a.some((x) => x !== 0)) g = transforms.rotate(a, g);
        }
        // Wieder mittig auf die Druckplatte stellen
        const [mn, mx] = measurements.measureBoundingBox(g);
        return transforms.translate([-(mn[0] + mx[0]) / 2, -(mn[1] + mx[1]) / 2, -mn[2]], g);
      }
      case 'hull': {
        const gs = n.children.map((c, i) => build(c, `${w}.children[${i}]`));
        return gs.length === 1 ? gs[0] : hulls.hull(...gs);
      }
      case 'hole': {
        const spec = HOLE_TABLE[n.standard];
        const depth = num(n.depth, name(n, w));
        if (!(depth > 0)) throw new GeoError(`${name(n, w)}: Tiefe muss größer als 0 sein`);
        const seg = (d: number) => 4 * Math.max(8, Math.min(24, Math.round((Math.PI * d) / 2)));
        const over = 1; // ragt über die Oberfläche hinaus, damit keine Haut stehen bleibt
        // Aufgebaut entlang +z: Oberfläche bei z = 0, Bohrung geht nach unten bis z = -depth
        const shaft = (d: number, from: number, to: number) => primitives.cylinder({ radius: d / 2, height: to - from, center: [0, 0, (from + to) / 2], segments: seg(d) });
        const parts: Geom3[] = [];
        // Optionaler eigener Bohrungsdurchmesser ersetzt den Normwert des Schafts (Kopf/Mutter bleiben Norm)
        const own = n.diameter !== undefined ? num(n.diameter, `${name(n, w)} (Durchmesser)`) : undefined;
        if (own !== undefined && !(own > 0)) throw new GeoError(`${name(n, w)}: Durchmesser muss größer als 0 sein`);
        const dia = own ?? holeDefaultDiameter(n.standard, n.kind);
        const head = n.kind === 'senkkopf' ? spec.csHead : n.kind === 'zylinderkopf' ? spec.cbHead : n.kind === 'mutter' ? (spec.nutFlats + NUT_PLAY) : Infinity;
        if (dia >= head) throw new GeoError(`${name(n, w)}: Durchmesser ${fmt(dia)} mm ist nicht kleiner als ${n.kind === 'mutter' ? 'die Muttertasche' : 'der Schraubenkopf'} (${fmt(head)} mm)`);
        switch (n.kind) {
          case 'durchgang': parts.push(shaft(dia, -depth, over)); break;
          case 'kernloch': parts.push(shaft(dia, -depth, over)); break;
          case 'einschmelz':
            if (depth < spec.insertL) warnings.push(`${name(n, w)}: Tiefe ${fmt(depth)} mm ist kürzer als die Einschmelzmutter ${n.standard} (${spec.insertL} mm)`);
            parts.push(shaft(dia, -depth, over));
            break;
          case 'senkkopf': {
            const hHead = (spec.csHead - dia) / 2; // 90° Senkung
            if (depth <= hHead) throw new GeoError(`${name(n, w)}: Tiefe ${fmt(depth)} mm reicht nicht für die Senkung (mind. ${fmt(hHead)} mm)`);
            parts.push(shaft(dia, -depth, over));
            parts.push(primitives.cylinderElliptic({ height: hHead, startRadius: [dia / 2, dia / 2], endRadius: [spec.csHead / 2, spec.csHead / 2], center: [0, 0, -hHead / 2], segments: seg(spec.csHead) }));
            parts.push(shaft(spec.csHead, -0.001, over));
            break;
          }
          case 'zylinderkopf':
            if (depth <= spec.cbDepth) throw new GeoError(`${name(n, w)}: Tiefe ${fmt(depth)} mm reicht nicht für den Schraubenkopf (mind. ${fmt(spec.cbDepth)} mm)`);
            parts.push(shaft(dia, -depth, over), shaft(spec.cbHead, -spec.cbDepth, over));
            break;
          case 'mutter': {
            const nh = spec.nutHeight + NUT_PLAY;
            if (depth <= nh) throw new GeoError(`${name(n, w)}: Tiefe ${fmt(depth)} mm reicht nicht für die Muttertasche (mind. ${fmt(nh)} mm)`);
            const r = (spec.nutFlats + NUT_PLAY) / Math.sqrt(3); // Umkreis des Sechskants
            parts.push(shaft(dia, -depth, over));
            parts.push(transforms.rotateZ(Math.PI / 6, primitives.cylinder({ radius: r, height: nh + over, center: [0, 0, (over - nh) / 2], segments: 6 })));
            break;
          }
        }
        let g = parts.length === 1 ? parts[0] : booleans.union(...parts);
        const dir = n.direction ?? 'z';
        if (dir === '-z') g = transforms.rotateX(Math.PI, g);
        else if (dir === 'x') g = transforms.rotateY(Math.PI / 2, g);
        else if (dir === '-x') g = transforms.rotateY(-Math.PI / 2, g);
        else if (dir === 'y') g = transforms.rotateX(-Math.PI / 2, g);
        else if (dir === '-y') g = transforms.rotateX(Math.PI / 2, g);
        return transforms.translate(vec(n.center, name(n, w)), g);
      }
      case 'subtract': {
        const [base, ...cut] = n.children.map((c, i) => build(c, `${w}.children[${i}]`));
        return booleans.subtract(base, ...cut);
      }
    }
  };
  const unionOf = (children: GeoNode[], w: string): Geom3 => {
    const gs = children.map((c, i) => build(c, `${w}.children[${i}]`));
    return gs.length === 1 ? gs[0] : booleans.union(...gs);
  };

  if (!opts.noFastPath && fastable(doc.geometry, meshes)) {
    let bodies = 1;
    const fast = (n: GeoNode, w: string): Float32Array => {
      if (n.type === 'translate') return translateT(fast(n.children[0], `${w}.children[0]`), vec(n.offset, name(n, w)));
      if (n.type === 'rotate') return applyRot(fast(n.children[0], `${w}.children[0]`), rotMatrix(vec(n.angles, name(n, w)).map((x) => (x * Math.PI) / 180) as [number, number, number]));
      if (n.type === 'union') return fast(n.children[0], `${w}.children[0]`);
      if (n.type !== 'mesh') throw new GeoError('Schnellpfad: unerwarteter Knoten');
      const c = cleanMesh((meshes[n.ref] as { triangles: Float32Array }).triangles);
      bodies = c.bodies;
      let sc: number[];
      if (n.size !== undefined) {
        const target = vec(n.size, name(n, w));
        if (!target.every((x) => x > 1e-6)) throw new GeoError(`${name(n, w)}: Maße müssen größer als 0 sein`);
        sc = target.map((x, i) => x / Math.max(1e-9, c.max[i] - c.min[i]));
      } else {
        const k = n.scale !== undefined ? num(n.scale, name(n, w)) : 1;
        if (!(k > 1e-6)) throw new GeoError(`${name(n, w)}: Skalierung muss größer als 0 sein`);
        sc = [k, k, k];
      }
      const a = n.rotate ? vec(n.rotate, name(n, w)).map((x) => (x * Math.PI) / 180) as [number, number, number] : [0, 0, 0] as [number, number, number];
      const r = a.some((x) => x !== 0) ? rotMatrix(a) : [1, 0, 0, 0, 1, 0, 0, 0, 1];
      // Skalieren und Drehen in einem Schritt: M = R · S
      const m = [r[0] * sc[0], r[1] * sc[1], r[2] * sc[2], r[3] * sc[0], r[4] * sc[1], r[5] * sc[2], r[6] * sc[0], r[7] * sc[1], r[8] * sc[2]];
      const t = applyRot(c.tris, m);
      const b = boundsOf(t);
      return translateT(t, [-(b.min[0] + b.max[0]) / 2, -(b.min[1] + b.max[1]) / 2, -b.min[2]], true);
    };
    try {
      const triangles = fast(doc.geometry, 'geometry');
      if (!triangles.length) return { ok: false, errors: ['Die Geometrie ist leer (z. B. wurde alles abgezogen)'] };
      const { min, max } = boundsOf(triangles) as unknown as { min: [number, number, number]; max: [number, number, number] };
      const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]] as [number, number, number];
      if (bodies > 1) warnings.push(`Das Modell besteht aus ${bodies} getrennten Teilen. Prüfe, ob alle Elemente miteinander verbunden sind.`);
      if (min[2] < -1e-6) warnings.push(`Das Modell reicht unter die Druckplatte (z min = ${fmt(min[2])} mm).`);
      return { ok: true, geom: geometries.geom3.create(), triangles, scope: { ...scope }, derived, bbox: { min, max, size }, bodies, warnings };
    } catch (e) {
      if (e instanceof GeoError || e instanceof ExprError) return { ok: false, errors: [e.message] };
      return { ok: false, errors: [`Geometrie konnte nicht berechnet werden: ${(e as Error).message}`] };
    }
  }

  let geom: Geom3;
  try { geom = build(doc.geometry, 'geometry'); }
  catch (e) {
    if (e instanceof GeoError || e instanceof ExprError) return { ok: false, errors: [e.message] };
    return { ok: false, errors: [`Geometrie konnte nicht berechnet werden: ${(e as Error).message}`] };
  }

  const polys = geometries.geom3.toPolygons(geom);
  if (polys.length === 0) return { ok: false, errors: ['Die Geometrie ist leer (z. B. wurde alles abgezogen)'] };
  const [min, max] = measurements.measureBoundingBox(geom) as [[number, number, number], [number, number, number]];
  const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]] as [number, number, number];

  const bodies = countBodies(geom);
  if (bodies > 1) warnings.push(`Das Modell besteht aus ${bodies} getrennten Teilen. Prüfe, ob alle Elemente miteinander verbunden sind.`);
  if (min[2] < -1e-6) warnings.push(`Das Modell reicht unter die Druckplatte (z min = ${fmt(min[2])} mm).`);

  return { ok: true, geom, scope: { ...scope }, derived, bbox: { min, max, size }, bodies, warnings };
}

/** Zählt zusammenhängende Körper über gemeinsame Eckpunkte und Kanten (inkl. T-Stößen). */
export function countBodies(geom: Geom3): number {
  const polys = geometries.geom3.toPolygons(geom);
  const parent = polys.map((_, i) => i);
  const find = (i: number): number => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const join = (a: number, b: number) => { const ra = find(a), rb = find(b); if (ra !== rb) parent[ra] = rb; };
  const key = (v: number[]) => `${Math.round(v[0] * 1e3)},${Math.round(v[1] * 1e3)},${Math.round(v[2] * 1e3)}`;
  const owner = new Map<string, number>();
  polys.forEach((p, i) => p.vertices.forEach((v) => {
    const k = key(v as number[]);
    const o = owner.get(k);
    if (o === undefined) owner.set(k, i); else join(i, o);
  }));
  // T-Stöße: Eckpunkt liegt auf Kante eines anderen Polygons (räumlich gerastert)
  const cell = 2;
  const grid = new Map<string, number[]>();
  const ck = (x: number, y: number, z: number) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  polys.forEach((p, i) => p.vertices.forEach((v) => { const k = ck(v[0], v[1], v[2]); (grid.get(k) ?? grid.set(k, []).get(k)!).push(i); }));
  const verts = polys.map((p) => p.vertices as number[][]);
  polys.forEach((p, i) => {
    const vs = verts[i];
    for (let e = 0; e < vs.length; e++) {
      const a = vs[e], b = vs[(e + 1) % vs.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const steps = Math.max(1, Math.ceil(len / cell));
      const seen = new Set<number>();
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
          const cands = grid.get(`${Math.floor(x / cell) + dx},${Math.floor(y / cell) + dy},${Math.floor(z / cell) + dz}`);
          if (!cands) continue;
          for (const j of cands) {
            if (seen.has(j) || find(j) === find(i)) continue;
            seen.add(j);
            if (verts[j].some((v) => pointOnSegment(v, a, b, len))) join(i, j);
          }
        }
      }
    }
  });
  const roots = new Set(polys.map((_, i) => find(i)));
  return roots.size;
}

function pointOnSegment(p: number[], a: number[], b: number[], len: number): boolean {
  if (len < 1e-9) return false;
  const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, uz = (b[2] - a[2]) / len;
  const px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2];
  const t = px * ux + py * uy + pz * uz;
  if (t < -1e-4 || t > len + 1e-4) return false;
  const dx = px - t * ux, dy = py - t * uy, dz = pz - t * uz;
  return dx * dx + dy * dy + dz * dz < 1e-8;
}

/** Dreiecke eines Ergebnisses: aus dem Schnellpfad oder aus der CSG-Geometrie */
export const resultTriangles = (r: EvalSuccess) => r.triangles ?? triangulate(r.geom);

/** Dreiecke (flach, in mm) aus der Geometrie – Grundlage für Vorschau UND STL. */
export function triangulate(geom: Geom3): Float32Array {
  const polys = geometries.geom3.toPolygons(geom);
  let n = 0;
  for (const p of polys) n += Math.max(0, p.vertices.length - 2);
  const out = new Float32Array(n * 9);
  let o = 0;
  for (const p of polys) {
    const v = p.vertices;
    for (let i = 1; i + 1 < v.length; i++) {
      for (const q of [v[0], v[i], v[i + 1]]) { out[o++] = q[0]; out[o++] = q[1]; out[o++] = q[2]; }
    }
  }
  return out;
}
