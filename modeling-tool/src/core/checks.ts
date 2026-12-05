/**
 * Druckbarkeits-Prüfung auf den Dreiecken der Vorschau (gleiche Daten wie STL).
 */
export interface PrintCheck { id: string; ok: boolean; level: 'ok' | 'warn'; text: string }

export interface CheckOptions { minWall: number; overhangAngle: number }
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

export function runChecks(t: Float32Array, bodies: number, minZ: number, opts: CheckOptions = DEFAULT_CHECK_OPTIONS): PrintCheck[] {
  const out: PrintCheck[] = [];
  out.push(bodies === 1
    ? { id: 'bodies', ok: true, level: 'ok', text: 'Ein zusammenhängender Körper' }
    : { id: 'bodies', ok: false, level: 'warn', text: `${bodies} getrennte Teile – sind alle Elemente verbunden?` });

  const n = t.length / 9;
  let bottom = 0, overhang = 0;
  const cosLimit = -Math.cos(((90 - opts.overhangAngle) * Math.PI) / 180); // Normale zeigt steiler nach unten als erlaubt
  for (let i = 0; i < n; i++) {
    const b = i * 9;
    const [, , nz, area] = normal(t, b);
    const zc = (t[b + 2] + t[b + 5] + t[b + 8]) / 3;
    if (nz < -0.999 && Math.abs(zc - minZ) < 1e-3) bottom += area;
    else if (nz < cosLimit && zc > minZ + 0.2) overhang += area;
  }
  if (Math.abs(minZ) > 1e-3) out.push({ id: 'plate', ok: false, level: 'warn', text: `Unterseite liegt nicht auf z = 0 (z = ${minZ.toFixed(2)} mm)` });
  else if (bottom < 1) out.push({ id: 'plate', ok: false, level: 'warn', text: 'Kaum Auflagefläche auf der Druckplatte' });
  else out.push({ id: 'plate', ok: true, level: 'ok', text: `Liegt flach auf der Druckplatte (${Math.round(bottom)} mm² Auflage)` });

  out.push(overhang < 4
    ? { id: 'overhang', ok: true, level: 'ok', text: `Keine Überhänge über ${opts.overhangAngle}°` }
    : { id: 'overhang', ok: false, level: 'warn', text: `Überhänge über ${opts.overhangAngle}°: ca. ${Math.round(overhang)} mm² – evtl. Stützen nötig` });

  const wall = minWallThickness(t);
  if (Number.isFinite(wall.value)) {
    const v = wall.value.toLocaleString('de-DE', { maximumFractionDigits: 2 });
    out.push(wall.value + 1e-6 >= opts.minWall
      ? { id: 'wall', ok: true, level: 'ok', text: `Dünnste Stelle ${v} mm` }
      : { id: 'wall', ok: false, level: 'warn', text: `Dünnste Stelle ${v} mm – unter ${opts.minWall.toLocaleString('de-DE')} mm` });
  }
  return out;
}
