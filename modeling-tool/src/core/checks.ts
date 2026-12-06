/**
 * Druckbarkeits-Prüfung auf den Dreiecken der Vorschau (gleiche Daten wie STL).
 */
export interface PrintCheck {
  id: string; ok: boolean; level: 'ok' | 'warn' | 'info'; text: string;
  /** Stelle im Modell (UX-015) */
  at?: [number, number, number];
  /** Betroffene Dreiecke zum Einfärben (Überhänge, Brücken) */
  marks?: Float32Array;
}

import { bedText, fitsBed } from './printers';

export interface CheckOptions { minWall: number; overhangAngle: number; /** Druckraum des gewählten Druckers (UX-008) */ bed?: [number, number, number] | null; /** Außenmaße des Teils */ size?: [number, number, number] }
export const DEFAULT_CHECK_OPTIONS: CheckOptions = { minWall: 0.8, overhangAngle: 45 };

function normal(t: Float32Array, b: number): [number, number, number, number] {
  const ux = t[b + 3] - t[b], uy = t[b + 4] - t[b + 1], uz = t[b + 5] - t[b + 2];
  const vx = t[b + 6] - t[b], vy = t[b + 7] - t[b + 1], vz = t[b + 8] - t[b + 2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const l = Math.hypot(nx, ny, nz);
  return l < 1e-12 ? [0, 0, 0, 0] : [nx / l, ny / l, nz / l, l / 2];
}

/** Möller-Trumbore: Abstand entlang des Strahls oder Infinity. */
function rayTri(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, t: Float32Array, b: number): number {
  const e1x = t[b + 3] - t[b], e1y = t[b + 4] - t[b + 1], e1z = t[b + 5] - t[b + 2];
  const e2x = t[b + 6] - t[b], e2y = t[b + 7] - t[b + 1], e2z = t[b + 8] - t[b + 2];
  const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-12) return Infinity;
  const inv = 1 / det;
  const sx = ox - t[b], sy = oy - t[b + 1], sz = oz - t[b + 2];
  const u = (sx * px + sy * py + sz * pz) * inv;
  if (u < 0 || u > 1) return Infinity;
  const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
  const v = (dx * qx + dy * qy + dz * qz) * inv;
  if (v < 0 || u + v > 1) return Infinity;
  const d = (e2x * qx + e2y * qy + e2z * qz) * inv;
  return d > 1e-4 ? d : Infinity;
}

/** Kleinste Wandstärke: Strahl von Dreiecksmitte nach innen (gegen die Normale). Stichprobe bei großen Netzen. */
export function minWallThickness(t: Float32Array, maxSamples = 700): { value: number; at: [number, number, number] | null } {
  const n = t.length / 9;
  // Aufwand ~ Stichproben × Dreiecke: bei großen (importierten) Netzen weniger Stichproben
  const step = Math.max(1, Math.ceil(n / Math.min(maxSamples, Math.max(40, Math.floor(2e7 / Math.max(n, 1))))));
  let best = Infinity; let at: [number, number, number] | null = null;
  for (let i = 0; i < n; i += step) {
    const b = i * 9;
    const [nx, ny, nz, area] = normal(t, b);
    if (area < 1e-6) continue;
    const cx = (t[b] + t[b + 3] + t[b + 6]) / 3, cy = (t[b + 1] + t[b + 4] + t[b + 7]) / 3, cz = (t[b + 2] + t[b + 5] + t[b + 8]) / 3;
    const ox = cx - nx * 1e-3, oy = cy - ny * 1e-3, oz = cz - nz * 1e-3;
    let hit = Infinity;
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const d = rayTri(ox, oy, oz, -nx, -ny, -nz, t, j * 9);
      if (d < hit) hit = d;
    }
    if (hit < best) { best = hit; at = [cx, cy, cz]; }
  }
  return { value: best, at };
}

const BRIDGE_OK = 10;
const HOLE_OK = 8.5;

