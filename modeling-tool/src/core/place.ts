/**
 * Drag & Drop von Elementen (Bohrungen, Langloch, Tasche, Zapfen) auf ebene Flächen.
 *
 * Die getroffene Fläche wird im Geometriebaum einem Quader (oder der Stirnseite eines Zylinders) zugeordnet.
 * Die Lage des Elements wird dann als Ausdruck relativ zur Flächenmitte dieses Grundkörpers gespeichert:
 * ändert der Nutzer später Maße, wandert das Element mit und bleibt auf der Fläche.
 * Auf importierten Netzen gibt es keine Formel: dort werden feste Koordinaten gespeichert.
 */
import { evalValue, formatGermanNumber, type Value } from './expr';
import { HOLE_TABLE, holeDefaultDiameter, holeMaxDiameter, type HoleProfile } from './holes';
import { HOLE_STANDARDS, validateModelDoc, type GeoNode, type HoleDirection, type HoleKind, type HoleStandard, type ModelDoc, type Param } from './model';

export type ElementKind = 'hole' | 'rundloch' | 'langloch' | 'tasche' | 'zapfen';
/** Anordnung beim Einfügen (UX-025): gespiegelt an der Flächenmitte, Reihe oder Raster mit gemeinsamen Maßen */
export interface Arrangement { kind: 'single' | 'mirror' | 'row' | 'grid'; axis?: 'X' | 'Y' | 'Z'; n1?: number; n2?: number; pitch1?: number; pitch2?: number }
export interface ElementSpec { kind: ElementKind; holeKind?: HoleKind; standard?: HoleStandard; /** eigener Bohrungsdurchmesser in mm (sonst Normwert) */ diameter?: number; arrange?: Arrangement }

export interface PaletteItem { id: string; label: string; hint: string; spec: ElementSpec; icon: string }
export const PALETTE: PaletteItem[] = [
  { id: 'durchgang', label: 'Durchgangsbohrung', hint: 'Schraube steckt lose durch', spec: { kind: 'hole', holeKind: 'durchgang' }, icon: 'hole' },
  { id: 'senkkopf', label: 'Senkbohrung', hint: 'Senkkopf liegt bündig', spec: { kind: 'hole', holeKind: 'senkkopf' }, icon: 'countersink' },
  { id: 'zylinderkopf', label: 'Zylinderkopf-Senkung', hint: 'Innensechskant versenkt', spec: { kind: 'hole', holeKind: 'zylinderkopf' }, icon: 'counterbore' },
  { id: 'mutter', label: 'Muttertasche', hint: 'Sechskant + Durchgang', spec: { kind: 'hole', holeKind: 'mutter' }, icon: 'nut' },
  { id: 'einschmelz', label: 'Einschmelzmutter', hint: 'Gewindeeinsatz zum Einschmelzen', spec: { kind: 'hole', holeKind: 'einschmelz' }, icon: 'insert' },
  { id: 'kernloch', label: 'Kernloch', hint: 'Schraube direkt in Kunststoff', spec: { kind: 'hole', holeKind: 'kernloch' }, icon: 'tap' },
  { id: 'rundloch', label: 'Rundes Loch', hint: 'Freier Durchmesser', spec: { kind: 'rundloch' }, icon: 'circle' },
  { id: 'langloch', label: 'Langloch', hint: 'Länge, Breite, Winkel', spec: { kind: 'langloch' }, icon: 'slot' },
  { id: 'tasche', label: 'Rechtecktasche', hint: 'Vertiefung mit runden Ecken', spec: { kind: 'tasche' }, icon: 'pocket' },
  { id: 'zapfen', label: 'Zapfen', hint: 'Zylinder auf der Fläche', spec: { kind: 'zapfen' }, icon: 'boss' },
];

export interface DropHit {
  point: [number, number, number];
  normal: [number, number, number];
  /** Materialstärke unter dem Punkt entgegen der Normalen (per Raycast), falls bekannt */
  thickness?: number;
  /** Abstände wurden eingetippt: nicht auf Raster oder Mittellinie einrasten */
  exact?: boolean;
}

type Axis = 0 | 1 | 2;
const AX = ['x', 'y', 'z'] as const;
const AXU = ['X', 'Y', 'Z'] as const;

