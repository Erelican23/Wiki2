import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { evalValue, parseExpr, parseGermanNumber, ExprError } from '../src/core/expr';
import { defaultValues, validateModelDoc, validateResponse, withValues, type ModelDoc } from '../src/core/model';
import { evaluateModel, triangulate, type EvalSuccess } from '../src/core/geometry';
import { stlBoundingBox, trianglesToStl } from '../src/core/stl';
import { makeProject, parseProject } from '../src/core/project';

const load = (f: string): ModelDoc => {
  const r = validateResponse(JSON.parse(readFileSync(new URL(`./fixtures/${f}.json`, import.meta.url), 'utf8')));
  if (!r.ok || r.value.status !== 'modell') throw new Error(JSON.stringify(r));
  return r.value.modell;
};
const ok = (r: ReturnType<typeof evaluateModel>): EvalSuccess => { if (!r.ok) throw new Error(r.errors.join('; ')); return r; };
const near = (a: number, b: number, eps = 1e-3) => expect(Math.abs(a - b)).toBeLessThan(eps);

describe('Ausdrücke', () => {
  it('rechnet mit Parametern, Punkt-vor-Strich, Funktionen und deutschen Dezimalzahlen', () => {
    expect(evalValue('bauteilBreite + 2 * spiel', { bauteilBreite: 50, spiel: 0.5 })).toBe(51);
    expect(evalValue('-(a - 1) ^ 2', { a: 3 })).toBe(-4);
    expect(evalValue('max(a, 2,5) / 2', { a: 1 })).toBe(1.25);
    expect(evalValue('0,5 * 4', {})).toBe(2);
  });
  it('lehnt Code, unbekannte Funktionen und Bezeichner ab', () => {
    expect(() => parseExpr('alert(1)')).toThrow(ExprError);
    expect(() => parseExpr('a; b')).toThrow(ExprError);
    expect(() => parseExpr('constructor.constructor')).toThrow(ExprError);
    expect(() => evalValue('constructor', {})).toThrow(ExprError);
    expect(() => evalValue('toString', {})).toThrow(ExprError);
  });
  it('parst deutsche Zahleneingaben', () => {
    expect(parseGermanNumber('0,5')).toBe(0.5);
    expect(parseGermanNumber(' 12.25 ')).toBe(12.25);
    expect(parseGermanNumber('1,2,3')).toBeNaN();
    expect(parseGermanNumber('abc')).toBeNaN();
  });
});

describe('Validierung', () => {
  it('meldet unbekannte Knoten, Felder, Referenzen und Zirkelbezüge', () => {
    const m = load('u-halter');
    const bad = JSON.parse(JSON.stringify(m));
    bad.geometry.children[0].type = 'sphere';
    bad.derived.push({ id: 'x', expr: 'y + 1' }, { id: 'y', expr: 'x + 1' });
    bad.parameters[0].min = 'gibtsNicht';
    const errs = validateModelDoc(bad);
    expect(errs.join('\n')).toMatch(/unbekannter Knotentyp "sphere"/);
    expect(errs.join('\n')).toMatch(/gibtsNicht/);
    const cyc = JSON.parse(JSON.stringify(m));
    cyc.derived.push({ id: 'x', expr: 'y + 1' }, { id: 'y', expr: 'x + 1' });
    expect(validateModelDoc(cyc).join()).toMatch(/Zirkelbezug/);
    const extra = JSON.parse(JSON.stringify(m));
    extra.geometry.children[1].code = 'process.exit()';
    expect(validateModelDoc(extra).join()).toMatch(/unbekanntes Feld "code"/);
  });
  it('akzeptiert Rückfragen', () => {
    const r = validateResponse({ status: 'rueckfrage', fragen: ['Wie hoch sollen die Seitenwände sein?'] });
    expect(r.ok).toBe(true);
  });
});

