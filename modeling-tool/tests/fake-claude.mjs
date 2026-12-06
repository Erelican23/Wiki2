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
  // stream-json-Eingabe (mit Bild): Text aus der Nutzernachricht holen
  const streaming = process.argv.includes('--input-format');
  let hasImage = false;
  if (streaming) {
    const msg = JSON.parse(input.trim().split('\n')[0]);
    hasImage = msg.message.content.some((b) => b.type === 'image' && b.source?.data?.length > 0);
    input = msg.message.content.find((b) => b.type === 'text').text;
    if (!process.argv.includes('--verbose') || !process.argv.includes('stream-json')) { console.error('stream-json braucht --output-format stream-json --verbose'); process.exit(1); }
  }
  if (process.env.FAKE_CLAUDE_LOG) {
    mkdirSync(process.env.FAKE_CLAUDE_LOG, { recursive: true });
    const n = readdirSync(process.env.FAKE_CLAUDE_LOG).length;
    writeFileSync(join(process.env.FAKE_CLAUDE_LOG, `${String(n).padStart(3, '0')}.txt`), JSON.stringify({ args: process.argv.slice(2), prompt: input, hasImage, pid: process.pid }));
  }
  // Modellname wie die echte CLI prüfen (UX-049)
  const mi = process.argv.indexOf('--model');
  const model = mi > 0 ? process.argv[mi + 1] : null;
  if (model && !/^(opus|sonnet|haiku|claude-[a-z0-9.-]+)$/.test(model)) {
    process.stdout.write(JSON.stringify({ type: 'result', subtype: 'success', is_error: true, result: `There's an issue with the selected model (${model}). It may not exist or you may not have access to it. Run /model to pick a different model.` }));
    return;
  }
  if (/^Antworte nur mit dem Wort OK\.$/.test(input.trim())) { process.stdout.write(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'OK' })); return; }
  const task = input.slice(input.lastIndexOf('## Aufgabe'));
  const fx = (f) => JSON.parse(readFileSync(join(here, 'fixtures', `${f}.json`), 'utf8'));
  let resp;
  if (/KAPUTT/.test(task) && !/## Korrektur/.test(task)) resp = { status: 'modell', modell: { format: 'druckteil-modell', version: 1, name: 'x', parameters: [], geometry: { type: 'sphere' } } };
  else if (/ZURUECKSETZEN/.test(task)) resp = fx('u-halter'); // Standardwerte, ignoriert mitgeschickte Werte
  else if (/Importierte Netze/.test(task)) {
    // nimmt das mitgeschickte Modell und bohrt oben mittig ein M4-Loch
    const cur = JSON.parse(/Aktuelle Modellbeschreibung[^\n]*\n(.*)\n/.exec(task)[1]);
    const top = /import1: [^,]+, ([\d.]+) × ([\d.]+) × ([\d.]+) mm/.exec(task);
    cur.geometry = { type: 'subtract', children: [cur.geometry, { type: 'hole', standard: 'M4', kind: 'durchgang', depth: Number(top[3]) + 1, center: [0, 0, Number(top[3])], label: 'Bohrung M4' }] };
    resp = { status: 'modell', hinweise: ['M4-Bohrung oben mittig ergänzt.'], modell: cur };
  }
  else if (/Langl[öo]ch/.test(task)) {
    resp = fx('u-halter-langloch');
    // übernimmt wie das echte Modell die mitgeschickten Werte
    for (const p of resp.modell.parameters) {
      const m = new RegExp(`^- ${p.id === 'lochBreite' ? 'lochDurchmesser' : p.id} \\([^)]*\\): ([\\d.]+)`, 'm').exec(task);
      if (m) p.value = Number(m[1]);
    }
  }
  else if (/Abstandshalter/i.test(task) || (hasImage && /Bild beigefügt/.test(input))) resp = fx('abstandshalter');
  else if (/Geh[äa]use/i.test(task) && !/Vorschlag|Antwort des Nutzers/i.test(task)) resp = { status: 'rueckfrage', fragen: [{ frage: 'Welche Innenmaße (Länge × Breite × Höhe in mm) soll das Gehäuse haben?', optionen: ['60 × 40 × 20 mm', '80 × 50 × 25 mm'] }] };
  else resp = fx('u-halter');
  const text = /FENCE/.test(task) ? 'Hier ist das Modell:\n```json\n' + JSON.stringify(resp) + '\n```' : JSON.stringify(resp);
  // Testfälle für Fehlerarten: Nutzungslimit und fehlende Anmeldung (wie die echte CLI: is_error mit Text)
  const fail = /NUTZUNGSLIMIT/.test(task) ? 'Claude AI usage limit reached|1767225600' : /NICHTANGEMELDET/.test(task) ? 'Invalid API key · Please run /login' : null;
  if (fail) { process.stdout.write(JSON.stringify({ type: 'result', subtype: 'success', is_error: true, result: fail })); return; }
  setTimeout(() => {
    const result = { type: 'result', subtype: 'success', is_error: false, result: text, duration_ms: 5, total_cost_usd: 0 };
    if (streaming) process.stdout.write([{ type: 'system', subtype: 'init' }, { type: 'assistant', message: { content: [{ type: 'text', text }] } }, result].map((x) => JSON.stringify(x)).join('\n') + '\n');
    else process.stdout.write(JSON.stringify(result));
  }, /LANGSAM/.test(task) ? 60_000 : /WARTEN/.test(task) ? 3000 : Number(process.env.FAKE_CLAUDE_DELAY || 0));
});