const vkey = (t: Float32Array, b: number) => `${Math.round(t[b] * 1000)},${Math.round(t[b + 1] * 1000)},${Math.round(t[b + 2] * 1000)}`;
/**
 * Spannweite einer waagerechten Decke: doppelter größter Abstand eines Deckenpunkts zur nächsten tragenden Kante.
 * Tragend ist eine Randkante, an der eine Wand nach unten anschließt.
 */
function bridgeSpan(t: Float32Array, region: number[]): number {
  const inRegion = new Set(region);
  const ekey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const edges = new Map<string, { tris: number[]; z: number; p: [number, number]; q: [number, number]; c: [number, number] }>();
  for (const tri of region) for (let v = 0; v < 3; v++) {
    const a = tri * 9 + v * 3, b = tri * 9 + ((v + 1) % 3) * 3;
    edges.set(ekey(vkey(t, a), vkey(t, b)), { tris: [], z: t[a + 2], p: [t[a], t[a + 1]], q: [t[b], t[b + 1]], c: [(t[tri * 9] + t[tri * 9 + 3] + t[tri * 9 + 6]) / 3, (t[tri * 9 + 1] + t[tri * 9 + 4] + t[tri * 9 + 7]) / 3] });
  }
  const n = t.length / 9;
  for (let i = 0; i < n; i++) {
    if (inRegion.has(i)) continue;
    for (let v = 0; v < 3; v++) {
      const e = edges.get(ekey(vkey(t, i * 9 + v * 3), vkey(t, i * 9 + ((v + 1) % 3) * 3)));
      if (e) e.tris.push(i);
    }
  }
  const support: [number, number][] = [];
  for (const e of edges.values()) {
    if (!e.tris.length) continue;
    // Wand darunter, die zum Hohlraum unter der Decke zeigt (die Außenseite daneben trägt nicht)
    const ix = e.c[0] - (e.p[0] + e.q[0]) / 2, iy = e.c[1] - (e.p[1] + e.q[1]) / 2;
    const carries = (i: number) => {
      if (Math.min(t[i * 9 + 2], t[i * 9 + 5], t[i * 9 + 8]) >= e.z - 1e-3) return false;
      const [nx, ny] = normal(t, i * 9);
      return nx * ix + ny * iy > 1e-6;
    };
    if (!e.tris.some(carries)) continue;
    // Punkte entlang der tragenden Kante, etwa alle 0,5 mm
    const len = Math.hypot(e.q[0] - e.p[0], e.q[1] - e.p[1]), k = Math.min(200, Math.max(1, Math.ceil(len / 0.5)));
    for (let j = 0; j <= k; j++) support.push([e.p[0] + ((e.q[0] - e.p[0]) * j) / k, e.p[1] + ((e.q[1] - e.p[1]) * j) / k]);
  }
  // Punkte auf der Decke: Raster in jedem Dreieck (etwa 1 mm, höchstens ~20 000 Punkte)
  const cs: number[][] = [];
  const budget = Math.max(1, Math.floor(20000 / region.length));
  for (const tri of region) {
    const b = tri * 9;
    const a0 = [t[b], t[b + 1]], a1 = [t[b + 3], t[b + 4]], a2 = [t[b + 6], t[b + 7]];
    const longest = Math.max(Math.hypot(a1[0] - a0[0], a1[1] - a0[1]), Math.hypot(a2[0] - a0[0], a2[1] - a0[1]), Math.hypot(a2[0] - a1[0], a2[1] - a1[1]));
    const k = Math.max(1, Math.min(Math.ceil(longest), Math.floor(Math.sqrt(budget * 2))));
    for (let i = 0; i <= k; i++) for (let j = 0; j <= k - i; j++) {
      const u = i / k, v = j / k, w = 1 - u - v;
      cs.push([a0[0] * w + a1[0] * u + a2[0] * v, a0[1] * w + a1[1] * u + a2[1] * v]);
    }
  }
  if (!support.length) { const xs = cs.map((c) => c[0]), ys = cs.map((c) => c[1]); return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)); }
  const step = Math.max(1, Math.floor(cs.length / 4000)), sstep = Math.max(1, Math.floor(support.length / 3000));
  let worst = 0;
  for (let i = 0; i < cs.length; i += step) {
    let best = Infinity;
    for (let j = 0; j < support.length; j += sstep) { const d = Math.hypot(cs[i][0] - support[j][0], cs[i][1] - support[j][1]); if (d < best) best = d; }
    if (best > worst) worst = best;
  }
  return 2 * worst;
}