describe('Abnahme U-Halter (lokale Geometrie)', () => {
  const m = load('u-halter');
  const base = ok(evaluateModel(m, defaultValues(m)));

  it('ist ein zusammenhängender Körper mit erwarteten Außenmaßen', () => {
    // Breite = 51 lichte Weite + 2×3 Wand + 2×12 Laschen = 81; Länge 70; Höhe 3 + 20 = 23
    near(base.bbox.size[0], 81); near(base.bbox.size[1], 70); near(base.bbox.size[2], 23);
    near(base.bbox.min[2], 0);
    expect(base.bodies).toBe(1);
    expect(base.derived.find((d) => d.id === 'lichteWeite')!.value).toBe(51);
  });

  it('Laschen sitzen in der Draufsicht mittig an den beiden 70-mm-Seiten', () => {
    // Querschnitt unterhalb der Laschendicke außerhalb der Wände muss Material enthalten
    const tris = triangulate(base.geom);
    let left = false, right = false;
    for (let i = 0; i < tris.length; i += 3) {
      const [x, y] = [tris[i], tris[i + 1]];
      if (x < -28.5 - 1 && Math.abs(y) <= 8 + 1e-6) left = true;
      if (x > 28.5 + 1 && Math.abs(y) <= 8 + 1e-6) right = true;
      if (Math.abs(x) > 28.5 + 0.01) expect(Math.abs(y)).toBeLessThanOrEqual(8 + 1e-6); // Laschen nur mittig (16 mm breit)
    }
    expect(left && right).toBe(true);
  });

  it('Spiel 0,8 → lichte Weite 51,6 mm, Wand bleibt 3 mm, Laschen verbunden', () => {
    const r = ok(evaluateModel(m, { ...defaultValues(m), spiel: 0.8 }));
    expect(r.derived.find((d) => d.id === 'lichteWeite')!.value).toBeCloseTo(51.6, 9);
    near(r.scope.aussenBreite - r.scope.lichteWeite, 6);
    near(r.bbox.size[0], 81.6);
    expect(r.bodies).toBe(1);
  });

  it('erkennt abgelöste Laschen als getrennte Teile', () => {
    const bad = JSON.parse(JSON.stringify(m)) as ModelDoc;
    bad.derived!.find((d) => d.id === 'laschenMitteX')!.expr = 'aussenBreite / 2 + laschenAusladung / 2 + 2';
    const r = ok(evaluateModel(bad, defaultValues(bad)));
    expect(r.bodies).toBe(3);
    expect(r.warnings.join()).toMatch(/3 getrennten Teilen/);
  });

  it('erkennt bündig angesetzte Laschen ohne Überlappung als verbunden', () => {
    const flush = JSON.parse(JSON.stringify(m));
    const u = flush.geometry.children[0].children;
    u[1].size[0] = 'laschenAusladung'; u[1].center[0] = '-laschenMitteX';
    u[2].size[0] = 'laschenAusladung'; u[2].center[0] = 'laschenMitteX';
    expect(ok(evaluateModel(flush, defaultValues(flush))).bodies).toBe(1);
  });

  it('ungültige Maße liefern konkrete Gründe', () => {
    const r = evaluateModel(m, { ...defaultValues(m), lochDurchmesser: 15 });
    expect(r.ok).toBe(false);
    expect((r as { errors: string[] }).errors.join()).toMatch(/Bohrung ist zu groß/);
    const r2 = evaluateModel(m, { ...defaultValues(m), wandstaerke: 0.2 });
    expect((r2 as { errors: string[] }).errors.join()).toMatch(/Wandstärke: mindestens 1 mm/);
  });

  it('Langloch-Folgemodell: Spiel und Lochbreite erhalten, Langlochlänge neu', () => {
    const s = load('u-halter-langloch');
    const v = defaultValues(s);
    expect(v.spiel).toBe(0.8);
    expect(v.lochBreite).toBe(4);
    expect(s.parameters.find((p) => p.id === 'langlochLaenge')!.value).toBe(8);
    const r = ok(evaluateModel(s, v));
    expect(r.bodies).toBe(1);
    near(r.bbox.size[0], 81.6);
    const r2 = ok(evaluateModel(s, { ...v, langlochLaenge: 12 }));
    expect(r2.bodies).toBe(1);
    expect(evaluateModel(s, { ...v, langlochLaenge: 15 }).ok).toBe(false); // zu lang für 16-mm-Lasche
  });

  it('STL hat dieselben Maße (mm) wie die Vorschau', () => {
    const bb = stlBoundingBox(trianglesToStl(triangulate(base.geom)));
    for (let i = 0; i < 3; i++) near(bb.size[i], base.bbox.size[i]);
    near(bb.size[0], 81);
  });

  it('Projekt speichern und öffnen stellt Geometrie und Parameter wieder her', () => {
    const values = { ...defaultValues(m), spiel: 0.8, laschenAusladung: 14 };
    const before = ok(evaluateModel(m, values));
    const text = JSON.stringify(makeProject(m, values, ['Prompt']));
    const p = parseProject(text);
    if (!p.ok) throw new Error(p.errors.join());
    expect(p.project.values).toEqual(values);
    const after = ok(evaluateModel(p.project.model, p.project.values));
    expect(after.bbox).toEqual(before.bbox);
    expect(Array.from(triangulate(after.geom))).toEqual(Array.from(triangulate(before.geom)));
  });

  it('withValues schreibt aktuelle Werte in die Beschreibung für Folgeprompts', () => {
    const w = withValues(m, { spiel: 0.8 });
    expect(w.parameters.find((p) => p.id === 'spiel')!.value).toBe(0.8);
    expect(m.parameters.find((p) => p.id === 'spiel')!.value).toBe(0.5);
  });
});

