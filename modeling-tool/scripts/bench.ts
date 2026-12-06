/**
 * Qualitäts-Prüfsatz der Generierung (UX-012) gegen die ECHTE Claude-Code-CLI.
 * Aufruf: npm run bench                    alle Prompts (dauert ca. 30–60 min, verbraucht Nutzungskontingent)
 *         npm run bench -- --limit 5       nur die ersten 5
 *         npm run bench -- --art Winkel    nur eine Teilart
 * Schreibt docs/benchmark/<datum>.md und .json. Vor jeder Prompt- oder Modelländerung ausführen und vergleichen.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { evaluateModel } from '../src/core/geometry';
import { defaultValues, type GeoNode, type ModelDoc } from '../src/core/model';
import { generate } from '../server/generate';
import { CliError, cliVersion } from '../server/claude';
import { loadSettings } from '../server/settings';

interface Case { id: string; art: string; prompt: string; size?: number[]; tol?: number; features?: string[]; rueckfrageOk?: boolean }
interface Row { id: string; art: string; ok: boolean; status: string; attempts: number; seconds: number; question: boolean; reasons: string[]; size?: string }

const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const cases: Case[] = JSON.parse(readFileSync(new URL('../tests/bench/prompts.json', import.meta.url), 'utf8')).prompts
  .filter((c: Case) => !arg('--art') || c.art === arg('--art'))
  .slice(0, Number(arg('--limit') ?? 1e9));

function walk(n: GeoNode, f: (n: GeoNode) => void) { f(n); for (const c of (n as { children?: GeoNode[] }).children ?? []) walk(c, f); }
function features(m: ModelDoc) {
  const s = new Set<string>();
  walk(m.geometry, (n) => {
    const x = n as unknown as Record<string, unknown>;
    if (n.type === 'hole') { s.add('hole'); s.add('cyl'); }
    if (n.type === 'cylinder') s.add('cyl');
    if (n.type === 'hull') s.add('hull');
    if (x.rounding !== undefined || x.chamfer !== undefined) s.add('round');
  });
  return s;
}
function judge(c: Case, m: ModelDoc): { reasons: string[]; size?: string } {
  const r = evaluateModel(m, defaultValues(m));
  if (!r.ok) return { reasons: [`nicht berechenbar: ${r.errors[0]}`] };
  const reasons: string[] = [];
  const size = r.bbox.size.map((x) => Math.round(x * 10) / 10);
  if (r.bodies !== 1) reasons.push(`${r.bodies} getrennte Körper`);
  if (c.size) {
    const want = [...c.size].sort((a, b) => a - b), got = [...size].sort((a, b) => a - b), tol = c.tol ?? 1.5;
    if (want.some((w, i) => Math.abs(w - got[i]) > tol)) reasons.push(`Maße ${got.join(' × ')} statt ${want.join(' × ')}`);
  }
  const have = features(m);
  for (const f of c.features ?? []) {
    if (f.startsWith('params:')) { const n = Number(f.slice(7)); if (m.parameters.length < n) reasons.push(`nur ${m.parameters.length} Maße (mind. ${n})`); }
    else if (!have.has(f)) reasons.push(`Merkmal „${f}“ fehlt`);
  }
  return { reasons, size: size.join(' × ') };
}

async function main() {
  const version = await cliVersion();
  if (!version) { console.error('Claude-Code-CLI nicht gefunden.'); process.exit(2); }
  const model = loadSettings().model ?? process.env.CLAUDE_MODEL ?? 'Standard der CLI';
  console.log(`CLI ${version}, Modell ${model}, ${cases.length} Prompts\n`);
  const rows: Row[] = [];
  for (const c of cases) {
    const t = Date.now();
    let row: Row = { id: c.id, art: c.art, ok: false, status: 'fehler', attempts: 0, seconds: 0, question: false, reasons: [] };
    try {
      let g = await generate({ prompt: c.prompt });
      let attempts = g.attempts;
      if (g.response.status === 'rueckfrage') {
        row.question = true;
        // Wie „Claude soll Werte vorschlagen“: zweite Runde mit Vorschlagswerten
        g = await generate({ prompt: 'Bitte fehlende Maße als Vorschlagswerte ergänzen.', clarification: { originalPrompt: c.prompt, questions: g.response.fragen }, allowSuggestions: true });
        attempts += g.attempts;
      }
      if (g.response.status !== 'modell') row = { ...row, status: 'rueckfrage', reasons: ['zweite Rückfrage trotz Vorschlagswerten'], attempts };
      else { const j = judge(c, g.response.modell); row = { ...row, status: 'modell', attempts, ok: !j.reasons.length, reasons: j.reasons, size: j.size }; }
    } catch (e) {
      row.reasons = [e instanceof CliError ? `CLI: ${e.kind} – ${e.message}` : (e as Error).message];
      if (e instanceof CliError && (e.kind === 'limit' || e.kind === 'auth' || e.kind === 'missing')) { rows.push({ ...row, seconds: (Date.now() - t) / 1000 }); console.log(`✗ ${c.id}: ${row.reasons[0]} – Abbruch`); break; }
    }
    row.seconds = Math.round((Date.now() - t) / 100) / 10;
    rows.push(row);
    console.log(`${row.ok ? '✓' : '✗'} ${c.id} (${row.seconds} s, ${row.attempts} Versuch(e)${row.question ? ', Rückfrage' : ''})${row.reasons.length ? ` – ${row.reasons.join('; ')}` : ''}`);
  }

  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : '–');
  const arts = [...new Set(rows.map((r) => r.art))];
  const med = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
  const day = new Date().toISOString().slice(0, 10);
  const md = [
    `# Prüfsatz Generierung ${day}`, '',
    `CLI ${version} · Modell ${model} · ${rows.length} Prompts · erstellt mit \`npm run bench\``, '',
    `**Erfolgsquote ${pct(rows.filter((r) => r.ok).length, rows.length)}** · Rückfragequote ${pct(rows.filter((r) => r.question).length, rows.length)} · Korrekturrunde nötig ${pct(rows.filter((r) => r.attempts > (r.question ? 2 : 1)).length, rows.length)} · Median ${med(rows.map((r) => r.seconds))} s · längste ${Math.max(0, ...rows.map((r) => r.seconds))} s`, '',
    '| Teilart | Prompts | Erfolg | Rückfrage | Median s |', '|---|---|---|---|---|',
    ...arts.map((a) => { const rs = rows.filter((r) => r.art === a); return `| ${a} | ${rs.length} | ${pct(rs.filter((r) => r.ok).length, rs.length)} | ${rs.filter((r) => r.question).length} | ${med(rs.map((r) => r.seconds))} |`; }),
    '', '## Einzelergebnisse', '', '| ID | Ergebnis | Versuche | s | Maße | Gründe |', '|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.id} | ${r.ok ? '✓' : '✗'}${r.question ? ' (Rückfrage)' : ''} | ${r.attempts} | ${r.seconds} | ${r.size ?? '–'} | ${r.reasons.join('; ').replace(/\|/g, '/')} |`),
  ].join('\n');
  mkdirSync('docs/benchmark', { recursive: true });
  writeFileSync(`docs/benchmark/${day}.md`, md + '\n');
  writeFileSync(`docs/benchmark/${day}.json`, JSON.stringify({ version, model, rows }, null, 2));
  console.log(`\nBericht: docs/benchmark/${day}.md`);
}
main().catch((e) => { console.error(e); process.exit(1); });
