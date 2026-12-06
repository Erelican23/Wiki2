import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { evalValue, parseExpr, parseGermanNumber, ExprError } from '../src/core/expr';
import { defaultValues, validateModelDoc, validateResponse, withValues, type ModelDoc } from '../src/core/model';
import { evaluateModel, triangulate, resultTriangles, type EvalSuccess } from '../src/core/geometry';
import { stlBoundingBox, trianglesToStl } from '../src/core/stl';
import { makeProject, parseProject } from '../src/core/project';
import { finishMesh, importModel, meshSizeParams, upgradeImportScale } from '../src/core/importers';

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
    const tris = resultTriangles(base);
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
    const bb = stlBoundingBox(trianglesToStl(resultTriangles(base)));
    for (let i = 0; i < 3; i++) near(bb.size[i], base.bbox.size[i]);
    near(bb.size[0], 81);
  });

  it('Projekt speichern und öffnen stellt Geometrie und Parameter wieder her', () => {
    const values = { ...defaultValues(m), spiel: 0.8, laschenAusladung: 14 };
    const before = ok(evaluateModel(m, values));
    const text = JSON.stringify(makeProject(m, values));
    const p = parseProject(text);
    if (!p.ok) throw new Error(p.errors.join());
    expect(p.project.values).toEqual(values);
    const after = ok(evaluateModel(p.project.model, p.project.values));
    expect(after.bbox).toEqual(before.bbox);
    expect(Array.from(resultTriangles(after))).toEqual(Array.from(resultTriangles(before)));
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
    const zip = trianglesTo3mf(resultTriangles(r), 'U-Halter');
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
  const vol = (r: EvalSuccess) => { const t = resultTriangles(r); let v = 0; for (let i = 0; i < t.length; i += 9) v += (t[i] * (t[i + 4] * t[i + 8] - t[i + 5] * t[i + 7]) - t[i + 1] * (t[i + 3] * t[i + 8] - t[i + 5] * t[i + 6]) + t[i + 2] * (t[i + 3] * t[i + 7] - t[i + 4] * t[i + 6])) / 6; return v; };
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

describe('Bohrungsmaße aus einer Quelle (UX-068)', async () => {
  const { holeDefaultDiameter, applyHoleProfile } = await import('../src/core/holes');
  it('Zugabe aus dem Profil, sonst ISO', () => {
    expect(holeDefaultDiameter('M3', 'durchgang', { screw: 0.3 })).toBe(3.3);
    expect(holeDefaultDiameter('M3', 'durchgang', { screw: 0.15 })).toBe(3.15);
    expect(holeDefaultDiameter('M3', 'durchgang')).toBe(3.4);
    expect(holeDefaultDiameter('M3', 'kernloch', { screw: 0.3 })).toBe(2.6);
  });
  it('Claude-Bohrungen ohne eigenen Durchmesser bekommen den Profilwert', () => {
    const d = applyHoleProfile({ geometry: { type: 'subtract', children: [{ type: 'box', size: [1, 1, 1] }, { type: 'hole', standard: 'M3', kind: 'senkkopf', depth: 3, center: [0, 0, 0] }, { type: 'hole', standard: 'M3', kind: 'durchgang', depth: 3, center: [0, 0, 0], diameter: 3.6 }] } } as unknown as ModelDoc, { screw: 0.2 });
    const ch = (d.geometry as unknown as { children: { diameter?: number }[] }).children;
    expect(ch[1].diameter).toBe(3.2);
    expect(ch[2].diameter).toBe(3.6);
  });
});

describe('Drag & Drop von Elementen', async () => {
  const { placeElement, PALETTE } = await import('../src/core/place');
  const tpl = (await import('../src/templates/templates.json')).default as unknown as { id: string; model: ModelDoc }[];
  const plate = tpl.find((t) => t.id === 'montageplatte')!.model;
  const vol = (r: EvalSuccess) => { const t = resultTriangles(r); let v = 0; for (let i = 0; i < t.length; i += 9) v += (t[i] * (t[i + 4] * t[i + 8] - t[i + 5] * t[i + 7]) - t[i + 1] * (t[i + 3] * t[i + 8] - t[i + 5] * t[i + 6]) + t[i + 2] * (t[i + 3] * t[i + 7] - t[i + 4] * t[i + 6])) / 6; return v; };
  const v0 = defaultValues(plate);
  const r0 = ok(evaluateModel(plate, v0));

  it('jedes Palettenelement lässt sich auf die Oberseite legen und bleibt ein Körper', () => {
    for (const item of PALETTE) {
      const res = placeElement(plate, v0, r0.scope, { point: [10.3, 0.4, 5], normal: [0, 0, 1], thickness: 5 }, item.spec, 'M4');
      if (item.id === 'einschmelz') { expect('error' in res && res.error).toMatch(/mindestens 8,5 mm/); continue; }
      if ('error' in res) throw new Error(`${item.id}: ${res.error}`);
      const r = ok(evaluateModel(res.model, res.values));
      expect(r.bodies, item.id).toBe(1);
      if (item.id === 'zapfen') { expect(vol(r)).toBeGreaterThan(vol(r0)); near(r.bbox.size[2], 10, 0.02); }
      else expect(vol(r), item.id).toBeLessThan(vol(r0) - 1);
      expect(res.values[`${res.newIds[0]}`]).toBe(10.5); // auf 0,5 mm gerastet
    }
  });
  it('Element wandert mit, wenn sich die Plattendicke ändert (Durchgangsbohrung bleibt durchgehend)', () => {
    const res = placeElement(plate, v0, r0.scope, { point: [0.6, 0, 5], normal: [0, 0, 1], thickness: 5 }, { kind: 'rundloch' });
    if ('error' in res) throw new Error(res.error);
    expect(res.values[res.newIds[0]]).toBe(0); // Mittellinie
    const thick = ok(evaluateModel(res.model, { ...res.values, dicke: 12 }));
    const solid = ok(evaluateModel(plate, { ...v0, dicke: 12 }));
    near(vol(solid) - vol(thick), Math.PI * 2.5 * 2.5 * 12, 6);
  });
  it('Seitenfläche: Bohrung entlang X', () => {
    const res = placeElement(plate, v0, r0.scope, { point: [40, 0, 2.5], normal: [1, 0, 0], thickness: 60 }, { kind: 'hole', holeKind: 'kernloch' }, 'M2');
    if ('error' in res) throw new Error(res.error);
    const r = ok(evaluateModel(res.model, res.values));
    expect(vol(r)).toBeLessThan(vol(r0));
    expect(JSON.stringify(res.model.geometry)).toMatch(/"direction":"x"/);
  });
  it('U-Halter: Bohrung auf dem Boden, dessen Größe von einem abgeleiteten Maß abhängt', () => {
    const u = tpl.find((t) => t.id === 'u-halter')!.model;
    const uv = defaultValues(u);
    const ur = ok(evaluateModel(u, uv));
    const top = ur.bbox.min[2] + uv[Object.keys(uv).find((k) => /boden/i.test(k))!];
    const res = placeElement(u, uv, ur.scope, { point: [0.2, 0.3, top], normal: [0, 0, 1], thickness: top - ur.bbox.min[2] }, { kind: 'hole', holeKind: 'durchgang' }, 'M3');
    if ('error' in res) throw new Error(res.error);
    expect(JSON.stringify(res.model.parameters)).not.toMatch(/lichteWeite/);
    const r = ok(evaluateModel(res.model, res.values));
    expect(r.bodies).toBe(1);
    expect(vol(r)).toBeLessThan(vol(ur) - 1);
    // Grenzen wandern mit dem Spiel mit
    const wide = ok(evaluateModel(res.model, { ...res.values, [Object.keys(uv).find((k) => /spiel/i.test(k))!]: 3 }));
    expect(wide.bodies).toBe(1);
  });
  it('eigener Bohrungsdurchmesser beim Einfügen und danach als Parameter', () => {
    const res = placeElement(plate, v0, r0.scope, { point: [0, 0, 5], normal: [0, 0, 1], thickness: 5 }, { kind: 'hole', holeKind: 'durchgang', diameter: 4 }, 'M3');
    if ('error' in res) throw new Error(res.error);
    const dId = res.newIds.find((i) => i.endsWith('D'))!;
    expect(res.values[dId]).toBe(4);
    const a = ok(evaluateModel(res.model, res.values));
    const b = ok(evaluateModel(res.model, { ...res.values, [dId]: 6 }));
    near(vol(a) - vol(b), Math.PI * (9 - 4) * 5, 3);
    const bad = placeElement(plate, v0, r0.scope, { point: [0, 0, 5], normal: [0, 0, 1], thickness: 5 }, { kind: 'hole', holeKind: 'senkkopf', diameter: 7 }, 'M3');
    expect('error' in bad && bad.error).toMatch(/Bohrungsdurchmesser/);
  });
  it('schräge Flächen und Flächen ohne Grundkörper werden abgelehnt', () => {
    expect('error' in placeElement(plate, v0, r0.scope, { point: [0, 0, 5], normal: [0, 0.6, 0.8] }, { kind: 'rundloch' })).toBe(true);
    expect('error' in placeElement(plate, v0, r0.scope, { point: [0, 0, 7], normal: [0, 0, 1] }, { kind: 'rundloch' })).toBe(true);
  });
  it('importiertes Netz: Platzhalter im Backend, echte Dreiecke im Client, Bohrung mit festen Koordinaten', () => {
    const doc = { format: 'druckteil-modell', version: 1, name: 'Import', parameters: [{ id: 'skalierung', label: 'Skalierung', unit: '%', value: 100, source: 'angegeben' }], geometry: { type: 'mesh', ref: 'import1', scale: 'skalierung / 100' } } as unknown as ModelDoc;
    expect(validateModelDoc(doc, { meshRefs: ['import1'] })).toEqual([]);
    expect(validateModelDoc(doc, { meshRefs: [] }).join()).toMatch(/kein importiertes Netz/);
    const cube = resultTriangles(evaluateModel({ ...doc, geometry: { type: 'box', size: [20, 20, 20] } } as ModelDoc, {}) as EvalSuccess);
    const full = ok(evaluateModel(doc, { skalierung: 50 }, { import1: { triangles: cube } }));
    expect(full.bbox.min[2]).toBeCloseTo(0, 6);
    near(full.bbox.size[0], 10);
    const stand = ok(evaluateModel(doc, { skalierung: 100 }, { import1: { size: [30, 20, 10] } }));
    near(stand.bbox.size[0], 30);
    const v = { skalierung: 100 };
    const r = ok(evaluateModel(doc, v, { import1: { triangles: cube } }));
    const res = placeElement(doc, v, r.scope, { point: [2, 3, 20], normal: [0, 0, 1], thickness: 20 }, { kind: 'hole', holeKind: 'durchgang' }, 'M5');
    if ('error' in res) throw new Error(res.error);
    const r2 = ok(evaluateModel(res.model, res.values, { import1: { triangles: cube } }));
    near(vol(r) - vol(r2), Math.PI * 2.75 * 2.75 * 20, 8);
    expect(res.model.parameters.some((p) => p.label === 'Position X')).toBe(true);
  });
  it('importiertes Netz auf Zielmaße in mm skalieren (auch je Achse) und alte Prozent-Projekte umwandeln', () => {
    const box = resultTriangles(evaluateModel({ format: 'druckteil-modell', version: 1, name: 'B', parameters: [], geometry: { type: 'box', size: [40, 30, 80] } } as unknown as ModelDoc, {}) as EvalSuccess);
    const mesh = finishMesh(box, 'Baum', 'stl');
    const doc = importModel(mesh);
    expect(validateModelDoc(doc, { meshRefs: ['import1'] })).toEqual([]);
    expect(meshSizeParams(doc)).toEqual(['groesseX', 'groesseY', 'groesseZ']);
    const v = defaultValues(doc);
    expect([v.groesseX, v.groesseY, v.groesseZ]).toEqual([40, 30, 80]);
    const tall = ok(evaluateModel(doc, { ...v, groesseX: 60, groesseY: 45, groesseZ: 120 }, { import1: { triangles: mesh.triangles } }));
    near(tall.bbox.size[0], 60); near(tall.bbox.size[1], 45); near(tall.bbox.size[2], 120);
    expect(tall.derived.find((d) => d.id === 'massstabZ')?.value).toBeCloseTo(150, 6);
    const flat = ok(evaluateModel(doc, { ...v, groesseZ: 20 }, { import1: { triangles: mesh.triangles } }));
    near(flat.bbox.size[0], 40); near(flat.bbox.size[2], 20);
    expect(validateModelDoc({ ...doc, geometry: { ...doc.geometry, scale: 2 } as ModelDoc['geometry'] }, { meshRefs: ['import1'] }).join()).toMatch(/nicht gleichzeitig/);
    const old = { ...doc, parameters: [{ id: 'skalierung', label: 'Skalierung', unit: '%', value: 100, source: 'angegeben', group: 'Importiertes Teil' }, ...doc.parameters.slice(3)], derived: [],
      geometry: { type: 'mesh', ref: 'import1', scale: 'skalierung / 100', rotate: ['drehungX', 'drehungY', 'drehungZ'] } } as unknown as ModelDoc;
    const up = upgradeImportScale(old, { skalierung: 150, drehungX: 0, drehungY: 0, drehungZ: 0 }, { import1: mesh.info.size as [number, number, number] })!;
    expect(validateModelDoc(up.doc, { meshRefs: ['import1'] })).toEqual([]);
    expect(up.values.groesseZ).toBeCloseTo(120, 6);
    const r = ok(evaluateModel(up.doc, up.values, { import1: { triangles: mesh.triangles } }));
    near(r.bbox.size[2], 120);
    expect(upgradeImportScale(up.doc, up.values, { import1: [1, 1, 1] })).toBeNull();
  });
  it('Umwandlung alter Prozent-Projekte schreibt auch Grenzen, abgeleitete Werte und Bedingungen von Bohrungen um', () => {
    const box = resultTriangles(evaluateModel({ format: 'druckteil-modell', version: 1, name: 'B', parameters: [], geometry: { type: 'box', size: [40, 30, 80] } } as unknown as ModelDoc, {}) as EvalSuccess);
    const mesh = finishMesh(box, 'Teil', 'stl');
    const old = {
      format: 'druckteil-modell', version: 1, name: 'Object_1',
      parameters: [
        { id: 'skalierung', label: 'Skalierung', unit: '%', value: 100, source: 'angegeben' },
        { id: 'bohrungD', label: 'Bohrungsdurchmesser', unit: 'mm', value: 10, min: 1, max: '30 * skalierung / 100', source: 'angegeben' },
        { id: 'bohrungT', label: 'Tiefe', unit: 'mm', value: 5, min: 0.5, source: 'angegeben' },
      ],
      derived: [{ id: 'rand', expr: '(30 * skalierung / 100 - bohrungD) / 2' }],
      constraints: [{ expr: '80 * skalierung / 100 - bohrungT', min: 0, message: 'Bohrung tiefer als das Teil' }],
      geometry: { type: 'subtract', children: [{ type: 'mesh', ref: 'import1', scale: 'skalierung / 100' }, { type: 'cylinder', diameter: 'bohrungD', height: 'bohrungT' }] },
    } as unknown as ModelDoc;
    const up = upgradeImportScale(old, { skalierung: 120, bohrungD: 34, bohrungT: 5 }, { import1: mesh.info.size as [number, number, number] })!;
    expect(JSON.stringify(up.doc)).not.toMatch(/\bskalierung\b/);
    expect(validateModelDoc(up.doc, { meshRefs: ['import1'] })).toEqual([]);
    const r = ok(evaluateModel(up.doc, up.values, { import1: { triangles: mesh.triangles } }));
    near(r.bbox.size[2], 96);
    // Grenze wächst mit: bei 120 % sind 36 mm erlaubt, bei 100 % nur 30
    expect(evaluateModel(up.doc, { ...up.values, groesseX: 40, groesseY: 30, groesseZ: 80 }, { import1: { triangles: mesh.triangles } }).ok).toBe(false);
  });
});

describe('Import von STL, OBJ und STEP', async () => {
  const imp = await import('../src/core/importers');
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const tdir = new URL('../node_modules/occt-import-js/test/testfiles/', import.meta.url);
  const cubeTris = resultTriangles(evaluateModel({ format: 'druckteil-modell', version: 1, name: 'W', parameters: [], geometry: { type: 'box', size: [20, 10, 6] } } as unknown as ModelDoc, {}) as EvalSuccess);

  it('STL binär und ASCII, mittig auf die Druckplatte, geschlossenes Netz erkannt', () => {
    const bin = imp.finishMesh(imp.parseStl(new Uint8Array(trianglesToStl(cubeTris, 'w')).buffer as ArrayBuffer), 'w', 'stl');
    expect(bin.info.size.map((x) => Math.round(x))).toEqual([20, 10, 6]);
    expect(bin.info.closed).toBe(true);
    let ascii = 'solid w\n';
    for (let i = 0; i < cubeTris.length; i += 9) ascii += `facet normal 0 0 0\nouter loop\n${[0, 3, 6].map((k) => `vertex ${cubeTris[i + k]} ${cubeTris[i + k + 1]} ${cubeTris[i + k + 2] + 50}`).join('\n')}\nendloop\nendfacet\n`;
    const a = imp.finishMesh(imp.parseStl(new TextEncoder().encode(ascii + 'endsolid w').buffer as ArrayBuffer), 'w', 'stl');
    expect(a.info.triangles).toBe(cubeTris.length / 9);
    let minZ = Infinity; for (let i = 2; i < a.triangles.length; i += 3) minZ = Math.min(minZ, a.triangles[i]);
    expect(minZ).toBeCloseTo(0, 5);
  });
  it('offenes Netz wird erkannt, Unsinn abgelehnt', () => {
    const open = imp.finishMesh(cubeTris.slice(0, cubeTris.length - 9), 'o', 'stl');
    expect(open.info.closed).toBe(false);
    expect(open.info.openEdges).toBeGreaterThan(0);
    expect(() => imp.parseStl(new TextEncoder().encode('hallo').buffer as ArrayBuffer)).toThrow(imp.ImportError);
  });
  it('T-Stöße aus Booleschen Operationen gelten nicht als Loch', () => {
    const m = load('u-halter-langloch');
    const t = triangulate(ok(evaluateModel(m, defaultValues(m))).geom);
    expect(imp.finishMesh(t, 'u', 'stl').info.closed).toBe(true);
    expect(imp.finishMesh(t.slice(0, t.length - 9), 'u', 'stl').info.closed).toBe(false);
  });
  it('OBJ mit Vierecken', () => {
    const obj = 'v 0 0 0\nv 10 0 0\nv 10 10 0\nv 0 10 0\nv 0 0 10\nv 10 0 10\nv 10 10 10\nv 0 10 10\nf 1 4 3 2\nf 5 6 7 8\nf 1 2 6 5\nf 2 3 7 6\nf 3 4 8 7\nf 4 1 5 8\n';
    const m = imp.finishMesh(imp.parseObj(obj), 'w', 'obj');
    expect(m.info.triangles).toBe(12);
    expect(m.info.closed).toBe(true);
  });
  it('STEP über OpenCascade (WASM)', async () => {
    const occt = await req('occt-import-js')();
    const res = occt.ReadStepFile(new Uint8Array(readFileSync(new URL('cube-10x10mm/Cube 10x10.stp', tdir))), null);
    const m = imp.finishMesh(imp.occtToTriangles(res), 'Würfel', 'step');
    expect(m.info.size.map((x) => Math.round(x * 100) / 100)).toEqual([10, 10, 10]);
    expect(m.info.closed).toBe(true);
    // Als Modell: Bohrung hinein, ein Körper, Projekt speichern und laden
    const doc = imp.importModel(m);
    const meshes = { import1: { triangles: m.triangles } };
    const r = ok(evaluateModel(doc, defaultValues(doc), meshes));
    expect(r.bodies).toBe(1);
    const { placeElement } = await import('../src/core/place');
    const res2 = placeElement(doc, defaultValues(doc), r.scope, { point: [0, 0, 10], normal: [0, 0, 1], thickness: 10 }, { kind: 'hole', holeKind: 'durchgang' }, 'M3');
    if ('error' in res2) throw new Error(res2.error);
    const r2 = ok(evaluateModel(res2.model, res2.values, meshes));
    expect(r2.bodies).toBe(1);
    const proj = makeProject(res2.model, res2.values, { assets: { import1: imp.encodeMesh(m) } });
    const back = parseProject(JSON.stringify(proj));
    if (!back.ok) throw new Error(back.errors.join());
    const dm = imp.decodeMesh(back.project.assets!.import1);
    expect(Array.from(dm.triangles.slice(0, 9))).toEqual(Array.from(m.triangles.slice(0, 9)));
    expect(parseProject(JSON.stringify({ ...proj, assets: {} })).ok).toBe(false);
  });
});

describe('3MF-Import', async () => {
  const { parse3mf, mergeObjects } = await import('../src/core/threemfImport');
  const { trianglesTo3mf, crc32 } = await import('../src/core/threemf');
  const zlib = await import('node:zlib');
  const enc = new TextEncoder();
  /** ZIP mit Deflate wie bei Bambu/Prusa */
  const zipDeflate = (files: { name: string; text: string }[]) => {
    const parts: Buffer[] = [], central: Buffer[] = []; let off = 0;
    for (const f of files) {
      const raw = Buffer.from(enc.encode(f.text)); const comp = zlib.deflateRawSync(raw); const name = Buffer.from(f.name);
      const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt32LE(crc32(raw), 14); h.writeUInt32LE(comp.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(name.length, 26);
      parts.push(h, name, comp);
      const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(8, 10); c.writeUInt32LE(crc32(raw), 16); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(off, 42);
      central.push(c, name); off += 30 + name.length + comp.length;
    }
    const cd = Buffer.concat(central); const e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
    const b = Buffer.concat([...parts, cd, e]); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
  };
  const cube = (s: number) => `<mesh><vertices>${[[0,0,0],[s,0,0],[s,s,0],[0,s,0],[0,0,s],[s,0,s],[s,s,s],[0,s,s]].map(([x,y,z]) => `<vertex x="${x}" y="${y}" z="${z}"/>`).join('')}</vertices><triangles>${[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]].map(([a,b,c]) => `<triangle v1="${a}" v2="${b}" v3="${c}"/>`).join('')}</triangles></mesh>`;
  const rels = '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>';

  it('eigener 3MF-Export lässt sich wieder einlesen (gespeichert, ohne Kompression)', async () => {
    const tris = resultTriangles(evaluateModel({ format: 'druckteil-modell', version: 1, name: 'W', parameters: [], geometry: { type: 'box', size: [12, 8, 4] } } as unknown as ModelDoc, {}) as EvalSuccess);
    const b = trianglesTo3mf(tris, 'Quader');
    const r = await parse3mf(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
    expect(r.objects).toHaveLength(1);
    expect(r.objects[0].size.map((x) => Math.round(x * 1000) / 1000)).toEqual([12, 8, 4]);
  });
  it('Bambu-Projekt: Komponenten in Unterdatei, Transformationen, Modifier ignoriert, zwei Objekte, Einheit cm', async () => {
    const main = `<?xml version="1.0" encoding="UTF-8"?><model unit="centimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06"><resources>
      <object id="2" type="model"><components><component p:path="/3D/Objects/object_1.model" objectid="1" transform="1 0 0 0 1 0 0 0 1 0 0 0"/><component p:path="/3D/Objects/object_1.model" objectid="5" transform="1 0 0 0 1 0 0 0 1 0.5 0 0"/></components></object>
      <object id="4" type="model"><components><component p:path="/3D/Objects/object_1.model" objectid="3" transform="2 0 0 0 1 0 0 0 1 0 0 0"/></components></object>
      </resources><build><item objectid="2" transform="1 0 0 0 1 0 0 0 1 10 10 0" printable="1"/><item objectid="4" transform="0 1 0 -1 0 0 0 0 1 20 10 0" printable="1"/></build></model>`;
    const sub = `<?xml version="1.0"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1" type="model">${cube(1)}</object><object id="5" type="model">${cube(3)}</object><object id="3" type="model">${cube(1)}</object></resources><build/></model>`;
    const cfg = `<?xml version="1.0"?><config><object id="2"><metadata key="name" value="Halter"/><part id="1" subtype="normal_part"><metadata key="name" value="Körper"/></part><part id="5" subtype="modifier_part"><metadata key="name" value="Infill-Modifier"/></part></object><object id="4"><metadata key="name" value="Leiste"/><part id="3" subtype="normal_part"/></object></config>`;
    const r = await parse3mf(zipDeflate([{ name: '_rels/.rels', text: rels }, { name: '3D/3dmodel.model', text: main }, { name: '3D/Objects/object_1.model', text: sub }, { name: 'Metadata/model_settings.config', text: cfg }]));
    expect(r.objects.map((o) => o.name)).toEqual(['Halter', 'Leiste']);
    expect(r.objects[0].size.map((x) => Math.round(x * 1000) / 1000)).toEqual([10, 10, 10]); // 1 cm, Modifier (3 cm) weg
    expect(r.objects[1].size.map((x) => Math.round(x * 1000) / 1000)).toEqual([10, 20, 10]); // in X gestreckt, dann gedreht
    expect(r.skipped.join()).toMatch(/Infill-Modifier \(Modifier\)/);
    expect(mergeObjects(r.objects).length).toBe((12 + 12) * 9);
  });
  it('PrusaSlicer: Modifier-Volumen als Dreiecksbereich, Stützobjekte (type=support) übersprungen', async () => {
    const two = cube(10).replace('</vertices>', [[0,0,20],[1,0,20],[0,1,20]].map(([x,y,z]) => `<vertex x="${x}" y="${y}" z="${z}"/>`).join('') + '</vertices>').replace('</triangles>', '<triangle v1="8" v2="9" v3="10"/></triangles>');
    const main = `<?xml version="1.0"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1" type="model">${two}</object><object id="2" type="support">${cube(5)}</object></resources><build><item objectid="1"/><item objectid="2"/></build></model>`;
    const cfg = `<?xml version="1.0"?><config><object id="1" instances_count="1"><volume firstid="0" lastid="11"><metadata type="volume" key="name" value="Teil"/></volume><volume firstid="12" lastid="12"><metadata type="volume" key="name" value="Mod"/><metadata type="volume" key="modifier" value="1"/></volume></object></config>`;
    const r = await parse3mf(zipDeflate([{ name: '3D/3dmodel.model', text: main }, { name: 'Metadata/Slic3r_PE_model.config', text: cfg }]));
    expect(r.objects).toHaveLength(1);
    expect(r.objects[0].size).toEqual([10, 10, 10]);
    expect(r.skipped.join()).toMatch(/Mod \(Modifier\).*support|support.*Mod/);
  });

  /** Würfel mit Kantenlänge s ab Punkt o, Eckpunkt-Index ab base (für mehrere Körper in einem Netz). */
  const cubeAt = (s: number, o: number[], base = 0) => ({
    v: [[0,0,0],[s,0,0],[s,s,0],[0,s,0],[0,0,s],[s,0,s],[s,s,s],[0,s,s]].map(([x,y,z]) => `<vertex x="${x + o[0]}" y="${y + o[1]}" z="${z + o[2]}"/>`).join(''),
    t: [[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]].map(([a,b,c]) => `<triangle v1="${a + base}" v2="${b + base}" v3="${c + base}"/>`).join(''),
  });
  const volume = (t: Float32Array) => { let v = 0; for (let i = 0; i < t.length; i += 9) v += (t[i] * (t[i + 4] * t[i + 8] - t[i + 7] * t[i + 5]) - t[i + 3] * (t[i + 1] * t[i + 8] - t[i + 7] * t[i + 2]) + t[i + 6] * (t[i + 1] * t[i + 5] - t[i + 4] * t[i + 2])) / 6; return v; };
  const bambuNeg = (negOffset: number[], projectSettings?: string, objectMeta = '') => {
    const main = `<?xml version="1.0"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06"><resources>
      <object id="3" type="model"><components><component p:path="/3D/Objects/object_1.model" objectid="1" transform="1 0 0 0 1 0 0 0 1 0 0 0"/><component p:path="/3D/Objects/object_1.model" objectid="2" transform="1 0 0 0 1 0 0 0 1 ${negOffset.join(' ')}"/></components></object>
      </resources><build><item objectid="3" transform="1 0 0 0 1 0 0 0 1 0 0 0" printable="1"/></build></model>`;
    const a = cubeAt(10, [0, 0, 0]), b = cubeAt(4, [0, 0, 0]);
    const sub = `<?xml version="1.0"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1" type="model"><mesh><vertices>${a.v}</vertices><triangles>${a.t}</triangles></mesh></object><object id="2" type="model"><mesh><vertices>${b.v}</vertices><triangles>${b.t}</triangles></mesh></object></resources><build/></model>`;
    const cfg = `<?xml version="1.0"?><config><object id="3"><metadata key="name" value="Box"/>${objectMeta}<part id="1" subtype="normal_part"><metadata key="name" value="Körper"/></part><part id="2" subtype="negative_part"><metadata key="name" value="Loch"/></part></object></config>`;
    const files = [{ name: '_rels/.rels', text: rels }, { name: '3D/3dmodel.model', text: main }, { name: '3D/Objects/object_1.model', text: sub }, { name: 'Metadata/model_settings.config', text: cfg }];
    if (projectSettings) files.push({ name: 'Metadata/project_settings.config', text: projectSettings });
    return parse3mf(zipDeflate(files));
  };
  it('Bambu/Orca: Negativteil im Inneren wird abgezogen (Hohlraum), nicht übersprungen', async () => {
    const r = await bambuNeg([3, 3, 3]);
    expect(r.objects).toHaveLength(1);
    expect(r.objects[0].size.map((x) => Math.round(x * 1000) / 1000)).toEqual([10, 10, 10]);
    expect(volume(r.objects[0].triangles)).toBeCloseTo(1000 - 64, 3);
    expect(r.skipped).toEqual([]);
    expect(r.warnings.join()).toMatch(/Negativvolumen abgezogen \(„Loch“\)/);
    expect(r.warnings.join()).not.toMatch(/Vasenmodus/);
  });
  it('Bambu/Orca: Negativteil an der Kante schneidet eine Ecke weg', async () => {
    const r = await bambuNeg([8, 8, 8]);
    expect(volume(r.objects[0].triangles)).toBeCloseTo(1000 - 8, 3);
  });
  it('Bambu/Orca: Vasenmodus aus project_settings oder pro Objekt erzeugt einen Hinweis', async () => {
    const on = await bambuNeg([3, 3, 3], '{\n    "sparse_infill_density": "0%",\n    "spiral_mode": "1",\n    "wall_loops": "1"\n}');
    expect(on.warnings.join()).toMatch(/Vasenmodus/);
    const off = await bambuNeg([3, 3, 3], '{ "spiral_mode": "0" }');
    expect(off.warnings.join()).not.toMatch(/Vasenmodus/);
    const perObject = await bambuNeg([3, 3, 3], '{ "spiral_mode": "0" }', '<metadata key="spiral_mode" value="1"/>');
    expect(perObject.warnings.join()).toMatch(/Vasenmodus/);
  });
  it('PrusaSlicer: NegativeVolume als Dreiecksbereich wird abgezogen, Vasenmodus erkannt', async () => {
    const a = cubeAt(10, [0, 0, 0]), b = cubeAt(4, [3, 3, 3], 8);
    const main = `<?xml version="1.0"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1" type="model"><mesh><vertices>${a.v}${b.v}</vertices><triangles>${a.t}${b.t}</triangles></mesh></object></resources><build><item objectid="1"/></build></model>`;
    const cfg = `<?xml version="1.0"?><config><object id="1" instances_count="1"><volume firstid="0" lastid="11"><metadata type="volume" key="name" value="Teil"/><metadata type="volume" key="volume_type" value="ModelPart"/></volume><volume firstid="12" lastid="23"><metadata type="volume" key="name" value="Aussparung"/><metadata type="volume" key="volume_type" value="NegativeVolume"/></volume></object></config>`;
    const r = await parse3mf(zipDeflate([{ name: '3D/3dmodel.model', text: main }, { name: 'Metadata/Slic3r_PE_model.config', text: cfg }, { name: 'Metadata/Slic3r_PE.config', text: '; generated by PrusaSlicer\n; spiral_vase = 1\n' }]));
    expect(volume(r.objects[0].triangles)).toBeCloseTo(1000 - 64, 3);
    expect(r.skipped).toEqual([]);
    expect(r.warnings.join()).toMatch(/„Aussparung“/);
    expect(r.warnings.join()).toMatch(/Vasenmodus/);
  });
});

describe('Verlauf und Projektformat v2', async () => {
  const h = await import('../src/core/history');
  const tpl = (await import('../src/templates/templates.json')).default as unknown as { id: string; model: ModelDoc }[];
  const a = tpl[0].model, b = tpl[1].model;
  const snap = (m: ModelDoc, v = defaultValues(m)) => ({ model: m, values: v, locked: [] });
  it('Rückgängig/Wiederholen springt über Markierungen, neue Aktion verwirft Redo', () => {
    let x = h.emptyHistory();
    x = h.pushState(x, { kind: 'template', title: 'A', snap: snap(a) });
    x = h.pushMark(x, { kind: 'note', title: 'Hinweis' });
    x = h.pushState(x, { kind: 'ai', title: 'B', snap: snap(b) });
    expect(h.current(x)!.model).toBe(b);
    x = h.undo(x); expect(h.current(x)!.model).toBe(a);
    x = h.undo(x); expect(h.current(x)).toBeNull();
    expect(h.canUndo(x)).toBe(false);
    x = h.redo(x); x = h.redo(x); expect(h.current(x)!.model).toBe(b);
    x = h.undo(x);
    x = h.pushState(x, { kind: 'edit', title: 'C', snap: snap(a, { ...defaultValues(a), x: 1 }) });
    expect(h.canRedo(x)).toBe(false);
    expect(x.entries.map((e) => e.title)).toEqual(['A', 'Hinweis', 'C']);
  });
  it('schnelle Änderungen am selben Maß werden zusammengefasst, „Zurück zu hier“ verwirft nichts', () => {
    let x = h.pushState(h.emptyHistory(), { kind: 'template', title: 'A', snap: snap(a) });
    x = h.pushState(x, { kind: 'edit', title: 'Länge', paramId: 'l', snap: snap(a) }, { coalesceMs: 1500, now: 1000 });
    x = h.pushState(x, { kind: 'edit', title: 'Länge', paramId: 'l', snap: snap(a) }, { coalesceMs: 1500, now: 1500 });
    x = h.pushState(x, { kind: 'edit', title: 'Breite', paramId: 'b', snap: snap(a) }, { coalesceMs: 1500, now: 1600 });
    expect(x.entries.length).toBe(3);
    const first = x.entries[0].id;
    x = h.restoreTo(x, first);
    expect(x.entries.length).toBe(4);
    expect(x.entries[3].kind).toBe('restore');
  });
  it('Projekt v2 speichert den Verlauf, gleiche Modelle nur einmal; v1 bleibt lesbar', () => {
    let x = h.pushState(h.emptyHistory(), { kind: 'template', title: 'A', snap: snap(a) });
    for (let i = 0; i < 5; i++) x = h.pushState(x, { kind: 'edit', title: `E${i}`, snap: snap(a, { ...defaultValues(a) }) });
    x = h.pushMark(x, { kind: 'export', title: 'An Slicer' });
    const file = makeProject(a, defaultValues(a), { title: 'T', history: x });
    expect(file.timeline!.models.length).toBe(1);
    const back = parseProject(JSON.stringify(file));
    if (!back.ok) throw new Error(back.errors.join());
    expect(back.project.history!.entries.length).toBe(7);
    expect(back.project.history!.cursor).toBe(5);
    expect(back.project.title).toBe('T');
    const v1 = { format: 'druckteil-projekt', version: 1, savedAt: '', model: a, values: defaultValues(a), chat: [] };
    const o = parseProject(JSON.stringify(v1));
    expect(o.ok && o.project.history).toBeNull();
  });
});

describe('Neuteil-Erkennung', async () => {
  const { looksLikeNewPart } = await import('../src/core/intent');
  const tpl = (await import('../src/templates/templates.json')).default as unknown as { id: string; model: ModelDoc }[];
  const u = tpl.find((t) => t.id === 'u-halter')!.model;
  it('erkennt klare neue Teile und lässt Änderungen durch', () => {
    for (const t of ['Abstandshülse 10 mm hoch, Ø 12 mm, Bohrung M5', 'Erstelle einen Winkel 40 × 40 mm mit zwei Bohrungen. Setze sie mittig.', 'Ich brauche ein Gehäuse für eine Platine', 'Kabelhalter für 3 Kabel']) expect(looksLikeNewPart(t, u), t).toBe(true);
    for (const t of ['Ersetze die Bohrungen durch Langlöcher', 'Wände 2 mm höher', 'Laschen 4 mm breiter', 'Bohrungen auf 5 mm vergrößern', 'Kabeldurchführung im Boden', 'Wandstärke 4 mm']) expect(looksLikeNewPart(t, u), t).toBe(false);
    expect(looksLikeNewPart('Abstandshülse 10 mm', null)).toBe(false);
  });
});