describe('Abstandshalter (anders aufgebautes Bauteil)', () => {
  const m = load('abstandshalter');
  it('liefert eigene Parameter und korrekte Maße', () => {
    expect(m.parameters.map((p) => p.id)).toEqual(['hoehe', 'aussenDurchmesser', 'innenDurchmesser']);
    const r = ok(evaluateModel(m, { hoehe: 15, aussenDurchmesser: 20, innenDurchmesser: 6.5 }));
    near(r.bbox.size[0], 20); near(r.bbox.size[1], 20); near(r.bbox.size[2], 15);
    expect(r.bodies).toBe(1);
    expect(evaluateModel(m, { hoehe: 15, aussenDurchmesser: 8, innenDurchmesser: 7.5 }).ok).toBe(false);
  });
});

describe('3MF-Export', () => {
  it('erzeugt ein gültiges ZIP mit Modell in mm und gleicher Bounding Box', async () => {
    const { trianglesTo3mf, crc32 } = await import('../src/core/threemf');
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    const m = load('u-halter');
    const r = ok(evaluateModel(m, defaultValues(m)));
    const zip = trianglesTo3mf(triangulate(r.geom), 'U-Halter');
    const text = new TextDecoder().decode(zip); // ungepackt gespeichert
    expect(text.startsWith('PK')).toBe(true);
    expect(text).toContain('unit="millimeter"');
    expect(text).toContain('3D/3dmodel.model');
    const xs = [...text.matchAll(/<vertex x="([-0-9.e]+)"/g)].map((m) => Number(m[1]));
    const width = Math.max(...xs) - Math.min(...xs);
    expect(Number(width)).toBeCloseTo(r.bbox.size[0], 2);
  });
});

describe('Vorlagen', () => {
  it('alle Vorlagen sind gültig, berechenbar und zusammenhängend', async () => {
    const t = (await import('../src/templates/templates.json')).default as unknown as { id: string; model: ModelDoc }[];
    expect(t.length).toBeGreaterThanOrEqual(6);
    for (const x of t) {
      expect(validateModelDoc(x.model), x.id).toEqual([]);
      const r = ok(evaluateModel(x.model, defaultValues(x.model)));
      expect(r.bodies, x.id).toBe(1);
      near(r.bbox.min[2], 0);
    }
  });
});