// ---------- Ausdrucks-Hilfen ----------
const ex = (v: Value | string): string => (typeof v === 'number' ? fmtNum(v) : `(${v})`);
const fmtNum = (n: number) => String(Math.round(n * 1e6) / 1e6);
/** Summe von Termen, Nullen fallen weg */
const sum = (...t: (Value | string)[]) => {
  const parts = t.filter((x) => !(x === 0 || x === '0'));
  return parts.length ? parts.map(ex).join(' + ') : '0';
};
const half = (v: Value | string) => `${ex(v)} / 2`;
const neg = (v: Value | string) => `-${ex(v)}`;

/**
 * Ersetzt Bezeichner abgeleiteter Maße durch ihre Formel (rekursiv).
 * Grenzen (min/max) von Parametern dürfen nur auf Parameter verweisen, Flächengrößen können aber
 * abgeleitete Maße enthalten (z. B. lichteWeite beim U-Halter).
 */
export function inlineDerived(expr: Value | undefined, doc: ModelDoc): Value | undefined {
  if (typeof expr !== 'string') return expr;
  const map = new Map((doc.derived ?? []).map((d) => [d.id, d.expr]));
  if (!map.size) return expr;
  let out = expr;
  for (let i = 0; i < 32; i++) {
    let changed = false;
    out = out.replace(/(?<![\w.])[A-Za-z_]\w*/g, (id) => { const e = map.get(id); if (e === undefined) return id; changed = true; return `(${e})`; });
    if (!changed) return out;
  }
  return out;
}

interface Face {
  owner: 'box' | 'cylinder' | 'mesh';
  /** Normalenachse und Vorzeichen der (Material-)Außenseite */
  axis: Axis; sign: 1 | -1;
  /** Ebene als Ausdruck und Zahl */
  planeExpr: string; plane: number;
  /** Flächenmitte in den beiden anderen Achsen */
  centerExpr: Record<Axis, string>; center: Record<Axis, number>;
  /** Ausdehnung (volle Länge) in den beiden anderen Achsen; beim Zylinder der Durchmesser */
  sizeExpr: Record<Axis, string>; size: Record<Axis, number>;
  /** Dicke des Grundkörpers entlang der Normalen (nur positive Quader) */
  thicknessExpr?: string; thickness?: number;
  round?: boolean;
  label?: string;
}

/** Sammelt alle ebenen Flächen von Quadern und Zylinder-Stirnseiten mit Formeln. */
export function collectFaces(doc: ModelDoc, scope: Record<string, number>): Face[] {
  const faces: Face[] = [];
  const num = (e: string) => evalValue(e, scope);
  const walk = (n: GeoNode, off: [string, string, string], positive: boolean, rotated: boolean) => {
    if (rotated) return; // gedrehte Teilbäume: keine einfache Zuordnung
    switch (n.type) {
      case 'translate': {
        const o: [string, string, string] = [sum(off[0], n.offset[0]), sum(off[1], n.offset[1]), sum(off[2], n.offset[2])];
        n.children.forEach((c) => walk(c, o, positive, false));
        return;
      }
      case 'rotate': {
        const zero = n.angles.every((a) => { try { return Math.abs(evalValue(a, scope)) < 1e-9; } catch { return false; } });
        n.children.forEach((c) => walk(c, off, positive, !zero));
        return;
      }
      case 'union': n.children.forEach((c) => walk(c, off, positive, false)); return;
      case 'subtract': n.children.forEach((c, i) => walk(c, off, i === 0 ? positive : !positive, false)); return;
      case 'box': {
        const c = n.center ?? [0, 0, 0];
        const cE = [0, 1, 2].map((i) => sum(off[i], c[i])) as [string, string, string];
        for (const axis of [0, 1, 2] as Axis[]) for (const s of [1, -1] as const) {
          const planeExpr = s > 0 ? sum(cE[axis], half(n.size[axis])) : `${ex(cE[axis])} - ${half(n.size[axis])}`;
          const others = ([0, 1, 2] as Axis[]).filter((a) => a !== axis);
          const centerExpr = {} as Record<Axis, string>, sizeExpr = {} as Record<Axis, string>, center = {} as Record<Axis, number>, size = {} as Record<Axis, number>;
          for (const a of others) { centerExpr[a] = cE[a]; sizeExpr[a] = ex(n.size[a]); center[a] = num(cE[a]); size[a] = num(String(ex(n.size[a]))); }
          faces.push({
            owner: 'box', axis, sign: (positive ? s : -s) as 1 | -1, planeExpr, plane: num(planeExpr), centerExpr, center, sizeExpr, size,
            thicknessExpr: positive ? ex(n.size[axis]) : undefined, thickness: positive ? num(ex(n.size[axis])) : undefined, label: n.label,
          });
        }
        return;
      }
      case 'cylinder': {
        if (n.diameterTop !== undefined) return; // Kegel: Stirnflächen ungleich groß, selten Ziel
        const axis = ({ x: 0, y: 1, z: 2 } as const)[n.axis ?? 'z'] as Axis;
        const c = n.center ?? [0, 0, 0];
        const cE = [0, 1, 2].map((i) => sum(off[i], c[i])) as [string, string, string];
        const inset = n.chamfer !== undefined ? n.chamfer : n.rounding !== undefined ? n.rounding : 0;
        for (const s of [1, -1] as const) {
          const planeExpr = s > 0 ? sum(cE[axis], half(n.height)) : `${ex(cE[axis])} - ${half(n.height)}`;
          const others = ([0, 1, 2] as Axis[]).filter((a) => a !== axis);
          const centerExpr = {} as Record<Axis, string>, sizeExpr = {} as Record<Axis, string>, center = {} as Record<Axis, number>, size = {} as Record<Axis, number>;
          const dE = inset ? `${ex(n.diameter)} - 2 * ${ex(inset)}` : ex(n.diameter);
          for (const a of others) { centerExpr[a] = cE[a]; sizeExpr[a] = dE; center[a] = num(cE[a]); size[a] = num(dE); }
          faces.push({
            owner: 'cylinder', axis, sign: (positive ? s : -s) as 1 | -1, planeExpr, plane: num(planeExpr), centerExpr, center, sizeExpr, size, round: true,
            thicknessExpr: positive ? ex(n.height) : undefined, thickness: positive ? num(ex(n.height)) : undefined, label: n.label,
          });
        }
        return;
      }
      default: return; // hull, hole, mesh: keine Formel-Flächen
    }
  };
  walk(doc.geometry, ['0', '0', '0'], true, false);
  return faces;
}