/** Nach unten zeigende Dreiecke zu zusammenhängenden Flächen gruppieren */
function downRegions(t: Float32Array, ids: number[]) {
  const parent = ids.map((_, k) => k);
  const find = (i: number): number => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const seen = new Map<string, number>();
  ids.forEach((tri, k) => {
    for (let v = 0; v < 3; v++) {
      const b = tri * 9 + v * 3;
      const key = `${Math.round(t[b] * 1000)},${Math.round(t[b + 1] * 1000)},${Math.round(t[b + 2] * 1000)}`;
      const o = seen.get(key);
      if (o === undefined) seen.set(key, k); else { const a = find(k), c = find(o); if (a !== c) parent[a] = c; }
    }
  });
  const groups = new Map<number, { tris: number[]; min: number[]; max: number[]; area: number; flat: boolean }>();
  ids.forEach((tri, k) => {
    const r = find(k);
    let g = groups.get(r);
    if (!g) { g = { tris: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity], area: 0, flat: true }; groups.set(r, g); }
    g.tris.push(tri);
    const [, , nz, area] = normal(t, tri * 9);
    g.area += area;
    if (nz > -0.999) g.flat = false;
    for (let v = 0; v < 3; v++) for (let a = 0; a < 3; a++) { const x = t[tri * 9 + v * 3 + a]; if (x < g.min[a]) g.min[a] = x; if (x > g.max[a]) g.max[a] = x; }
  });
  return [...groups.values()];
}