describe('Formen und Normteil-Bohrungen', () => {
  const mk = (geometry: unknown, params: { id: string; value: number }[] = []): ModelDoc => {
    const doc = { format: 'druckteil-modell', version: 1, name: 'T', parameters: params.map((p) => ({ ...p, label: p.id, unit: 'mm', source: 'angegeben' })), geometry };
    const errs = validateModelDoc(doc);
    if (errs.length) throw new Error(errs.join('; '));
    return doc as unknown as ModelDoc;
  };
  const vol = (r: EvalSuccess) => { const t = triangulate(r.geom); let v = 0; for (let i = 0; i < t.length; i += 9) v += (t[i] * (t[i + 4] * t[i + 8] - t[i + 5] * t[i + 7]) - t[i + 1] * (t[i + 3] * t[i + 8] - t[i + 5] * t[i + 6]) + t[i + 2] * (t[i + 3] * t[i + 7] - t[i + 4] * t[i + 6])) / 6; return v; };
  const plate = { type: 'box', size: [30, 30, 10], center: [0, 0, 5] };

  it('gerundete und gefaste Quader behalten ihre Außenmaße und verlieren Volumen', () => {
    for (const extra of [{ rounding: 3 }, { rounding: 2, edges: 'all' }, { chamfer: 2 }, { chamfer: 1.5, edges: 'all' }]) {
      const r = ok(evaluateModel(mk({ ...plate, ...extra }), {}));
      expect(r.bbox.size.map((x) => Math.round(x * 1000) / 1000)).toEqual([30, 30, 10]);
      expect(vol(r)).toBeLessThan(9000 - 5);
      expect(r.bbox.min[2]).toBeCloseTo(0, 6);
    }
    expect(evaluateModel(mk({ ...plate, rounding: 'r' }, [{ id: 'r', value: 15 }]), {}).ok).toBe(false);
  });
  it('lehnt widersprüchliche Formfelder ab', () => {
    expect(validateModelDoc({ format: 'druckteil-modell', version: 1, name: 'T', parameters: [], geometry: { ...plate, rounding: 1, chamfer: 1 } }).join()).toMatch(/nicht gleichzeitig/);
    expect(validateModelDoc({ format: 'druckteil-modell', version: 1, name: 'T', parameters: [], geometry: { type: 'hole', standard: 'M7', kind: 'durchgang', depth: 5 } }).join()).toMatch(/standard/);
  });
  it('Kegel, gefaste Zylinder und Hülle', () => {
    const cone = ok(evaluateModel(mk({ type: 'cylinder', diameter: 20, diameterTop: 10, height: 10, center: [0, 0, 5] }), {}));
    near(cone.bbox.size[0], 20, 0.01);
    const ch = ok(evaluateModel(mk({ type: 'cylinder', diameter: 20, chamfer: 1, height: 10, center: [0, 0, 5] }), {}));
    near(ch.bbox.size[2], 10);
    const hull = ok(evaluateModel(mk({ type: 'hull', children: [{ type: 'cylinder', diameter: 10, height: 4, center: [-20, 0, 2] }, { type: 'cylinder', diameter: 6, height: 4, center: [20, 0, 2] }] }), {}));
    near(hull.bbox.size[0], 48, 0.01);
    expect(hull.bodies).toBe(1);
  });
  it('Normbohrungen erzeugen die Tabellenmaße und bleiben ein Körper', () => {
    const drill = (kind: string, direction?: string) => ok(evaluateModel(mk({ type: 'subtract', children: [plate, { type: 'hole', standard: 'M3', kind, depth: 10, center: direction === '-z' ? [0, 0, 0] : [0, 0, 10], ...(direction ? { direction } : {}) }] }), {}));
    const solid = 9000;
    const through = solid - vol(drill('durchgang'));
    near(through, Math.PI * 1.7 * 1.7 * 10, 3); // Ø 3,4 mm, polygonal leicht kleiner
    expect(solid - vol(drill('kernloch'))).toBeLessThan(through);
    for (const k of ['senkkopf', 'zylinderkopf', 'mutter', 'einschmelz']) {
      const r = drill(k);
      expect(solid - vol(r)).toBeGreaterThan(through);
      expect(r.bodies).toBe(1);
      expect(r.bbox.size.map((x) => Math.round(x))).toEqual([30, 30, 10]);
    }
    // Muttertasche von unten: gleiche Volumenabnahme wie von oben
    near(vol(drill('mutter', '-z')), vol(drill('mutter')), 0.5);
    // Kurze Einschmelzbohrung warnt
    const short = ok(evaluateModel(mk({ type: 'subtract', children: [plate, { type: 'hole', standard: 'M3', kind: 'einschmelz', depth: 4, center: [0, 0, 10] }] }), {}));
    expect(short.warnings.join()).toMatch(/kürzer als die Einschmelzmutter/);
  });
  it('seitliche Bohrung entlang +x', () => {
    const r = ok(evaluateModel(mk({ type: 'subtract', children: [plate, { type: 'hole', standard: 'M4', kind: 'durchgang', depth: 30, center: [15, 0, 5], direction: 'x' }] }), {}));
    near(9000 - vol(r), Math.PI * 2.25 * 2.25 * 30, 6);
  });
});