const axisOf = (n: [number, number, number]): { axis: Axis; sign: 1 | -1 } | null => {
  const i = [0, 1, 2].reduce((b, k) => (Math.abs(n[k]) > Math.abs(n[b]) ? k : b), 0) as Axis;
  if (Math.abs(n[i]) < 0.995) return null;
  return { axis: i, sign: n[i] > 0 ? 1 : -1 };
};

/** Findet die Fläche unter dem Treffer. null = keine ebene, achsparallele Fläche. */
export function findFace(doc: ModelDoc, scope: Record<string, number>, hit: DropHit): Face | { error: string } {
  const a = axisOf(hit.normal);
  if (!a) return { error: 'Elemente lassen sich nur auf ebenen Flächen ablegen, die parallel zu den Achsen liegen.' };
  const tol = 0.02;
  const cands = collectFaces(doc, scope).filter((f) => f.axis === a.axis && f.sign === a.sign && Math.abs(f.plane - hit.point[a.axis]) < tol && ([0, 1, 2] as Axis[]).filter((k) => k !== a.axis).every((k) => {
    const d = Math.abs(hit.point[k] - f.center[k]);
    return d <= f.size[k] / 2 + tol;
  }) && (!f.round || Math.hypot(...([0, 1, 2] as Axis[]).filter((k) => k !== a.axis).map((k) => hit.point[k] - f.center[k])) <= f.size[([0, 1, 2] as Axis[]).find((k) => k !== a.axis)!] / 2 + tol));
  // Kleinste passende Fläche gewinnt (z. B. Lasche statt großer Grundplatte)
  cands.sort((p, q) => area(p) - area(q));
  if (cands[0]) return cands[0];
  if (hasMesh(doc.geometry)) {
    // Importiertes Netz: feste Koordinaten
    const others = ([0, 1, 2] as Axis[]).filter((k) => k !== a.axis);
    const centerExpr = {} as Record<Axis, string>, center = {} as Record<Axis, number>, sizeExpr = {} as Record<Axis, string>, size = {} as Record<Axis, number>;
    for (const k of others) { centerExpr[k] = '0'; center[k] = 0; sizeExpr[k] = '1000'; size[k] = 1000; }
    return { owner: 'mesh', axis: a.axis, sign: a.sign, planeExpr: fmtNum(hit.point[a.axis]), plane: hit.point[a.axis], centerExpr, center, sizeExpr, size };
  }
  return { error: 'Diese Fläche lässt sich keinem Grundkörper zuordnen (z. B. schräg, gerundet oder Teil einer Bohrung). Lege das Element auf eine ebene Seite eines Quaders oder die Stirnseite eines Zylinders.' };
}
/** Fläche zur Auswahl ohne Maus (UX-024) */
export interface FaceOption { id: string; name: string; axis: Axis; sign: 1 | -1; center: [number, number, number]; others: [Axis, Axis]; size: [number, number]; thickness?: number }
const SIDE: Record<string, string> = { '2,1': 'Oben', '2,-1': 'Unten', '1,-1': 'Vorne', '1,1': 'Hinten', '0,-1': 'Links', '0,1': 'Rechts' };

