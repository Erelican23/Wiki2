/**
 * Druckerprofile (UX-008): Druckraum X × Y × Z in mm laut Herstellerangaben (Bambu Lab, Stand 12/2026)
 * und Standarddüse. H2D: Druckraum mit einer Düse.
 */
export interface PrinterProfile { id: string; bed: [number, number, number]; nozzle: number }
export const PRINTERS: { id: string; name: string; bed: [number, number, number] }[] = [
  { id: 'a1mini', name: 'Bambu Lab A1 mini', bed: [180, 180, 180] },
  { id: 'a1', name: 'Bambu Lab A1', bed: [256, 256, 256] },
  { id: 'p1s', name: 'Bambu Lab P1S / P1P', bed: [256, 256, 256] },
  { id: 'p2s', name: 'Bambu Lab P2S', bed: [256, 256, 256] },
  { id: 'x1c', name: 'Bambu Lab X1C / X1E', bed: [256, 256, 256] },
  { id: 'h2s', name: 'Bambu Lab H2S', bed: [340, 320, 340] },
  { id: 'h2d', name: 'Bambu Lab H2D (eine Düse)', bed: [325, 320, 325] },
];
export const printerName = (p: PrinterProfile) => PRINTERS.find((x) => x.id === p.id)?.name ?? 'Eigener Drucker';
export const bedText = (b: [number, number, number]) => `${b.join(' × ')} mm`;

export type Fit = 'ok' | 'rotate' | 'diagonal' | 'no';
/** Passt ein Teil (Hüllbox) in den Druckraum? Auch um 90° oder schräg gedreht. */
export function fitsBed(size: [number, number, number], bed: [number, number, number]): Fit {
  const e = 1e-6;
  if (size[2] > bed[2] + e) return 'no';
  if (size[0] <= bed[0] + e && size[1] <= bed[1] + e) return 'ok';
  if (size[1] <= bed[0] + e && size[0] <= bed[1] + e) return 'rotate';
  // Schräg: Rechteck a × b in Rechteck A × B (Prüfung über Drehwinkel in 1°-Schritten)
  const [a, b] = size, [A, B] = bed;
  for (let d = 1; d < 90; d++) {
    const t = (d * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
    if (a * c + b * s <= A + e && a * s + b * c <= B + e) return 'diagonal';
  }
  return 'no';
}
