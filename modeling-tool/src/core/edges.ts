/**
 * Kantenlinien für die Vorschau. THREE.EdgesGeometry zeichnet auch die offenen Kanten an T-Stößen,
 * die bei Booleschen Operationen auf ebenen Flächen entstehen. Das ergibt Linien quer über glatte Flächen.
 * Hier werden solche Kanten weggelassen: Eine Kante mit nur einem Nachbardreieck wird nur gezeichnet,
 * wenn ihr Mittelpunkt nicht auf einer Kante eines anderen, gleich ausgerichteten Dreiecks liegt.
 */
export const EDGE_LIMIT = 200_000;
export function featureEdges(tris: Float32Array, thresholdDeg = 30, maxTriangles = 60000): Float32Array {
  const n = tris.length / 9;
  // Ab EDGE_LIMIT Dreiecken kostet die Kantensuche Sekunden je Änderung (gemessen: 1,8 s bei 800k).
  // Dichte Netze zeigen ihre Form ohnehin über die Schattierung, deshalb dort keine Linien.
  if (n === 0 || n > EDGE_LIMIT) return new Float32Array();
  const q = (v: number) => Math.round(v * 1e4);
  const key = (i: number) => `${q(tris[i])},${q(tris[i + 1])},${q(tris[i + 2])}`;
  const normals = new Float32Array(n * 3);
  for (let t = 0; t < n; t++) {
    const o = t * 9;
    const ax = tris[o + 3] - tris[o], ay = tris[o + 4] - tris[o + 1], az = tris[o + 5] - tris[o + 2];
    const bx = tris[o + 6] - tris[o], by = tris[o + 7] - tris[o + 1], bz = tris[o + 8] - tris[o + 2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    normals[t * 3] = nx; normals[t * 3 + 1] = ny; normals[t * 3 + 2] = nz;
  }
  const edges = new Map<string, { a: number; b: number; faces: number[] }>();
  for (let t = 0; t < n; t++) {
    for (let e = 0; e < 3; e++) {
      const a = t * 9 + e * 3, b = t * 9 + ((e + 1) % 3) * 3;
      const ka = key(a), kb = key(b);
      if (ka === kb) continue;
      const k = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
      const x = edges.get(k);
      if (x) x.faces.push(t); else edges.set(k, { a, b, faces: [t] });
    }
  }
  const cos = Math.cos((thresholdDeg * Math.PI) / 180);
  const dot = (s: number, t: number) => normals[s * 3] * normals[t * 3] + normals[s * 3 + 1] * normals[t * 3 + 1] + normals[s * 3 + 2] * normals[t * 3 + 2];
  // Dreiecke nach Ebene gruppieren (gerundete Normale + Abstand), für den T-Stoß-Test
  const planeKey = (t: number) => {
    const nx = normals[t * 3], ny = normals[t * 3 + 1], nz = normals[t * 3 + 2];
    const d = nx * tris[t * 9] + ny * tris[t * 9 + 1] + nz * tris[t * 9 + 2];
    return `${Math.round(nx * 200)},${Math.round(ny * 200)},${Math.round(nz * 200)},${Math.round(d * 100)}`;
  };
  const byPlane = new Map<string, number[]>();
  const usePlanes = n <= maxTriangles;
  if (usePlanes) for (let t = 0; t < n; t++) { const k = planeKey(t); const l = byPlane.get(k); if (l) l.push(t); else byPlane.set(k, [t]); }
  const onSegment = (px: number, py: number, pz: number, o1: number, o2: number) => {
    const ax = tris[o1], ay = tris[o1 + 1], az = tris[o1 + 2];
    const dx = tris[o2] - ax, dy = tris[o2 + 1] - ay, dz = tris[o2 + 2] - az;
    const L2 = dx * dx + dy * dy + dz * dz; if (L2 < 1e-12) return false;
    const s = ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / L2;
    if (s <= 1e-6 || s >= 1 - 1e-6) return false;
    const cx = ax + s * dx - px, cy = ay + s * dy - py, cz = az + s * dz - pz;
    return cx * cx + cy * cy + cz * cz < 1e-8;
  };
  const out: number[] = [];
  for (const { a, b, faces } of edges.values()) {
    let draw: boolean;
    if (faces.length === 2) draw = dot(faces[0], faces[1]) < cos;
    else if (faces.length === 1) {
      draw = true;
      if (usePlanes) {
        const t0 = faces[0];
        const mx = (tris[a] + tris[b]) / 2, my = (tris[a + 1] + tris[b + 1]) / 2, mz = (tris[a + 2] + tris[b + 2]) / 2;
        // Mittelpunkt liegt auf einer Kante eines gleich ausgerichteten Dreiecks (oder innerhalb des Nachbarstreifens)?
        const cands = byPlane.get(planeKey(t0)) ?? [];
        for (const t of cands) {
          if (t === t0) continue;
          const o = t * 9;
          if (onSegment(mx, my, mz, o, o + 3) || onSegment(mx, my, mz, o + 3, o + 6) || onSegment(mx, my, mz, o + 6, o)) { draw = false; break; }
          // T-Stoß, bei dem der Mittelpunkt genau auf einer gemeinsamen Ecke liegt
          for (const v of [o, o + 3, o + 6]) if (Math.abs(tris[v] - mx) < 1e-4 && Math.abs(tris[v + 1] - my) < 1e-4 && Math.abs(tris[v + 2] - mz) < 1e-4) { draw = false; break; }
          if (!draw) break;
        }
      }
    } else draw = true;
    if (draw) out.push(tris[a], tris[a + 1], tris[a + 2], tris[b], tris[b + 1], tris[b + 2]);
  }
  return new Float32Array(out);
}
