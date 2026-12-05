/** Binäres STL aus denselben Dreiecken wie die Vorschau. Einheit: Millimeter. */
export function trianglesToStl(tris: Float32Array, name = 'druckteil'): ArrayBuffer {
  const count = tris.length / 9;
  const buf = new ArrayBuffer(84 + count * 50);
  const dv = new DataView(buf);
  const header = `${name} - Einheit mm`.slice(0, 80);
  for (let i = 0; i < header.length; i++) dv.setUint8(i, header.charCodeAt(i) & 0x7f);
  dv.setUint32(80, count, true);
  let o = 84;
  for (let t = 0; t < count; t++) {
    const b = t * 9;
    const ax = tris[b], ay = tris[b + 1], az = tris[b + 2];
    const ux = tris[b + 3] - ax, uy = tris[b + 4] - ay, uz = tris[b + 5] - az;
    const vx = tris[b + 6] - ax, vy = tris[b + 7] - ay, vz = tris[b + 8] - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    dv.setFloat32(o, nx, true); dv.setFloat32(o + 4, ny, true); dv.setFloat32(o + 8, nz, true);
    o += 12;
    for (let k = 0; k < 9; k++) { dv.setFloat32(o, tris[b + k], true); o += 4; }
    dv.setUint16(o, 0, true); o += 2;
  }
  return buf;
}

/** Liest binäres STL zurück (für Tests): Bounding Box. */
export function stlBoundingBox(buf: ArrayBuffer) {
  const dv = new DataView(buf);
  const count = dv.getUint32(80, true);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let t = 0; t < count; t++) {
    const o = 84 + t * 50 + 12;
    for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) {
      const v = dv.getFloat32(o + (k * 3 + c) * 4, true);
      if (v < min[c]) min[c] = v;
      if (v > max[c]) max[c] = v;
    }
  }
  return { count, min, max, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] };
}
