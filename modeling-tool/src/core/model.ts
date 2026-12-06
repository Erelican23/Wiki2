/**
 * Versioniertes Modellformat "druckteil-modell" v1 und dessen Validierung.
 * Die Beschreibung ist reines JSON; Maße sind Zahlen oder Rechenausdrücke (Strings),
 * die auf Parameter-IDs und abgeleitete Werte verweisen.
 */
import { ExprError, IDENT_RE, RESERVED, exprIdents, parseExpr, type Value } from './expr';

export const MODEL_FORMAT = 'druckteil-modell';
export const MODEL_VERSION = 1;

export type Vec3 = [Value, Value, Value];
export const HOLE_STANDARDS = ['M2', 'M2.5', 'M3', 'M4', 'M5', 'M6', 'M8'] as const;
export const HOLE_KINDS = ['durchgang', 'kernloch', 'senkkopf', 'zylinderkopf', 'mutter', 'einschmelz'] as const;
export const HOLE_DIRECTIONS = ['z', '-z', 'x', '-x', 'y', '-y'] as const;
export type HoleStandard = (typeof HOLE_STANDARDS)[number];
export type HoleKind = (typeof HOLE_KINDS)[number];
export type HoleDirection = (typeof HOLE_DIRECTIONS)[number];

export interface Param {
  id: string;
  label: string;
  unit: string; // "mm", "°" oder "" (z. B. Anzahl)
  value: number;
  min?: Value;
  max?: Value;
  step?: number;
  integer?: boolean;
  /** "angegeben" = aus dem Prompt übernommen, "vorschlag" = von Claude ergänzt */
  source: 'angegeben' | 'vorschlag';
  group?: string;
  hint?: string;
}

export interface Derived {
  id: string;
  expr: string;
  label?: string; // nur mit label wird der Wert in der Oberfläche angezeigt
  unit?: string;
}

export interface Constraint {
  expr: string;
  min?: number;
  max?: number;
  message: string;
}

export type GeoNode =
  | { type: 'box'; size: Vec3; center?: Vec3; rounding?: Value; chamfer?: Value; edges?: 'vertical' | 'all'; label?: string }
  | { type: 'cylinder'; diameter: Value; height: Value; center?: Vec3; axis?: 'x' | 'y' | 'z'; segments?: number; diameterTop?: Value; chamfer?: Value; rounding?: Value; label?: string }
  | { type: 'hull'; children: GeoNode[]; label?: string }
  | { type: 'mesh'; ref: string; scale?: Value; /** Zielgröße X/Y/Z in mm vor der Drehung (statt scale) */ size?: Vec3; rotate?: Vec3; label?: string }
  | { type: 'hole'; standard: HoleStandard; kind: HoleKind; depth: Value; center?: Vec3; direction?: HoleDirection; diameter?: Value; label?: string }
  | { type: 'translate'; offset: Vec3; children: GeoNode[]; label?: string }
  | { type: 'rotate'; angles: Vec3; children: GeoNode[]; label?: string }
  | { type: 'union'; children: GeoNode[]; label?: string }
  /** Lineare Anordnung (Reihe/Raster): Kopien bei i·step (+ j·step2), count/count2 werden gerundet, 1–100 */
  | { type: 'pattern'; count: Value; step: Vec3; count2?: Value; step2?: Vec3; children: GeoNode[]; label?: string }
  | { type: 'subtract'; children: GeoNode[]; label?: string };

export interface ModelDoc {
  format: typeof MODEL_FORMAT;
  version: typeof MODEL_VERSION;
  name: string;
  description?: string;
  parameters: Param[];
  derived?: Derived[];
  constraints?: Constraint[];
  geometry: GeoNode;
}

/** Antwort der Claude-Code-CLI an das Backend. */
export type GenerationResponse =
  | { status: 'modell'; modell: ModelDoc; hinweise?: string[] }
  | { status: 'rueckfrage'; fragen: Frage[]; hinweise?: string[] };

/** Rückfrage: Text oder Text mit Antwortvorschlägen zum Anklicken. */
export type Frage = string | { frage: string; optionen?: string[] };
export const frageText = (f: Frage) => (typeof f === 'string' ? f : f.frage);
export const frageOptionen = (f: Frage) => (typeof f === 'string' ? [] : f.optionen ?? []);

export const MAX_NODES = 400;
export const MAX_DEPTH = 24;
export const MAX_PARAMS = 60;

