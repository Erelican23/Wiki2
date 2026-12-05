/**
 * Interpretiert eine validierte Modellbeschreibung mit konkreten Parameterwerten
 * zu JSCAD-Geometrie. Läuft identisch im Browser (Vorschau, STL) und in Node (Tests, Backend-Prüfung).
 */
import jscad from '@jscad/modeling';
import { ExprError, evalValue, type Expr, type Value } from './expr';
import { derivedOrder, type GeoNode, type ModelDoc, type Vec3 } from './model';

const { primitives, transforms, booleans, measurements, geometries } = jscad;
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
}
export interface EvalFailure { ok: false; errors: string[] }
export type EvalResult = EvalSuccess | EvalFailure;

class GeoError extends Error {}

function fmt(n: number) { return Math.round(n * 1000) / 1000; }

export function evaluateModel(doc: ModelDoc, values: Record<string, number>): EvalResult {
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
        return primitives.cuboid({ size, center: vec(n.center, name(n, w)) });
      }
      case 'cylinder': {
        const d = num(n.diameter, name(n, w)), h = num(n.height, name(n, w));
        if (!(d > 1e-6) || !(h > 1e-6)) throw new GeoError(`${name(n, w)}: Durchmesser und Höhe müssen größer als 0 sein (ergibt ⌀${fmt(d)} × ${fmt(h)} mm)`);
        // Vielfaches von 4, damit die Außenmaße in X/Y exakt dem Durchmesser entsprechen
        const segments = n.segments ?? 4 * Math.max(8, Math.min(32, Math.round((Math.PI * d) / 2.4)));
        let g = primitives.cylinder({ radius: d / 2, height: h, segments });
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

  const warnings: string[] = [];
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
