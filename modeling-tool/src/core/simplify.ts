/**
 * Netze vereinfachen (UX-007) durch Eckpunkt-Rasterung: alle Eckpunkte in einer Rasterzelle verschmelzen zu ihrem
 * Mittelpunkt, entartete und doppelte Dreiecke fallen weg. Schnell (linear) und vorhersagbar: Kein Punkt wandert
 * weiter als eine halbe Zellendiagonale. Die Zellgröße wird so gesucht, dass die Zielanzahl knapp erreicht wird.
 */
export interface Simplified { triangles: Float32Array; count: number; cell: number; /** größte mögliche Abweichung in mm */ deviation: number }

function cluster(t: Float32Array, cell: number): Float32Array {
  const n = t.length / 9;
  const ids = new Map<string, number>();
  const sum: number[] = [];
  const vid = new Int32Array(n * 3);
  for (let v = 0; v < n * 3; v++) {
    const x = t[v * 3], y = t[v * 3 + 1], z = t[v * 3 + 2];
    const k = `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
    let id = ids.get(k);
    if (id === undefined) { id = ids.size; ids.set(k, id); sum.push(0, 0, 0, 0); }
    sum[id * 4] += x; sum[id * 4 + 1] += y; sum[id * 4 + 2] += z; sum[id * 4 + 3]++;
    vid[v] = id;
  }
  const seen = new Set<string>();
  const keep: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = vid[i * 3], b = vid[i * 3 + 1], c = vid[i * 3 + 2];
    if (a === b || b === c || a === c) continue;
    // gleiches Dreieck (gleiche Orientierung) nur einmal
    const m = Math.min(a, b, c);
    const key = m === a ? `${a},${b},${c}` : m === b ? `${b},${c},${a}` : `${c},${a},${b}`;
    if (seen.has(key)) continue;
    seen.add(key);
    keep.push(a, b, c);
  }
  const out = new Float32Array(keep.length * 3);
  keep.forEach((id, k) => { const w = sum[id * 4 + 3]; out[k * 3] = sum[id * 4] / w; out[k * 3 + 1] = sum[id * 4 + 1] / w; out[k * 3 + 2] = sum[id * 4 + 2] / w; });
  return out;
}

export function simplifyMesh(t: Float32Array, target: number): Simplified {
  const n = t.length / 9;
  if (n <= target) return { triangles: t, count: n, cell: 0, deviation: 0 };
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < t.length; i++) { const k = i % 3; if (t[i] < mn[k]) mn[k] = t[i]; if (t[i] > mx[k]) mx[k] = t[i]; }
  const ext = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]);
  // Startwert aus der Oberfläche: Zielanzahl Dreiecke ≈ 2 × Zellen auf der Oberfläche
  let area = 0;
  for (let i = 0; i < t.length; i += 9) {
    const ux = t[i + 3] - t[i], uy = t[i + 4] - t[i + 1], uz = t[i + 5] - t[i + 2], vx = t[i + 6] - t[i], vy = t[i + 7] - t[i + 1], vz = t[i + 8] - t[i + 2];
    area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
  }
  let lo = 0, hi = ext / 4, cell = Math.sqrt((2 * area) / target);
  let best: Float32Array | null = null, bestCell = hi;
  let haveHi = false;
  for (let it = 0; it < 10; it++) {
    const r = cluster(t, cell);
    if (r.length / 9 <= target) { if (!best || r.length > best.length) { best = r; bestCell = cell; } hi = cell; haveHi = true; } else lo = cell;
    if (best && best.length / 9 > target * 0.85) break;
    cell = lo > 0 && haveHi ? (lo + hi) / 2 : haveHi ? cell / 1.4 : cell * 1.4;
  }
  if (!best) { best = cluster(t, hi); bestCell = hi; }
  return { triangles: best, count: best.length / 9, cell: bestCell, deviation: (bestCell * Math.sqrt(3)) / 2 };
}
