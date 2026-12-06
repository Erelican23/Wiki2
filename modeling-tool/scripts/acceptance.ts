/**
 * Abnahmetest gegen die ECHTE Claude-Code-CLI (kein Browser nötig).
 * Aufruf: npm run acceptance      (optional CLAUDE_CLI, CLAUDE_MODEL)
 * Schreibt die erzeugten Modellbeschreibungen nach ./acceptance-output/.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { evaluateModel, triangulate, resultTriangles, type EvalSuccess } from '../src/core/geometry';
import { defaultValues, type ModelDoc, type Param } from '../src/core/model';
import { makeProject, parseProject } from '../src/core/project';
import { generate } from '../server/generate';

const OUT = 'acceptance-output';
mkdirSync(OUT, { recursive: true });
const results: { name: string; ok: boolean; info: string }[] = [];
const check = (name: string, ok: unknown, info = '') => { results.push({ name, ok: !!ok, info }); console.log(`${ok ? '✓' : '✗'} ${name}${info ? ` – ${info}` : ''}`); };
const near = (a: number | undefined, b: number, eps = 0.01) => a !== undefined && Math.abs(a - b) < eps;
const findP = (m: ModelDoc, re: RegExp, not?: RegExp): Param | undefined => m.parameters.find((p) => re.test(`${p.label} ${p.id}`) && !(not && not.test(`${p.label} ${p.id}`)));
const ev = (m: ModelDoc, v: Record<string, number>): EvalSuccess | null => { const r = evaluateModel(m, v); if (!r.ok) { console.log('   Fehler:', r.errors.join('; ')); return null; } return r; };
const lichte = (r: EvalSuccess) => r.derived.find((d) => /licht|innen.*weite|innenbreite/i.test(`${d.label} ${d.id}`))?.value;
const fmt = (s: number[]) => s.map((x) => Math.round(x * 100) / 100).join(' × ');

const U_PROMPT = 'Erstelle einen U-förmigen Halter mit 70 mm Länge für ein 50 mm breites Bauteil. Ich brauche 0,5 mm Spiel pro Seite, 3 mm Wandstärke, einen 3 mm starken Boden und zwei Seitenwände, die 20 mm über den Boden ragen. Setze außen an jede der beiden langen Seiten mittig eine waagerechte Schraublasche mit einer senkrechten Durchgangsbohrung von 4 mm. Die Maße der Laschen darfst du für den ersten Entwurf vorschlagen.';
const SLOT_PROMPT = 'Ersetze die runden Bohrungen durch 8 mm lange Langlöcher parallel zu den langen Seiten';
const SPACER_PROMPT = 'Erstelle einen zylindrischen Abstandshalter mit 10 mm Höhe, 12 mm Außendurchmesser und einer 5,3 mm Innenbohrung. Höhe, Außendurchmesser und Innenbohrung sollen einstellbar sein.';
const log = (s: string) => console.log(`   ${s}`);

async function main() {
  // 1) U-Halter
  console.log('\n1) U-Halter erzeugen …');
  const g1 = await generate({ prompt: U_PROMPT }, log);
  writeFileSync(`${OUT}/1-u-halter.json`, JSON.stringify(g1.response, null, 2));
  if (g1.response.status !== 'modell') { check('U-Halter: Modell statt Rückfrage', false, g1.response.fragen.join(' / ')); return; }
  const m1 = g1.response.modell;
  const v1 = defaultValues(m1);
  const r1 = ev(m1, v1);
  check('U-Halter berechenbar', r1, `${(g1.durationMs / 1000).toFixed(0)} s, ${g1.attempts} Versuch(e)`);
  if (!r1) return;
  const [sx, sy, sz] = r1.bbox.size;
  const lenAxis = near(sy, 70) ? 1 : near(sx, 70) ? 0 : -1;
  check('Länge 70 mm entlang einer Achse, Höhe 23 mm', lenAxis >= 0 && near(sz, 23), fmt(r1.bbox.size));
  check('Ein zusammenhängender Körper', r1.bodies === 1, `${r1.bodies}`);
  check('Lichte Weite 51 mm', near(lichte(r1), 51), String(lichte(r1)));
  const across = lenAxis === 1 ? sx : sy;
  check('Laschen ragen an den langen Seiten über die Wände hinaus', across > 57 + 2, `Breite quer ${across.toFixed(2)} mm`);
  // Laschen beidseitig + nur mittig: Material jenseits der Wand liegt nur in einem schmalen Bereich um die Mitte
  const t = resultTriangles(r1);
  let left = false, right = false, maxAlong = 0;
  for (let i = 0; i < t.length; i += 3) {
    const q = lenAxis === 1 ? t[i] : t[i + 1], a = lenAxis === 1 ? t[i + 1] : t[i];
    if (Math.abs(q) > 57 / 2 + 0.5) { if (q < 0) left = true; else right = true; maxAlong = Math.max(maxAlong, Math.abs(a)); }
  }
  check('Draufsicht: je eine Lasche mittig an beiden langen Seiten', left && right && maxAlong < 30, `Laschen bis ±${maxAlong.toFixed(1)} mm von der Mitte`);
  const vorschlag = m1.parameters.filter((p) => p.source === 'vorschlag').map((p) => p.label);
  check('Laschenmaße als Vorschlag markiert', vorschlag.length > 0, vorschlag.join(', '));

  // 2) Spiel 0,8 lokal
  console.log('\n2) Spiel auf 0,8 mm (lokal) …');
  const spiel = findP(m1, /spiel/i);
  const wand = findP(m1, /wand.*st[äa]rke|wandstaerke/i);
  check('Parameter „Spiel“ gefunden', spiel, spiel?.label);
  if (!spiel) return;
  const v2 = { ...v1, [spiel.id]: 0.8 };
  const r2 = ev(m1, v2);
  check('Spiel 0,8 berechenbar', r2);
  if (!r2) return;
  check('Lichte Weite 51,6 mm', near(lichte(r2), 51.6), String(lichte(r2)));
  check('Wandstärke bleibt 3 mm', wand && v2[wand.id] === 3);
  check('Laschen bleiben verbunden', r2.bodies === 1, `${r2.bodies} Körper`);
  const across2 = lenAxis === 1 ? r2.bbox.size[0] : r2.bbox.size[1];
  check('Außenbreite wächst um 0,6 mm', near(across2 - across, 0.6), `${across.toFixed(2)} → ${across2.toFixed(2)}`);

  // 3) Folgeprompt Langlöcher
  console.log('\n3) Folgeprompt Langlöcher …');
  const g3 = await generate({ prompt: SLOT_PROMPT, model: m1, values: v2 }, log);
  writeFileSync(`${OUT}/3-langloch.json`, JSON.stringify(g3.response, null, 2));
  if (g3.response.status !== 'modell') { check('Langloch: Modell statt Rückfrage', false, g3.response.fragen.join(' / ')); return; }
  const m3 = g3.response.modell;
  const v3 = defaultValues(m3);
  const r3 = ev(m3, v3);
  check('Langloch-Modell berechenbar', r3, `${(g3.durationMs / 1000).toFixed(0)} s, ${g3.attempts} Versuch(e)`);
  const spiel3 = findP(m3, /spiel/i);
  check('Spiel bleibt 0,8 mm', spiel3 && v3[spiel3.id] === 0.8, spiel3 ? String(v3[spiel3.id]) : 'nicht gefunden');
  const oldIds = new Set(m1.parameters.map((p) => p.id));
  const txt = (p: Param) => `${p.label} ${p.id}`;
  const newPs = m3.parameters.filter((p) => !oldIds.has(p.id));
  const slotLen = newPs.find((p) => /langloch|slot/i.test(txt(p)) && /l[äa]nge|laenge|length/i.test(txt(p))) ?? newPs.find((p) => /l[äa]nge|laenge/i.test(txt(p)));
  check('Neuer Parameter Langlochlänge = 8 mm', slotLen && v3[slotLen.id] === 8, slotLen ? `${slotLen.label} = ${v3[slotLen.id]}` : m3.parameters.map((p) => p.label).join(', '));
  const slotW = findP(m3, /breite|durchmesser/i, /bauteil|lasche|au[sß]en|gesamt/i);
  check('Lochbreite bleibt 4 mm', slotW && v3[slotW.id] === 4, slotW ? `${slotW.label} = ${v3[slotW.id]}` : '');
  if (r3) {
    check('Langloch-Modell zusammenhängend, Maße unverändert', r3.bodies === 1 && near(r3.bbox.size[2], 23) && near(Math.max(...r3.bbox.size.slice(0, 2)), Math.max(...r2.bbox.size.slice(0, 2))), fmt(r3.bbox.size));
    if (slotLen) { const r3b = ev(m3, { ...v3, [slotLen.id]: 10 }); check('Langlochlänge lokal auf 10 mm änderbar', r3b && r3b.bodies === 1); }
    // 4) Speichern/Öffnen
    const p = parseProject(JSON.stringify(makeProject(m3, v3)));
    const r4 = p.ok ? ev(p.project.model, p.project.values) : null;
    check('Projekt speichern/öffnen: gleiche Werte und Geometrie', p.ok && JSON.stringify(p.project.values) === JSON.stringify(v3) && r4 && JSON.stringify(r4.bbox) === JSON.stringify(r3.bbox));
  }

  // 5) Abstandshalter
  console.log('\n5) Abstandshalter erzeugen …');
  const g5 = await generate({ prompt: SPACER_PROMPT }, log);
  writeFileSync(`${OUT}/5-abstandshalter.json`, JSON.stringify(g5.response, null, 2));
  if (g5.response.status !== 'modell') { check('Abstandshalter: Modell statt Rückfrage', false, g5.response.fragen.join(' / ')); return; }
  const m5 = g5.response.modell;
  const v5 = defaultValues(m5);
  const r5 = ev(m5, v5);
  check('Abstandshalter berechenbar', r5, `${(g5.durationMs / 1000).toFixed(0)} s, Parameter: ${m5.parameters.map((p) => p.label).join(', ')}`);
  const h = findP(m5, /h[öo]he/i), da = findP(m5, /au[sß]en/i), di = findP(m5, /innen|bohrung/i, /au[sß]en/i);
  check('Parameter Höhe, Außendurchmesser, Innenbohrung', h && da && di);
  if (r5) check('Maße 12 × 12 × 10 mm', near(r5.bbox.size[0], 12, 0.05) && near(r5.bbox.size[1], 12, 0.05) && near(r5.bbox.size[2], 10), fmt(r5.bbox.size));
  if (h && da && di) {
    const r6 = ev(m5, { ...v5, [h.id]: 25, [da.id]: 20, [di.id]: 8 });
    check('Lokal geändert auf 20 × 20 × 25 mm', r6 && near(r6.bbox.size[0], 20, 0.05) && near(r6.bbox.size[2], 25), r6 ? fmt(r6.bbox.size) : '');
  }
}

main()
  .catch((e) => check('Ablauf ohne Fehler', false, `${(e as Error).message} ${((e as { details?: string[] }).details ?? []).join('; ')}`))
  .finally(() => {
    const failed = results.filter((r) => !r.ok).length;
    console.log(`\n${results.length - failed}/${results.length} Prüfungen bestanden. Modellbeschreibungen in ./${OUT}/`);
    writeFileSync(`${OUT}/ergebnis.json`, JSON.stringify(results, null, 2));
    process.exit(failed ? 1 : 0);
  });
