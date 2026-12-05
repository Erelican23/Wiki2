// Browser-Ende-zu-Ende-Test mit Playwright gegen `vite` + Backend (CLI per CLAUDE_CLI austauschbar).
// Aufruf: node scripts/e2e.mjs <ausgabeordner>   (erwartet laufende App auf :5173 und FAKE_CLAUDE_LOG)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // global oder lokal installiert
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2] || '/tmp/e2e';
mkdirSync(out, { recursive: true });
const logDir = process.env.FAKE_CLAUDE_LOG;
const cliCalls = () => (logDir ? readdirSync(logDir).length : -1);
const results = [];
const check = (name, cond, info = '') => { results.push({ name, ok: !!cond, info }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ` – ${info}` : ''}`); };

const U_PROMPT = 'Erstelle einen U-förmigen Halter mit 70 mm Länge für ein 50 mm breites Bauteil. Ich brauche 0,5 mm Spiel pro Seite, 3 mm Wandstärke, einen 3 mm starken Boden und zwei Seitenwände, die 20 mm über den Boden ragen. Setze außen an jede der beiden langen Seiten mittig eine waagerechte Schraublasche mit einer senkrechten Durchgangsbohrung von 4 mm. Die Maße der Laschen darfst du für den ersten Entwurf vorschlagen.';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, acceptDownloads: true });
const consoleErrors = [];
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
await page.goto('http://localhost:5173/');
await page.getByTestId('cli-status').filter({ hasText: 'Claude Code' }).waitFor();

const dims = async () => (await page.getByTestId('dims').innerText()).replace(/\s+/g, ' ');
const derived = async (id) => (await page.locator(`[data-derived="${id}"] b`).innerText());
const field = (id) => page.locator(`input[data-param="${id}"]`);
const cam = () => page.evaluate(() => { const v = window.__viewer; return [...v.camera.position.toArray(), ...v.controls.target.toArray(), v.camera.zoom].map((x) => Math.round(x * 1000) / 1000).join(','); });

// 1) U-Halter erzeugen
await page.locator('textarea').fill(U_PROMPT);
await page.locator('button.send').click();
await page.getByTestId('params').waitFor({ timeout: 300000 });
await page.waitForTimeout(300);
check('U-Halter sichtbar, Außenmaße 81 × 70 × 23 mm', (await dims()).includes('81 × 70 × 23 mm'), await dims());
check('Lichte Weite 51 mm', (await derived('lichteWeite')) === '51 mm', await derived('lichteWeite'));
check('Vorschlagswerte markiert', (await page.locator('button.badge').count()) >= 3, `${await page.locator('button.badge').count()} Vorschlagswerte`);
await page.locator('.check.ok, .check.warn').first().waitFor();
check('Druckbarkeits-Check', (await page.getByTestId('checks').innerText()).includes('zusammenhängender Körper'), (await page.getByTestId('checks').innerText()).replace(/\n/g, ' | '));
await page.screenshot({ path: join(out, '01-u-halter.png') });
await page.getByRole('button', { name: 'Oben' }).click();
await page.screenshot({ path: join(out, '02-draufsicht.png') });

// 2) Kamera nah an eine Bohrung, dann Spiel ändern: Kamera bleibt, kein CLI-Aufruf
await page.getByRole('button', { name: 'Iso' }).click();
await page.evaluate(() => { const v = window.__viewer; v.camera.position.set(48, -30, 25); v.controls.target.set(42, 0, 2); v.camera.zoom = 6; v.camera.updateProjectionMatrix(); v.controls.update(); v.render(); });
const camBefore = await cam();
const callsBefore = cliCalls();
await field('spiel').fill('0,8');
await page.waitForTimeout(400);
check('Spiel 0,8 → lichte Weite 51,6 mm', (await derived('lichteWeite')) === '51,6 mm', await derived('lichteWeite'));
check('Außenmaße 81,6 × 70 × 23 mm (Wand 3 mm, Laschen mitgewandert)', (await dims()).includes('81,6 × 70 × 23 mm'), await dims());
check('Wandstärke bleibt 3 mm', (await field('wandstaerke').inputValue()) === '3');
await page.waitForTimeout(500);
check('Keine getrennten Teile (Laschen verbunden)', (await page.getByTestId('checks').innerText()).includes('Ein zusammenhängender Körper'));
check('Kein Claude-Aufruf bei Maßänderung', cliCalls() === callsBefore, `${callsBefore} → ${cliCalls()}`);
check('Blickrichtung und Zoom bleiben erhalten', (await cam()) === camBefore);
await page.screenshot({ path: join(out, '03-spiel-0-8-nahansicht.png') });
await page.locator('.dimcard').click();
await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
check('Strg+Z nimmt Spiel-Änderung zurück', (await field('spiel').inputValue()) === '0,5', await field('spiel').inputValue());
await page.keyboard.press('Control+y'); await page.waitForTimeout(300);
check('Strg+Y stellt 0,8 wieder her', (await field('spiel').inputValue()) === '0,8');

// 3) Ungültige Eingabe → letzter gültiger Stand bleibt, Grund wird angezeigt
await field('lochDurchmesser').fill('15');
await page.waitForTimeout(400);
const staleText = await page.getByTestId('stale').innerText().catch(() => '');
check('Ungültiges Maß: Hinweis „letzter gültiger Stand“ mit Grund', /letzten gültigen Stand/.test(staleText) && /Bohrung ist zu groß/.test(staleText), staleText.replace(/\n/g, ' | '));
check('Vorschau zeigt weiter 81,6 mm', (await dims()).includes('81,6 × 70 × 23'));
await page.screenshot({ path: join(out, '04-ungueltig.png') });
await field('lochDurchmesser').fill('4');
await page.waitForTimeout(400);
check('Nach Korrektur wieder aktuell', (await page.getByTestId('stale').count()) === 0);
await page.getByRole('button', { name: 'Iso' }).click();

// 4) Folgeprompt Langlöcher
await page.locator('textarea').fill('Ersetze die runden Bohrungen durch 8 mm lange Langlöcher parallel zu den langen Seiten');
await page.locator('button.send').click();
await page.locator('input[data-param="langlochLaenge"]').waitFor({ timeout: 300000 });
await page.waitForTimeout(300);
check('Langlochlänge als neuer Parameter (8 mm)', (await field('langlochLaenge').inputValue()) === '8');
check('Spiel bleibt 0,8 mm', (await field('spiel').inputValue()) === '0,8');
check('Lochbreite bleibt 4 mm', (await field('lochBreite').inputValue()) === '4');
check('Änderungsliste mit Umbenennung', /Langlochbreite \(4 mm übernommen\)/.test(await page.getByTestId('changes').innerText().catch(() => '')), (await page.getByTestId('changes').innerText().catch(() => '')).replace(/\n/g, ' | '));
await page.getByRole('button', { name: 'Oben' }).click();
await page.screenshot({ path: join(out, '05-langloecher-draufsicht.png') });
await field('langlochLaenge').fill('11,5');
await page.waitForTimeout(400);
check('Langlochlänge lokal änderbar', (await page.getByTestId('stale').count()) === 0);

// 4b) Vorher/Nachher und Schnittansicht
await page.getByRole('button', { name: 'Vorher/Nachher' }).last().click();
check('Vorher/Nachher zeigt Vergleichsleiste', await page.getByTestId('comparebar').isVisible());
await page.screenshot({ path: join(out, '05b-vergleich.png') });
await page.getByRole('button', { name: 'Vergleich beenden' }).click();
check('Vergleich lässt sich beenden', (await page.getByTestId('comparebar').count()) === 0);
await page.getByRole('button', { name: 'Iso' }).click();
await page.getByTestId('clip-toggle').click();
await page.getByTestId('clipbar').getByRole('button', { name: 'Y' }).click();
const clipLabel = await page.getByTestId('clipbar').innerText();
check('Schnittansicht mit Achse und Position', /Y = 0 mm/.test(clipLabel), clipLabel.replace(/\n/g, ' '));
await page.screenshot({ path: join(out, '05c-schnitt.png') });
await page.getByTestId('clip-toggle').click();
check('Schnitt lässt sich ausschalten', (await page.getByTestId('clipbar').count()) === 0);

// 5) STL-Export = Vorschau
const dlStl = page.waitForEvent('download');
await page.getByRole('button', { name: 'STL exportieren' }).click();
const stlPath = join(out, 'export.stl');
await (await dlStl).saveAs(stlPath);
const buf = readFileSync(stlPath);
const n = buf.readUInt32LE(80);
const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) { const v = buf.readFloatLE(84 + t * 50 + 12 + (k * 3 + c) * 4); mn[c] = Math.min(mn[c], v); mx[c] = Math.max(mx[c], v); }
const stlSize = mx.map((v, i) => Math.round((v - mn[i]) * 100) / 100);
check('STL-Maße = angezeigte Außenmaße', stlSize.join() === '81.6,70,23', `${stlSize.join(' × ')} mm, ${n} Dreiecke`);

// 5b) 3MF-Export
await page.getByTestId('export-more').click();
const dl3 = page.waitForEvent('download');
await page.getByTestId('export-menu').getByRole('button', { name: /3MF/ }).click();
const p3 = join(out, 'export.3mf');
await (await dl3).saveAs(p3);
const b3 = readFileSync(p3);
check('3MF-Export ist ZIP mit 3D/3dmodel.model', b3.subarray(0, 2).toString() === 'PK' && b3.includes('3D/3dmodel.model') && b3.includes('unit="millimeter"'), `${b3.length} Bytes`);

// 6) Speichern, neu laden, öffnen
const paramsBefore = await page.locator('input[data-param]').evaluateAll((els) => els.map((e) => `${e.dataset.param}=${e.value}`).join(';'));
const dimsBefore = await dims();
const dl = page.waitForEvent('download');
await page.getByRole('button', { name: 'Speichern', exact: true }).click();
const projPath = join(out, 'projekt.json');
await (await dl).saveAs(projPath);
await page.waitForTimeout(1200); // Autosave abwarten
await page.reload();
await page.getByTestId('cli-status').filter({ hasText: 'Claude Code' }).waitFor();
await page.getByTestId('params').waitFor();
await page.waitForTimeout(300);
check('Autosave stellt Projekt nach Neustart wieder her', (await dims()) === dimsBefore, await dims());
await page.getByRole('button', { name: 'Neu', exact: true }).click();
const callsBeforeOpen = cliCalls();
const fc = page.waitForEvent('filechooser');
await page.getByRole('button', { name: 'Öffnen' }).click();
await (await fc).setFiles(projPath);
await page.getByTestId('params').waitFor();
await page.waitForTimeout(300);
const paramsAfter = await page.locator('input[data-param]').evaluateAll((els) => els.map((e) => `${e.dataset.param}=${e.value}`).join(';'));
check('Geöffnetes Projekt: gleiche Parameter', paramsAfter === paramsBefore, paramsAfter);
check('Geöffnetes Projekt: gleiche Außenmaße', (await dims()) === dimsBefore, await dims());
check('Öffnen ohne Claude-Aufruf', cliCalls() === callsBeforeOpen);
await page.screenshot({ path: join(out, '06-projekt-geoeffnet.png') });

// 7) Zweites, anders aufgebautes Bauteil
await page.getByRole('button', { name: 'Neues Bauteil' }).click();
await page.locator('textarea').fill('Erstelle einen zylindrischen Abstandshalter, 10 mm hoch, Außendurchmesser 12 mm, mit einer Innenbohrung von 5,3 mm für M5. Höhe, Außendurchmesser und Innenbohrung sollen einstellbar sein.');
await page.locator('button.send').click();
await page.locator('[data-derived="wand"]').first().waitFor({ timeout: 300000 }).catch(() => {});
await page.waitForTimeout(300);
const ids = await page.locator('input[data-param]').evaluateAll((els) => els.map((e) => e.dataset.param));
check('Abstandshalter hat eigene Parameter', ids.length >= 3 && !ids.includes('spiel'), ids.join(', '));
check('Abstandshalter Außenmaße 12 × 12 × 10 mm', (await dims()).includes('12 × 12 × 10 mm'), await dims());
const hoehe = ids.find((i) => /hoehe/i.test(i));
if (hoehe) { await field(hoehe).fill('25'); await page.waitForTimeout(300); check('Höhe auf 25 mm geändert', (await dims()).includes('12 × 12 × 25 mm'), await dims()); }
await page.screenshot({ path: join(out, '07-abstandshalter.png') });

// 8) Rückfrage (nur mit Test-Double deterministisch)
if (logDir) {
  await page.getByRole('button', { name: 'Neues Bauteil' }).click();
  await page.locator('textarea').fill('Ein kleines Gehäuse für eine Platine');
  await page.locator('button.send').click();
  await page.getByTestId('questions').waitFor();
  check('Rückfrage wird angezeigt', (await page.getByTestId('questions').innerText()).includes('Innenmaße'));
  await page.screenshot({ path: join(out, '08-rueckfrage.png') });
  const before = cliCalls();
  await page.getByRole('button', { name: '60 × 40 × 20 mm' }).click();
  await page.getByTestId('progress').waitFor();
  await page.getByTestId('progress').waitFor({ state: 'detached', timeout: 60000 });
  check('Antwort per Schaltfläche gesendet', cliCalls() === before + 1 && /Antwort des Nutzers: 60 × 40 × 20 mm/.test(readFileSync(join(logDir, readdirSync(logDir).sort().at(-1)), 'utf8')));
}

// 9) Vorlagen-Galerie: sofort bearbeitbar, ohne Claude
const callsBeforeTpl = cliCalls();
await page.getByTestId('templates').click();
await page.getByTestId('gallery').waitFor();
await page.waitForTimeout(800);
await page.screenshot({ path: join(out, '09-vorlagen.png') });
await page.getByTestId('gallery').locator('.tcard').filter({ hasText: 'Winkel' }).first().click();
await page.waitForTimeout(300);
check('Vorlage geladen, ohne Claude-Aufruf', (await page.getByTestId('gallery').count()) === 0 && (await page.locator('input[data-param]').count()) >= 3 && cliCalls() === callsBeforeTpl, await dims());

// 10) Messwerkzeug (Draufsicht auf die Vorlage)
await page.getByRole('button', { name: 'Oben' }).click();
await page.getByTestId('measure-toggle').click();
const vb = await page.getByTestId('viewer').boundingBox();
await page.mouse.click(vb.x + vb.width / 2 - 40, vb.y + vb.height / 2);
await page.mouse.click(vb.x + vb.width / 2 + 40, vb.y + vb.height / 2);
await page.waitForTimeout(200);
const mtxt = (await page.getByTestId('measurebar').innerText()).replace(/\n/g, ' ');
check('Messen: zwei Punkte ergeben Abstand mit ΔX/ΔY/ΔZ', /\d mm/.test(mtxt) && /ΔZ 0/.test(mtxt) && await page.getByTestId('measure-label').isVisible(), mtxt);
await page.screenshot({ path: join(out, '10-messen.png') });
await page.keyboard.press('Escape');
check('Esc beendet das Messen', (await page.getByTestId('measurebar').count()) === 0);

// 11) Bild als Eingabe
if (logDir) {
  await page.getByRole('button', { name: 'Neues Bauteil' }).click();
  const fcImg = page.waitForEvent('filechooser');
  await page.getByTitle('Foto oder Skizze anhängen').click();
  const pngPath = join(out, 'skizze.png');
  writeFileSync(pngPath, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
  await (await fcImg).setFiles(pngPath);
  await page.waitForTimeout(300);
  await page.locator('textarea').fill('Bauteil wie auf der Skizze');
  await page.locator('button.send').click();
  await page.getByTestId('progress').waitFor({ state: 'detached', timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(300);
  const last = JSON.parse(readFileSync(join(logDir, readdirSync(logDir).sort().at(-1)), 'utf8'));
  check('Bild wird an Claude übergeben', last.hasImage === true && last.args.includes('stream-json'), (await dims()));
}

check('Keine Konsolenfehler', consoleErrors.length === 0, consoleErrors.join(' | '));
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} Prüfungen bestanden`);
process.exit(failed.length ? 1 : 0);