/** Liegt ein Punkt der Ebene auf der sichtbaren Oberfläche (ein Dreieck mit gleicher Normale enthält ihn)? */
function onSurface(t: Float32Array, axis: Axis, sign: 1 | -1, plane: number, p: [number, number, number]): boolean {
  const [u, v] = ([0, 1, 2] as Axis[]).filter((k) => k !== axis);
  for (let i = 0; i < t.length; i += 9) {
    if (Math.abs(t[i + axis] - plane) > 0.02 || Math.abs(t[i + 3 + axis] - plane) > 0.02 || Math.abs(t[i + 6 + axis] - plane) > 0.02) continue;
    const ax = t[i + u], ay = t[i + v], bx = t[i + 3 + u], by = t[i + 3 + v], cx = t[i + 6 + u], cy = t[i + 6 + v];
    // Normale aus dem Umlaufsinn (Rechtssystem u, v, axis)
    const cr = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    const ns = (axis === 1 ? -1 : 1) * Math.sign(cr); // (u, v) = (x, z) für axis y kehrt die Orientierung um
    if (ns !== sign) continue;
    const px = p[u], py = p[v];
    const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by), d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy), d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
    const neg = d1 < -1e-9 || d2 < -1e-9 || d3 < -1e-9, pos = d1 > 1e-9 || d2 > 1e-9 || d3 > 1e-9;
    if (!(neg && pos)) return true;
  }
  return false;
}

/** Sichtbare, ebene Außenflächen der Grundkörper mit lesbarem Namen („Oben – Grundplatte, 80 × 50 mm“) */
export function listFaces(doc: ModelDoc, scope: Record<string, number>, triangles: Float32Array): FaceOption[] {
  const out: FaceOption[] = [];
  const seen = new Set<string>();
  for (const f of collectFaces(doc, scope)) {
    if (f.thickness === undefined) continue; // nur Außenseiten positiver Körper
    const others = ([0, 1, 2] as Axis[]).filter((k) => k !== f.axis) as [Axis, Axis];
    const c: [number, number, number] = [0, 0, 0];
    c[f.axis] = f.plane; for (const a of others) c[a] = f.center[a];
    // Mitte oder ein Punkt daneben muss sichtbar sein (in der Mitte kann schon eine Bohrung sitzen)
    const probes = [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].map(([a, b]) => { const p: [number, number, number] = [...c]; p[others[0]] += a * f.size[others[0]]; p[others[1]] += b * f.size[others[1]]; return p; });
    if (!probes.some((p) => onSurface(triangles, f.axis, f.sign, f.plane, p))) continue;
    const key = `${f.axis}|${f.sign}|${c.map((x) => x.toFixed(2)).join(',')}`;
    if (seen.has(key)) continue; seen.add(key);
    const size: [number, number] = [f.size[others[0]], f.size[others[1]]];
    const dims = f.round ? `Ø ${formatGermanNumber(size[0], 1)} mm` : `${formatGermanNumber(size[0], 1)} × ${formatGermanNumber(size[1], 1)} mm`;
    out.push({ id: key, name: `${SIDE[`${f.axis},${f.sign}`]}${f.label ? ` – ${f.label}` : ''}, ${dims}`, axis: f.axis, sign: f.sign, center: c, others, size, thickness: f.thickness });
  }
  const order = ['Oben', 'Vorne', 'Rechts', 'Hinten', 'Links', 'Unten'];
  return out.sort((a, b) => order.indexOf(a.name.split(/[ ,]/)[0]) - order.indexOf(b.name.split(/[ ,]/)[0]) || b.size[0] * b.size[1] - a.size[0] * a.size[1]);
}