export function runChecks(t: Float32Array, bodies: number, minZ: number, opts: CheckOptions = DEFAULT_CHECK_OPTIONS): PrintCheck[] {
  const out: PrintCheck[] = [];
  out.push(bodies === 1
    ? { id: 'bodies', ok: true, level: 'ok', text: 'Ein zusammenhängender Körper' }
    : { id: 'bodies', ok: false, level: 'warn', text: `${bodies} getrennte Körper – sind alle Elemente verbunden?` });

  const n = t.length / 9;
  let bottom = 0;
  const cosLimit = -Math.cos(((90 - opts.overhangAngle) * Math.PI) / 180); // Normale zeigt steiler nach unten als erlaubt
  const down: number[] = [];
  for (let i = 0; i < n; i++) {
    const b = i * 9;
    const [, , nz, area] = normal(t, b);
    const zc = (t[b + 2] + t[b + 5] + t[b + 8]) / 3;
    if (nz < -0.999 && Math.abs(zc - minZ) < 1e-3) bottom += area;
    else if (nz < cosLimit && zc > minZ + 0.2 && area > 1e-9) down.push(i);
  }
  if (Math.abs(minZ) > 1e-3) out.push({ id: 'plate', ok: false, level: 'warn', text: `Unterseite liegt nicht auf z = 0 (z = ${minZ.toFixed(2)} mm). Im Slicer auf die Platte legen.` });
  else if (bottom < 1) out.push({ id: 'plate', ok: false, level: 'warn', text: 'Kaum Auflagefläche auf der Druckplatte. Bauteil auf eine größere, flache Seite drehen oder einen Rand (Brim) drucken.' });
  else out.push({ id: 'plate', ok: true, level: 'ok', text: `Liegt flach auf der Druckplatte (${Math.round(bottom)} mm² Auflage)` });

  // Überhänge als zusammenhängende Flächen bewerten (UX-047): Bohrungsdecken bis Ø 8 mm und Brücken bis 10 mm
  // druckt jeder FDM-Drucker ohne Stützen; erst größere Flächen sind ein Hinweis wert.
  const regions = downRegions(t, down);
  let overArea = 0; const overTris: number[] = []; let overAt: [number, number, number] | undefined;
  let bridge: { span: number; tris: number[]; at: [number, number, number] } | null = null;
  for (const r of regions) {
    const ex = [r.max[0] - r.min[0], r.max[1] - r.min[1], r.max[2] - r.min[2]];
    const span = Math.min(ex[0], ex[1]);
    const at: [number, number, number] = [(r.min[0] + r.max[0]) / 2, (r.min[1] + r.max[1]) / 2, r.min[2]];
    if (r.flat) {
      // Waagerechte Decke: Spannweite zwischen den tragenden Kanten
      if (Math.max(ex[0], ex[1]) <= BRIDGE_OK) continue;
      const sp = bridgeSpan(t, r.tris);
      if (sp <= BRIDGE_OK) continue;
      if (!bridge || sp > bridge.span) bridge = { span: sp, tris: r.tris, at };
    } else {
      // Gewölbte Decke (waagerechte Bohrung, Rundung) bis Ø 8 mm: unkritisch
      if (span <= HOLE_OK && ex[2] <= HOLE_OK) continue;
      overArea += r.area; for (const x of r.tris) overTris.push(x); if (!overAt) overAt = at;
    }
  }
  const pick = (ids: number[]) => { const m = new Float32Array(ids.length * 9); ids.forEach((i, k) => m.set(t.subarray(i * 9, i * 9 + 9), k * 9)); return m; };
  out.push(overArea < 4
    ? { id: 'overhang', ok: true, level: 'ok', text: `Keine Überhänge über ${opts.overhangAngle}°` }
    : { id: 'overhang', ok: false, level: 'warn', text: `Überhänge über ${opts.overhangAngle}°: ca. ${Math.round(overArea)} mm². Im Slicer Stützen einschalten oder das Bauteil so drehen, dass die Fläche nach oben zeigt.`, at: overAt, marks: pick(overTris) });
  if (bridge) out.push({ id: 'bridge', ok: false, level: 'warn', text: `Brücke über ${bridge.span.toLocaleString('de-DE', { maximumFractionDigits: 0 })} mm. Über ${BRIDGE_OK} mm hängt die Unterseite oft durch; Stützen einschalten oder die Spannweite verkürzen.`, at: bridge.at, marks: pick(bridge.tris) });

  if (opts.bed && opts.size) {
    const f = fitsBed(opts.size, opts.bed);
    const b = bedText(opts.bed);
    out.push(f === 'ok' ? { id: 'bed', ok: true, level: 'ok', text: `Passt in den Druckraum (${b})` }
      : f === 'rotate' ? { id: 'bed', ok: false, level: 'warn', text: `Passt nur um 90° gedreht in den Druckraum (${b}). Im Slicer um Z drehen.` }
      : f === 'diagonal' ? { id: 'bed', ok: false, level: 'warn', text: `Passt nur schräg auf die Platte (${b}). Im Slicer um Z drehen, bis es passt.` }
      : { id: 'bed', ok: false, level: 'warn', text: `Passt nicht in den Druckraum (${b}). Bauteil kleiner machen oder teilen.` });
  }

  const wall = minWallThickness(t);
  if (Number.isFinite(wall.value)) {
    const v = wall.value.toLocaleString('de-DE', { maximumFractionDigits: 2 });
    out.push(wall.value + 1e-6 >= opts.minWall
      ? { id: 'wall', ok: true, level: 'ok', text: `Dünnste Stelle ${v} mm` }
      : { id: 'wall', ok: false, level: 'warn', text: wall.value < opts.minWall / 2
        ? `Dünnste Stelle ${v} mm, schmaler als die Düse: wird nicht oder nur lückenhaft gedruckt. Wand verstärken.`
        : `Dünnste Stelle ${v} mm, unter ${opts.minWall.toLocaleString('de-DE')} mm (2 × Düse). Wand verstärken, sonst wird sie dünn und brüchig.`, at: wall.at ?? undefined });
    const last = out[out.length - 1]; if (last.ok && wall.at) last.at = wall.at;
  }
  return out;
}
