#!/usr/bin/env node
// Test-Double für die Claude-Code-CLI: liefert Fixture-Antworten im Format von `claude -p --output-format json`.
// Protokolliert jeden Prompt in $FAKE_CLAUDE_LOG (eine Datei pro Aufruf).
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
if (process.argv.includes('--version')) { console.log('9.9.9 (Fake Claude Code)'); process.exit(0); }
if (process.argv[2] === 'auth') { console.log(JSON.stringify({ loggedIn: true, authMethod: 'fake' })); process.exit(0); }
let input = '';
process.stdin.on('data', (d) => (input += d));
process.stdin.on('end', () => {
  if (process.env.FAKE_CLAUDE_LOG) {
    mkdirSync(process.env.FAKE_CLAUDE_LOG, { recursive: true });
    const n = readdirSync(process.env.FAKE_CLAUDE_LOG).length;
    writeFileSync(join(process.env.FAKE_CLAUDE_LOG, `${String(n).padStart(3, '0')}.txt`), JSON.stringify({ args: process.argv.slice(2), prompt: input }));
  }
  const task = input.slice(input.lastIndexOf('## Aufgabe'));
  const fx = (f) => JSON.parse(readFileSync(join(here, 'fixtures', `${f}.json`), 'utf8'));
  let resp;
  if (/KAPUTT/.test(task) && !/## Korrektur/.test(task)) resp = { status: 'modell', modell: { format: 'druckteil-modell', version: 1, name: 'x', parameters: [], geometry: { type: 'sphere' } } };
  else if (/Langl[öo]ch/.test(task)) {
    resp = fx('u-halter-langloch');
    // übernimmt wie das echte Modell die mitgeschickten Werte
    for (const p of resp.modell.parameters) {
      const m = new RegExp(`^- ${p.id === 'lochBreite' ? 'lochDurchmesser' : p.id} \\([^)]*\\): ([\\d.]+)`, 'm').exec(task);
      if (m) p.value = Number(m[1]);
    }
  }
  else if (/Abstandshalter/i.test(task)) resp = fx('abstandshalter');
  else if (/Geh[äa]use/i.test(task) && !/Vorschlag|Antwort des Nutzers/i.test(task)) resp = { status: 'rueckfrage', fragen: [{ frage: 'Welche Innenmaße (Länge × Breite × Höhe in mm) soll das Gehäuse haben?', optionen: ['60 × 40 × 20 mm', '80 × 50 × 25 mm'] }] };
  else resp = fx('u-halter');
  const text = /FENCE/.test(task) ? 'Hier ist das Modell:\n```json\n' + JSON.stringify(resp) + '\n```' : JSON.stringify(resp);
  setTimeout(() => {
    process.stdout.write(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: text, duration_ms: 5, total_cost_usd: 0 }));
  }, Number(process.env.FAKE_CLAUDE_DELAY || 0));
});