/** Trefferpunkt aus Fläche und Abstand zur Flächenmitte (erste, zweite Achse der Fläche) */
export function faceHit(f: FaceOption, d1: number, d2: number): DropHit {
  const p: [number, number, number] = [...f.center];
  p[f.others[0]] += d1; p[f.others[1]] += d2;
  const n: [number, number, number] = [0, 0, 0]; n[f.axis] = f.sign;
  return { point: p, normal: n, thickness: f.thickness, exact: true };
}

const area = (f: Face) => Object.values(f.size).reduce((p, q) => p * q, 1);
const hasMesh = (n: GeoNode): boolean => n.type === 'mesh' || ('children' in n && n.children.some(hasMesh));

const snap = (v: number, step = 0.5) => Math.round(v / step) * step;

export interface PlaceResult { model: ModelDoc; values: Record<string, number>; group: string; newIds: string[]; message: string }

/** Fügt ein Element an der Trefferstelle ein. Liefert das neue Modell oder eine Fehlermeldung. */
export function placeElement(doc: ModelDoc, values: Record<string, number>, scope: Record<string, number>, hit: DropHit, spec: ElementSpec, standard: HoleStandard = 'M3', profile?: HoleProfile | null): PlaceResult | { error: string } {
  const face = findFace(doc, scope, hit);
  if ('error' in face) return face;
  const ids = new Set([...doc.parameters.map((p) => p.id), ...(doc.derived ?? []).map((d) => d.id)]);
  const base = { hole: 'bohrung', rundloch: 'loch', langloch: 'langloch', tasche: 'tasche', zapfen: 'zapfen' }[spec.kind];
  let k = 1; while ([...ids].some((i) => i.startsWith(`${base}${k}`))) k++;
  const P = `${base}${k}`;
  const holeKind = spec.holeKind ?? 'durchgang';
  const std = spec.standard ?? standard;
  if (!HOLE_STANDARDS.includes(std)) return { error: `Unbekannte Schraubengröße ${std}` };
  const kindName = spec.kind === 'hole' ? { durchgang: 'Durchgangsbohrung', kernloch: 'Kernloch', senkkopf: 'Senkbohrung', zylinderkopf: 'Zylinderkopf-Senkung', mutter: 'Muttertasche', einschmelz: 'Einschmelzmutter' }[holeKind] + ` ${std}` : { rundloch: 'Rundes Loch', langloch: 'Langloch', tasche: 'Rechtecktasche', zapfen: 'Zapfen' }[spec.kind];
  const group = `${kindName} ${k}`;
  const params: Param[] = [];
  const add = (p: Omit<Param, 'source' | 'group'>) => { params.push({ ...p, min: inlineDerived(p.min, doc), max: inlineDerived(p.max, doc), source: 'angegeben', group }); if (p.min === undefined) delete params[params.length - 1].min; if (p.max === undefined) delete params[params.length - 1].max; return p.id; };

  const others = ([0, 1, 2] as Axis[]).filter((a) => a !== face.axis);
  const isMesh = face.owner === 'mesh';
  // Platzbedarf des Elements (Radius) für die Grenzen
  const spec0 = HOLE_TABLE[std];
  const normD = holeDefaultDiameter(std, holeKind, profile);
  const maxD0 = holeMaxDiameter(std, holeKind);
  if (spec.kind === 'hole' && spec.diameter !== undefined && (!(spec.diameter > 0) || (maxD0 !== undefined && spec.diameter > maxD0))) {
    return { error: maxD0 !== undefined ? `Der Bohrungsdurchmesser muss zwischen 0,5 und ${formatGermanNumber(maxD0, 1)} mm liegen, damit der Kopf bzw. die Mutter größer bleibt.` : 'Der Bohrungsdurchmesser muss größer als 0 sein.' };
  }
  const holeD = spec.diameter ?? normD;
  const footprint = spec.kind === 'hole'
    ? Math.max(holeD, ({ durchgang: 0, kernloch: 0, senkkopf: spec0.csHead, zylinderkopf: spec0.cbHead, mutter: (spec0.nutFlats + 0.3) * 1.155, einschmelz: 0 }[holeKind])) / 2
    : spec.kind === 'rundloch' ? 2.5 : spec.kind === 'zapfen' ? 3 : spec.kind === 'langloch' ? 5 : 7.5;

  // Position: Abstand von der Flächenmitte (bzw. absolut auf Netzen)
  const posIds: Record<number, string> = {};
  for (const a of others) {
    let off = hit.exact ? Math.round((hit.point[a] - face.center[a]) * 1000) / 1000 + 0 : snap(hit.point[a] - face.center[a]) + 0; // + 0: keine -0
    if (!hit.exact && Math.abs(hit.point[a] - face.center[a]) < 1.5 && !isMesh) off = 0; // rastet auf der Mittellinie ein
    const id = `${P}${AXU[a]}`;
    const lim = isMesh ? undefined : `${face.sizeExpr[a]} / 2 - ${fmtNum(footprint)}`;
    posIds[a] = add({ id, label: isMesh ? `Position ${AXU[a]}` : `Abstand ${AXU[a]} von Flächenmitte`, unit: 'mm', value: off, step: 0.5, ...(lim ? { min: `-(${lim})`, max: lim } : {}) });
  }
  const at = (a: Axis) => (isMesh ? posIds[a] : sum(face.centerExpr[a], posIds[a]));
  const s = face.sign;
  const dirName = `${s < 0 ? '-' : ''}${AX[face.axis]}` as HoleDirection;
  const plane = face.planeExpr;
  // Materialstärke: Formel, wenn der Raycast zur Dicke des Grundkörpers passt, sonst gemessener Wert
  const measured = hit.thickness && hit.thickness > 0.05 ? hit.thickness : face.thickness ?? 5;
  const thickExpr = face.thicknessExpr && face.thickness !== undefined && Math.abs(face.thickness - measured) < 0.05 ? face.thicknessExpr : undefined;
  const throughDepth = (): string => {
    if (thickExpr) return `${thickExpr} + 0.2`;
    const id = add({ id: `${P}Tiefe`, label: 'Bohrtiefe (Materialstärke)', unit: 'mm', value: Math.round(measured * 100) / 100, min: 0.5, step: 0.5, hint: 'Gemessen an der Ablagestelle' });
    return `${id} + 0.2`;
  };

  // Mittelpunkt auf der Fläche als Vec3-Ausdrücke
  const centerOn = (along = '0'): [string, string, string] => {
    const c = ['0', '0', '0'] as [string, string, string];
    for (const a of others) c[a] = at(a);
    c[face.axis] = along === '0' ? plane : `${ex(plane)} + ${s < 0 ? '-' : ''}${ex(along)}`;
    return c;
  };
  // Lokales System (Fläche bei z = 0, Material bei z < 0) auf die Fläche drehen
  const orient: Record<HoleDirection, [number, number, number]> = { z: [0, 0, 0], '-z': [180, 0, 0], x: [0, 90, 0], '-x': [0, -90, 0], y: [-90, 0, 0], '-y': [90, 0, 0] };
  const place = (local: GeoNode, angleId?: string): GeoNode => {
    let n: GeoNode = local;
    if (angleId) n = { type: 'rotate', angles: [0, 0, angleId], children: [n] };
    const o = orient[dirName];
    if (o.some((x) => x !== 0)) n = { type: 'rotate', angles: o, children: [n] };
    return { type: 'translate', offset: centerOn(), children: [n], label: group };
  };

  let node: GeoNode;
  let additive = false;
  switch (spec.kind) {
    case 'hole': {
      let depth: string;
      if (holeKind === 'einschmelz' && measured < spec0.insertL + 0.4) return { error: `Hier ist das Material nur ${formatGermanNumber(measured, 1)} mm stark. Eine Einschmelzmutter ${std} braucht mindestens ${formatGermanNumber(spec0.insertL + 0.4, 1)} mm.` };
      if (holeKind === 'einschmelz' || holeKind === 'kernloch') {
        const def = holeKind === 'einschmelz' ? spec0.insertL + 0.5 : Math.min(10, measured);
        const id = add({ id: `${P}Tiefe`, label: holeKind === 'einschmelz' ? 'Bohrtiefe (Einsatz + Zugabe)' : 'Bohrtiefe', unit: 'mm', value: Math.round(Math.min(def, measured) * 10) / 10, min: holeKind === 'einschmelz' ? spec0.insertL : 1, step: 0.5, ...(thickExpr ? { max: thickExpr } : {}) });
        depth = id;
      } else depth = throughDepth();
      const dLabel = holeKind === 'kernloch' ? 'Kernlochdurchmesser' : holeKind === 'einschmelz' ? 'Bohrung für den Einsatz' : 'Bohrungsdurchmesser';
      const dId = add({ id: `${P}D`, label: dLabel, unit: 'mm', value: Math.round(holeD * 100) / 100, min: 0.5, step: 0.1, ...(maxD0 !== undefined ? { max: Math.round(maxD0 * 100) / 100 } : {}), hint: `Norm ${std}: ${formatGermanNumber(normD, 1)} mm` });
      node = { type: 'hole', standard: std, kind: holeKind, depth, center: centerOn(), direction: dirName, diameter: dId, label: group };
      break;
    }
    case 'rundloch': {
      const d = add({ id: `${P}D`, label: 'Durchmesser', unit: 'mm', value: 5, min: 0.5, step: 0.1 });
      const depth = throughDepth();
      node = place({ type: 'cylinder', diameter: d, height: `${depth} + 1`, center: [0, 0, `(1 - (${depth})) / 2`] });
      break;
    }
    case 'langloch': {
      const L = add({ id: `${P}Laenge`, label: 'Länge (gesamt)', unit: 'mm', value: 12, min: `${P}Breite + 0.1`, step: 0.5 });
      const B = add({ id: `${P}Breite`, label: 'Breite', unit: 'mm', value: std ? spec0.clearance : 4, min: 0.5, max: `${P}Laenge - 0.1`, step: 0.1 });
      const w = add({ id: `${P}Winkel`, label: 'Winkel', unit: '°', value: 0, min: -180, max: 180, step: 15 });
      const depth = throughDepth();
      const cyl = (sx: string): GeoNode => ({ type: 'cylinder', diameter: B, height: `${depth} + 1`, center: [sx, 0, `(1 - (${depth})) / 2`] });
      node = place({ type: 'hull', children: [cyl(`(${L} - ${B}) / 2`), cyl(`-(${L} - ${B}) / 2`)] }, w);
      break;
    }
    case 'tasche': {
      const L = add({ id: `${P}Laenge`, label: 'Länge', unit: 'mm', value: 15, min: 1, step: 0.5 });
      const W = add({ id: `${P}Breite`, label: 'Breite', unit: 'mm', value: 10, min: 1, step: 0.5 });
      const maxD = thickExpr ? `${thickExpr} - 0.4` : fmtNum(Math.max(0.6, measured - 0.4));
      const D = add({ id: `${P}Tiefe`, label: 'Tiefe', unit: 'mm', value: Math.round(Math.min(2, measured * 0.5) * 10) / 10, min: 0.2, max: maxD, step: 0.2 });
      const r = add({ id: `${P}Radius`, label: 'Eckenradius', unit: 'mm', value: 1, min: 0, max: `min(${P}Laenge, ${P}Breite) / 2 - 0.1`, step: 0.5 });
      const w = add({ id: `${P}Winkel`, label: 'Winkel', unit: '°', value: 0, min: -180, max: 180, step: 15 });
      node = place({ type: 'box', size: [L, W, `${D} + 1`], center: [0, 0, `(1 - ${D}) / 2`], rounding: `max(${r}, 0.001)` }, w);
      break;
    }
    case 'zapfen': {
      additive = true;
      const d = add({ id: `${P}D`, label: 'Durchmesser', unit: 'mm', value: 6, min: 1, step: 0.5 });
      const h = add({ id: `${P}Hoehe`, label: 'Höhe', unit: 'mm', value: 5, min: 0.5, step: 0.5 });
      node = place({ type: 'cylinder', diameter: d, height: `${h} + 0.01`, center: [0, 0, `(${h} - 0.01) / 2`] });
      break;
    }
  }

  // Anordnung: eine Gruppe mit gemeinsamen Maßen (UX-025)
  const ar = spec.arrange;
  let arrText = '';
  if (ar && ar.kind !== 'single') {
    const ai = others.find((a) => AXU[a] === ar.axis) ?? others[0];
    const bi = others.find((a) => a !== ai)!;
    if (ar.kind === 'mirror') {
      const pid = posIds[ai];
      const p = params.find((x) => x.id === pid)!;
      if (Math.abs(p.value) < 1e-9) p.value = Math.max(1, snap(isMesh ? 10 : face.size[ai] / 4));
      p.label = `Abstand ${AXU[ai]} von der Mitte (gespiegelt)`;
      const mirrored = JSON.parse(JSON.stringify(node).replace(new RegExp(`\\b${pid}\\b`, 'g'), `(-${pid})`)) as GeoNode;
      node = { type: 'union', children: [node, mirrored], label: group };
      arrText = `, gespiegelt in ${AXU[ai]}`;
    } else {
      const n1 = Math.max(1, Math.round(ar.n1 ?? 4)), p1 = ar.pitch1 ?? 10;
      const c1 = add({ id: `${P}Anzahl${AXU[ai]}`, label: ar.kind === 'row' ? 'Anzahl' : `Anzahl in ${AXU[ai]}`, unit: '', value: n1, min: 1, max: 50, step: 1, integer: true });
      const s1 = add({ id: `${P}Abstand${AXU[ai]}`, label: `Abstand in ${AXU[ai]}`, unit: 'mm', value: p1, min: 0.5, step: 0.5 });
      const step: [Value, Value, Value] = [0, 0, 0]; step[ai] = s1;
      const shift: [Value, Value, Value] = [0, 0, 0]; shift[ai] = `-(${c1} - 1) * ${s1} / 2`;
      let pat: GeoNode = { type: 'pattern', count: c1, step, children: [], label: group };
      if (ar.kind === 'grid') {
        const n2 = Math.max(1, Math.round(ar.n2 ?? 2)), p2 = ar.pitch2 ?? p1;
        const c2 = add({ id: `${P}Anzahl${AXU[bi]}`, label: `Anzahl in ${AXU[bi]}`, unit: '', value: n2, min: 1, max: 50, step: 1, integer: true });
        const s2 = add({ id: `${P}Abstand${AXU[bi]}`, label: `Abstand in ${AXU[bi]}`, unit: 'mm', value: p2, min: 0.5, step: 0.5 });
        const step2: [Value, Value, Value] = [0, 0, 0]; step2[bi] = s2;
        shift[bi] = `-(${c2} - 1) * ${s2} / 2`;
        pat = { ...pat, count2: c2, step2 } as GeoNode;
        arrText = `, Raster ${n1} × ${n2}`;
      } else arrText = `, Reihe mit ${n1} in ${AXU[ai]}`;
      (pat as { children: GeoNode[] }).children = [{ type: 'translate', offset: shift, children: [node] }];
      node = pat;
    }
  }

  const g = doc.geometry;
  let geometry: GeoNode;
  if (additive) geometry = g.type === 'union' ? { ...g, children: [...g.children, node] } : { type: 'union', children: [g, node] };
  else geometry = g.type === 'subtract' ? { ...g, children: [...g.children, node] } : { type: 'subtract', children: [g, node] };
  const model: ModelDoc = { ...doc, parameters: [...doc.parameters, ...params], geometry };
  const errs = validateModelDoc(model);
  if (errs.length) return { error: `Element konnte nicht eingefügt werden: ${errs[0]}` };
  const nv = { ...values, ...Object.fromEntries(params.map((p) => [p.id, p.value])) };
  const where = isMesh ? 'mit festen Koordinaten (importiertes Netz)' : `auf ${face.label ? `„${face.label}“` : 'der Fläche'}, ${others.map((a) => `${AXU[a]} ${formatGermanNumber(nv[posIds[a]], 1)}`).join(' / ')} mm von der Mitte`;
  return { model, values: nv, group, newIds: params.map((p) => p.id), message: `${group} ${where}${arrText}` };
}

/** Gruppen, die per Drag & Drop entstanden sind (Knoten mit gleichem label direkt unter der Wurzel). */
export function elementGroups(doc: ModelDoc): Set<string> {
  const g = doc.geometry;
  const out = new Set<string>();
  const scan = (n: GeoNode) => { if ((n.type === 'subtract' || n.type === 'union') && n.children.length > 1) { n.children.slice(1).forEach((c) => { if (c.label && doc.parameters.some((p) => p.group === c.label)) out.add(c.label); }); scan(n.children[0]); } };
  scan(g);
  return out;
}

/** Entfernt ein per Drag & Drop eingefügtes Element samt Parametern. */
export function removeElement(doc: ModelDoc, group: string): ModelDoc {
  const strip = (n: GeoNode): GeoNode => {
    if ((n.type === 'subtract' || n.type === 'union') && n.children.length > 1) {
      const [first, ...rest] = n.children;
      const kept = rest.filter((c) => c.label !== group);
      const head = strip(first);
      return kept.length ? { ...n, children: [head, ...kept] } : head;
    }
    return n;
  };
  return { ...doc, parameters: doc.parameters.filter((p) => p.group !== group), geometry: strip(doc.geometry) };
}