const NODE_KEYS: Record<string, string[]> = {
  box: ['type', 'size', 'center', 'rounding', 'chamfer', 'edges', 'label'],
  cylinder: ['type', 'diameter', 'height', 'center', 'axis', 'segments', 'diameterTop', 'chamfer', 'rounding', 'label'],
  hull: ['type', 'children', 'label'],
  mesh: ['type', 'ref', 'scale', 'size', 'rotate', 'label'],
  hole: ['type', 'standard', 'kind', 'depth', 'center', 'direction', 'diameter', 'label'],
  translate: ['type', 'offset', 'children', 'label'],
  rotate: ['type', 'angles', 'children', 'label'],
  union: ['type', 'children', 'label'],
  pattern: ['type', 'count', 'step', 'count2', 'step2', 'children', 'label'],
  subtract: ['type', 'children', 'label'],
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Prüft Struktur, IDs, Ausdrücke und Referenzen. Gibt eine Liste deutscher Fehlermeldungen zurück
 * (leer = gültig). Wertebereiche und Geometrie werden erst in evaluateModel geprüft.
 */
export function validateModelDoc(doc: unknown, opts: { meshRefs?: string[] } = {}): string[] {
  const errs: string[] = [];
  if (!isObj(doc)) return ['Modellbeschreibung ist kein JSON-Objekt'];
  if (doc.format !== MODEL_FORMAT) errs.push(`format muss "${MODEL_FORMAT}" sein`);
  if (doc.version !== MODEL_VERSION) errs.push(`version ${String(doc.version)} wird nicht unterstützt (erwartet ${MODEL_VERSION})`);
  if (typeof doc.name !== 'string' || !doc.name.trim()) errs.push('name fehlt');

  const known = new Set<string>();
  const addId = (id: unknown, where: string) => {
    if (typeof id !== 'string' || !IDENT_RE.test(id)) { errs.push(`${where}: ungültige ID ${JSON.stringify(id)} (nur Buchstaben, Ziffern, _)`); return; }
    if (RESERVED.has(id)) errs.push(`${where}: ID "${id}" ist reserviert`);
    if (known.has(id)) errs.push(`${where}: ID "${id}" ist doppelt vergeben`);
    known.add(id);
  };

  const checkExpr = (v: unknown, where: string, allowed: Set<string>) => {
    if (typeof v === 'number') { if (!Number.isFinite(v)) errs.push(`${where}: keine endliche Zahl`); return; }
    if (typeof v !== 'string') { errs.push(`${where}: Zahl oder Ausdruck erwartet`); return; }
    try {
      for (const id of exprIdents(parseExpr(v))) if (!allowed.has(id)) errs.push(`${where}: unbekannter Bezeichner "${id}" in "${v}"`);
    } catch (e) { errs.push(`${where}: ${(e as Error).message}`); }
  };

  // Parameter
  const params = doc.parameters;
  if (!Array.isArray(params)) errs.push('parameters muss eine Liste sein');
  else {
    if (params.length > MAX_PARAMS) errs.push(`zu viele Parameter (max. ${MAX_PARAMS})`);
    params.forEach((p, i) => {
      const w = `parameters[${i}]`;
      if (!isObj(p)) { errs.push(`${w}: Objekt erwartet`); return; }
      addId(p.id, w);
      if (typeof p.label !== 'string' || !p.label.trim()) errs.push(`${w} (${String(p.id)}): label fehlt`);
      if (typeof p.unit !== 'string') errs.push(`${w} (${String(p.id)}): unit fehlt`);
      if (typeof p.value !== 'number' || !Number.isFinite(p.value)) errs.push(`${w} (${String(p.id)}): value muss eine Zahl sein`);
      if (p.source !== 'angegeben' && p.source !== 'vorschlag') errs.push(`${w} (${String(p.id)}): source muss "angegeben" oder "vorschlag" sein`);
      if (p.step !== undefined && (typeof p.step !== 'number' || !(p.step > 0))) errs.push(`${w}: step muss > 0 sein`);
    });
  }
  const paramIds = new Set(known);
  // min/max dürfen auf andere Parameter verweisen
  if (Array.isArray(params)) params.forEach((p, i) => {
    if (!isObj(p)) return;
    const others = new Set([...paramIds].filter((x) => x !== p.id));
    if (p.min !== undefined) checkExpr(p.min, `parameters[${i}].min`, others);
    if (p.max !== undefined) checkExpr(p.max, `parameters[${i}].max`, others);
  });

  // Abgeleitete Werte (Reihenfolge beliebig, aber ohne Zyklen)
  const derived = doc.derived ?? [];
  if (!Array.isArray(derived)) errs.push('derived muss eine Liste sein');
  else {
    derived.forEach((d, i) => { if (isObj(d)) addId(d.id, `derived[${i}]`); else errs.push(`derived[${i}]: Objekt erwartet`); });
    derived.forEach((d, i) => { if (isObj(d)) checkExpr(d.expr, `derived[${i}] (${String(d.id)})`, known); });
    if (!errs.length) {
      try { derivedOrder(derived as Derived[]); } catch (e) { errs.push((e as Error).message); }
    }
  }

  const constraints = doc.constraints ?? [];
  if (!Array.isArray(constraints)) errs.push('constraints muss eine Liste sein');
  else constraints.forEach((c, i) => {
    if (!isObj(c)) { errs.push(`constraints[${i}]: Objekt erwartet`); return; }
    checkExpr(c.expr, `constraints[${i}]`, known);
    if (typeof c.message !== 'string') errs.push(`constraints[${i}]: message fehlt`);
    if (c.min === undefined && c.max === undefined) errs.push(`constraints[${i}]: min oder max angeben`);
  });

  // Geometriebaum
  let count = 0;
  const vec = (v: unknown, w: string) => {
    if (!Array.isArray(v) || v.length !== 3) { errs.push(`${w}: Liste mit 3 Werten erwartet`); return; }
    v.forEach((x, j) => checkExpr(x, `${w}[${j}]`, known));
  };
  const walk = (n: unknown, w: string, depth: number) => {
    if (++count > MAX_NODES) { if (count === MAX_NODES + 1) errs.push(`Geometrie hat zu viele Knoten (max. ${MAX_NODES})`); return; }
    if (depth > MAX_DEPTH) { errs.push(`${w}: Verschachtelung zu tief`); return; }
    if (!isObj(n)) { errs.push(`${w}: Objekt erwartet`); return; }
    const t = n.type;
    if (typeof t !== 'string' || !(t in NODE_KEYS)) { errs.push(`${w}: unbekannter Knotentyp ${JSON.stringify(t)} (erlaubt: ${Object.keys(NODE_KEYS).join(', ')})`); return; }
    for (const k of Object.keys(n)) if (!NODE_KEYS[t].includes(k)) errs.push(`${w} (${t}): unbekanntes Feld "${k}"`);
    if (n.label !== undefined && typeof n.label !== 'string') errs.push(`${w}: label muss Text sein`);
    if (n.center !== undefined) vec(n.center, `${w}.center`);
    switch (t) {
      case 'box':
        vec(n.size, `${w}.size`);
        if (n.rounding !== undefined) checkExpr(n.rounding, `${w}.rounding`, known);
        if (n.chamfer !== undefined) checkExpr(n.chamfer, `${w}.chamfer`, known);
        if (n.rounding !== undefined && n.chamfer !== undefined) errs.push(`${w} (box): rounding und chamfer nicht gleichzeitig`);
        if (n.edges !== undefined && !['vertical', 'all'].includes(n.edges as string)) errs.push(`${w}.edges muss "vertical" oder "all" sein`);
        break;
      case 'mesh':
        if (typeof n.ref !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(n.ref)) errs.push(`${w}.ref muss die Kennung eines importierten Netzes sein`);
        else if (opts.meshRefs && !opts.meshRefs.includes(n.ref)) errs.push(`${w}.ref "${n.ref}" ist kein importiertes Netz (vorhanden: ${opts.meshRefs.join(', ') || 'keins'})`);
        if (n.scale !== undefined) checkExpr(n.scale, `${w}.scale`, known);
        if (n.size !== undefined) vec(n.size, `${w}.size`);
        if (n.scale !== undefined && n.size !== undefined) errs.push(`${w} (mesh): scale und size nicht gleichzeitig`);
        if (n.rotate !== undefined) vec(n.rotate, `${w}.rotate`);
        break;
      case 'hole':
        if (!HOLE_STANDARDS.includes(n.standard as HoleStandard)) errs.push(`${w}.standard muss eines von ${HOLE_STANDARDS.join(', ')} sein`);
        if (!HOLE_KINDS.includes(n.kind as HoleKind)) errs.push(`${w}.kind muss eines von ${HOLE_KINDS.join(', ')} sein`);
        if (n.direction !== undefined && !HOLE_DIRECTIONS.includes(n.direction as HoleDirection)) errs.push(`${w}.direction muss eines von ${HOLE_DIRECTIONS.join(', ')} sein`);
        checkExpr(n.depth, `${w}.depth`, known);
        if (n.diameter !== undefined) checkExpr(n.diameter, `${w}.diameter`, known);
        break;
      case 'cylinder':
        checkExpr(n.diameter, `${w}.diameter`, known);
        checkExpr(n.height, `${w}.height`, known);
        for (const k of ['diameterTop', 'chamfer', 'rounding'] as const) if (n[k] !== undefined) checkExpr(n[k], `${w}.${k}`, known);
        if ([n.diameterTop, n.chamfer, n.rounding].filter((x) => x !== undefined).length > 1) errs.push(`${w} (cylinder): diameterTop, chamfer und rounding schließen sich gegenseitig aus`);
        if (n.axis !== undefined && !['x', 'y', 'z'].includes(n.axis as string)) errs.push(`${w}.axis muss x, y oder z sein`);
        if (n.segments !== undefined && !(Number.isInteger(n.segments) && (n.segments as number) >= 8 && (n.segments as number) <= 256)) errs.push(`${w}.segments muss eine ganze Zahl von 8 bis 256 sein`);
        break;
      case 'translate': vec(n.offset, `${w}.offset`); break;
      case 'rotate': vec(n.angles, `${w}.angles`); break;
      case 'pattern':
        checkExpr(n.count, `${w}.count`, known); vec(n.step, `${w}.step`);
        if ((n.count2 === undefined) !== (n.step2 === undefined)) errs.push(`${w} (pattern): count2 und step2 nur zusammen`);
        if (n.count2 !== undefined) { checkExpr(n.count2, `${w}.count2`, known); vec(n.step2, `${w}.step2`); }
        break;
    }
    if (['translate', 'rotate', 'union', 'subtract', 'hull', 'pattern'].includes(t)) {
      const ch = n.children;
      if (!Array.isArray(ch) || ch.length === 0) { errs.push(`${w} (${t}): children muss eine nicht leere Liste sein`); return; }
      if (t === 'subtract' && ch.length < 2) errs.push(`${w} (subtract): mindestens 2 Kinder nötig (Grundkörper, dann abzuziehende Körper)`);
      ch.forEach((c, j) => walk(c, `${w}.children[${j}]`, depth + 1));
    }
  };
  if (doc.geometry === undefined) errs.push('geometry fehlt');
  else walk(doc.geometry, 'geometry', 0);

  return errs;
}

/** Topologische Reihenfolge der abgeleiteten Werte; wirft bei Zyklen. */
export function derivedOrder(derived: Derived[]): Derived[] {
  const byId = new Map(derived.map((d) => [d.id, d]));
  const deps = new Map(derived.map((d) => [d.id, [...exprIdents(parseExpr(d.expr))].filter((x) => byId.has(x))]));
  const out: Derived[] = [];
  const state = new Map<string, 1 | 2>();
  const visit = (id: string, chain: string[]) => {
    const s = state.get(id);
    if (s === 2) return;
    if (s === 1) throw new ExprError(`Zirkelbezug bei abgeleiteten Werten: ${[...chain, id].join(' → ')}`);
    state.set(id, 1);
    for (const d of deps.get(id)!) visit(d, [...chain, id]);
    state.set(id, 2);
    out.push(byId.get(id)!);
  };
  derived.forEach((d) => visit(d.id, []));
  return out;
}

/** Werte aus dem Formular in eine Kopie des Modells übernehmen (z. B. für Folgeprompts und Speichern). */
export function withValues(doc: ModelDoc, values: Record<string, number>): ModelDoc {
  return {
    ...doc,
    parameters: doc.parameters.map((p) => (p.id in values ? { ...p, value: values[p.id] } : p)),
  };
}

export function defaultValues(doc: ModelDoc): Record<string, number> {
  return Object.fromEntries(doc.parameters.map((p) => [p.id, p.value]));
}

/** Validiert die Antwort der CLI (Hülle + ggf. Modell). */
export function validateResponse(r: unknown, opts: { meshRefs?: string[] } = {}): { ok: true; value: GenerationResponse } | { ok: false; errors: string[] } {
  if (!isObj(r)) return { ok: false, errors: ['Antwort ist kein JSON-Objekt'] };
  if (r.status === 'rueckfrage') {
    const okFrage = (f: unknown) => (typeof f === 'string' && f.trim()) ||
      (isObj(f) && typeof f.frage === 'string' && f.frage.trim() && (f.optionen === undefined || (Array.isArray(f.optionen) && f.optionen.every((o) => typeof o === 'string'))));
    if (!Array.isArray(r.fragen) || r.fragen.length === 0 || !r.fragen.every(okFrage))
      return { ok: false, errors: ['rueckfrage: fragen muss eine nicht leere Liste von Texten oder {frage, optionen} sein'] };
    return { ok: true, value: r as GenerationResponse };
  }
  if (r.status === 'modell') {
    const errors = validateModelDoc(r.modell, opts);
    return errors.length ? { ok: false, errors } : { ok: true, value: r as GenerationResponse };
  }
  return { ok: false, errors: ['status muss "modell" oder "rueckfrage" sein'] };
}
