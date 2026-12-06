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
// Absichtlich ausgelöste Fehlantworten (Sicherung 500, Nutzungslimit 503) erzeugen Netzwerkmeldungen des Browsers; die zählen nicht
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource: the server responded with a status of (500|503)/.test(m.text())) consoleErrors.push(m.text()); });
await page.goto('http://localhost:5173/');
await page.getByTestId('cli-status').filter({ hasText: 'bereit' }).first().waitFor();

const dims = async () => (await page.getByTestId('dims').locator('.val').innerText()).replace(/\s+/g, ' ');
const derived = async (id) => (await page.locator(`[data-derived="${id}"] dd`).innerText());
const prompt = () => page.locator('#prompt-input');
const send = () => page.getByTestId('send').click();
const view = (n) => page.getByRole('button', { name: `Ansicht ${n}` }).click();
const hist = async () => (await page.getByTestId('history').innerText().catch(() => '')).replace(/\n/g, ' | ');
const menu = async (item) => { await page.getByTestId('project-menu').click(); await page.getByRole('menuitem', { name: item }).click(); };
async function importVia(file) {
  const fc = page.waitForEvent('filechooser');
  if (await page.getByTestId('import').isVisible().catch(() => false)) await page.getByTestId('import').click();
  else { await page.getByTestId('project-menu').click(); await page.getByTestId('menu-import').click(); }
  await (await fc).setFiles(file);
}
async function openVia(file) {
  const fc = page.waitForEvent('filechooser');
  if (await page.getByTestId('start').isVisible().catch(() => false)) await page.getByRole('button', { name: 'Datei öffnen' }).click();
  else await menu(/Öffnen/);
  await (await fc).setFiles(file);
}
const field = (id) => page.locator(`input[data-param="${id}"]`);
const cam = () => page.evaluate(() => { const v = window.__viewer; return [...v.camera.position.toArray(), ...v.controls.target.toArray(), v.camera.zoom].map((x) => Math.round(x * 1000) / 1000).join(','); });

// 1) U-Halter erzeugen
await prompt().fill(U_PROMPT);
await send();
await page.getByTestId('params').waitFor({ timeout: 300000 });
await page.waitForTimeout(300);
check('U-Halter sichtbar, Außenmaße 81 × 70 × 23 mm', (await dims()).includes('81 × 70 × 23 mm'), await dims());
check('Lichte Weite 51 mm', (await derived('lichteWeite')) === '51 mm', await derived('lichteWeite'));
check('Vorschlagswerte markiert', (await page.locator('.p label.sugg').count()) >= 3, `${await page.locator('.p label.sugg').count()} Vorschlagswerte`);
check('Erzeugen steht im Verlauf mit Prompt', /Erstellt: /.test(await hist()) && /Du/.test(await hist()), (await hist()).slice(0, 120));
await page.locator('.check.ok, .check.warn').first().waitFor();
check('Druckbarkeits-Check', (await page.getByTestId('checks').innerText()).includes('zusammenhängender Körper'), (await page.getByTestId('checks').innerText()).replace(/\n/g, ' | '));
await page.screenshot({ path: join(out, '01-u-halter.png') });
await view('Oben');
await page.screenshot({ path: join(out, '02-draufsicht.png') });

// 2) Kamera nah an eine Bohrung, dann Spiel ändern: Kamera bleibt, kein CLI-Aufruf
await view('Iso');
await page.evaluate(() => { const v = window.__viewer; v.camera.position.set(48, -30, 25); v.controls.target.set(42, 0, 2); v.camera.zoom = 6; v.camera.updateProjectionMatrix(); v.controls.update(); v.render(); });
const camBefore = await cam();
const callsBefore = cliCalls();
await field('spiel').fill('0,8'); await field('spiel').press('Enter');
await page.waitForTimeout(400);
check('Spiel 0,8 → lichte Weite 51,6 mm', (await derived('lichteWeite')) === '51,6 mm', await derived('lichteWeite'));
check('Außenmaße 81,6 × 70 × 23 mm (Wand 3 mm, Laschen mitgewandert)', (await dims()).includes('81,6 × 70 × 23 mm'), await dims());
check('Wandstärke bleibt 3 mm', (await field('wandstaerke').inputValue()) === '3');
await page.waitForTimeout(500);
check('Keine getrennten Teile (Laschen verbunden)', (await page.getByTestId('checks').innerText()).includes('Ein zusammenhängender Körper'));
check('Kein Claude-Aufruf bei Maßänderung', cliCalls() === callsBefore, `${callsBefore} → ${cliCalls()}`);
check('Blickrichtung und Zoom bleiben erhalten', (await cam()) === camBefore);
await page.screenshot({ path: join(out, '03-spiel-0-8-nahansicht.png') });
await page.locator('.insp .ph h2').click();
await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
check('Strg+Z nimmt Spiel-Änderung zurück', (await field('spiel').inputValue()) === '0,5', await field('spiel').inputValue());
await page.keyboard.press('Control+y'); await page.waitForTimeout(300);
check('Strg+Y stellt 0,8 wieder her', (await field('spiel').inputValue()) === '0,8');

// 3) Ungültige Eingabe → letzter gültiger Stand bleibt, Grund wird angezeigt
await field('lochDurchmesser').fill('15'); await field('lochDurchmesser').press('Enter');
await page.waitForTimeout(400);
const staleText = await page.getByTestId('stale').innerText().catch(() => '');
check('Ungültiges Maß: Hinweis „letzter gültiger Stand“ mit Grund', /letzten gültigen Stand/.test(staleText) && /Bohrung ist zu groß/.test(staleText), staleText.replace(/\n/g, ' | '));
check('Vorschau zeigt weiter 81,6 mm', (await dims()).includes('81,6 × 70 × 23'));
await page.screenshot({ path: join(out, '04-ungueltig.png') });
await field('lochDurchmesser').fill('4'); await field('lochDurchmesser').press('Enter');
await page.waitForTimeout(400);
check('Nach Korrektur wieder aktuell', (await page.getByTestId('stale').count()) === 0);
await view('Iso');

// 4) Folgeprompt Langlöcher
await prompt().fill('Ersetze die runden Bohrungen durch 8 mm lange Langlöcher parallel zu den langen Seiten');
await send();
await page.locator('input[data-param="langlochLaenge"]').waitFor({ timeout: 300000 });
await page.waitForTimeout(300);
check('Langlochlänge als neuer Parameter (8 mm)', (await field('langlochLaenge').inputValue()) === '8');
check('Spiel bleibt 0,8 mm', (await field('spiel').inputValue()) === '0,8');
check('Lochbreite bleibt 4 mm', (await field('lochBreite').inputValue()) === '4');
check('Änderungsliste mit Umbenennung', /Langlochbreite \(4 mm übernommen\)/.test(await page.getByTestId('changes').last().innerText().catch(() => '')), (await page.getByTestId('changes').last().innerText().catch(() => '')).replace(/\n/g, ' | '));
await view('Oben');
await page.screenshot({ path: join(out, '05-langloecher-draufsicht.png') });
await field('langlochLaenge').fill('11,5'); await field('langlochLaenge').press('Enter');
await page.waitForTimeout(400);
check('Langlochlänge lokal änderbar', (await page.getByTestId('stale').count()) === 0);

// 4b) Vorher/Nachher und Schnittansicht (Aktionen zeigt der ausgewählte Eintrag, UX-019)
await page.locator('li[data-entry="ai"] .e-title').last().click();
await page.getByTestId('compare').last().click();
check('Vorher/Nachher zeigt Vergleichsleiste', await page.getByTestId('comparebar').isVisible());
await page.screenshot({ path: join(out, '05b-vergleich.png') });
check('Vergleich an älterem Schritt zeigt genau diesen Stand mit Nummern (UX-071)', /Ansicht von Stand \d+/.test(await page.getByTestId('comparebar').innerText()) && /Stand \d+ \(vorher\)/.test(await page.getByTestId('comparebar').innerText()), (await page.getByTestId('comparebar').innerText()).replace(/\n/g, ' | '));
await page.getByRole('button', { name: /Vergleich beenden|Zurück zu aktuell/ }).click();
check('Vergleich lässt sich beenden', (await page.getByTestId('comparebar').count()) === 0);
await view('Iso');
await page.getByTestId('tool-cut').click();
await page.getByTestId('clipbar').getByRole('radio', { name: 'Y' }).click();
const clipLabel = await page.getByTestId('clipbar').innerText();
check('Schnittansicht mit Achse und Position', /Y = 0 mm/.test(clipLabel), clipLabel.replace(/\n/g, ' '));
await page.screenshot({ path: join(out, '05c-schnitt.png') });
await page.keyboard.press('Escape');
check('Schnitt lässt sich ausschalten', (await page.getByTestId('clipbar').count()) === 0);

// 5) STL-Export = Vorschau
check('Ohne Slicer ist die Primäraktion „3MF speichern“ (UX-043)', (await page.getByTestId('export-primary').innerText()).includes('3MF speichern'));
const dlStl = page.waitForEvent('download');
await page.keyboard.press('Control+Shift+E');
const stlPath = join(out, 'export.stl');
await (await dlStl).saveAs(stlPath);
const buf = readFileSync(stlPath);
const n = buf.readUInt32LE(80);
const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) { const v = buf.readFloatLE(84 + t * 50 + 12 + (k * 3 + c) * 4); mn[c] = Math.min(mn[c], v); mx[c] = Math.max(mx[c], v); }
const stlSize = mx.map((v, i) => Math.round((v - mn[i]) * 100) / 100);
check('STL-Maße = angezeigte Außenmaße', stlSize.join() === '81.6,70,23', `${stlSize.join(' × ')} mm, ${n} Dreiecke`);
await page.waitForTimeout(200);
check('Export steht im Verlauf mit Stand und Maßen', /STL exportiert \| Stand \d+ · 81,6 × 70 × 23 mm/.test(await hist()), (await hist()).slice(-160));

// 5b) 3MF-Export
await page.getByTestId('export-more').click();
const dl3 = page.waitForEvent('download');
await page.getByTestId('export-menu').getByRole('menuitem', { name: /3MF/ }).click();
const p3 = join(out, 'export.3mf');
await (await dl3).saveAs(p3);
const b3 = readFileSync(p3);
check('3MF-Export ist ZIP mit 3D/3dmodel.model', b3.subarray(0, 2).toString() === 'PK' && b3.includes('3D/3dmodel.model') && b3.includes('unit="millimeter"'), `${b3.length} Bytes`);

// 6) Speichern, neu laden, öffnen
const paramsBefore = await page.locator('input[data-param]').evaluateAll((els) => els.map((e) => `${e.dataset.param}=${e.value}`).join(';'));
const dimsBefore = await dims();
const dl = page.waitForEvent('download');
await page.keyboard.press('Control+s');
const projPath = join(out, 'projekt.morph');
await (await dl).saveAs(projPath);
check('Strg+S exportiert ein kompaktes .morph (ZIP)', readFileSync(projPath).subarray(0, 2).toString() === 'PK', `${readFileSync(projPath).length} Bytes`);
await page.waitForTimeout(1200); // automatisches Speichern abwarten
await page.reload();
await page.getByTestId('cli-status').filter({ hasText: 'bereit' }).first().waitFor();
await page.getByTestId('params').waitFor();
await page.waitForTimeout(300);
check('Nach Neustart ist das zuletzt offene Bauteil wieder da', (await dims()) === dimsBefore, await dims());
check('… samt Verlauf', /Erstellt: /.test(await hist()) && /STL exportiert/.test(await hist()));
await page.keyboard.press('Control+n');
await page.getByTestId('start').waitFor();
await page.getByTestId('lib-card').first().waitFor();
await page.keyboard.press('Control+z');
await page.waitForTimeout(400);
check('Strg+Z auf der Startansicht tut nichts', await page.getByTestId('start').isVisible());
await page.getByTestId('lib-card').first().click();
await page.getByTestId('params').waitFor({ timeout: 5000 }).catch(() => {});
check('Bauteil aus der Bibliothek wieder öffnen', (await dims().catch(() => '')) === dimsBefore);
await page.keyboard.press('Control+n');
const callsBeforeOpen = cliCalls();
await openVia(projPath);
await page.getByTestId('params').waitFor();
await page.waitForTimeout(300);
const paramsAfter = await page.locator('input[data-param]').evaluateAll((els) => els.map((e) => `${e.dataset.param}=${e.value}`).join(';'));
check('Geöffnetes Projekt: gleiche Parameter', paramsAfter === paramsBefore, paramsAfter);
check('Geöffnetes Projekt: gleiche Außenmaße', (await dims()) === dimsBefore, await dims());
check('Öffnen ohne Claude-Aufruf', cliCalls() === callsBeforeOpen);
await page.screenshot({ path: join(out, '06-projekt-geoeffnet.png') });

// 7) Zweites, anders aufgebautes Bauteil
// 6b) Neuteil-Erkennung statt Modusschalter
await prompt().fill('Erstelle einen Würfel mit 20 mm Kantenlänge');
await send();
await page.getByTestId('newpart-hint').waitFor({ timeout: 3000 }).catch(() => {});
check('Text nach neuem Teil: Hinweis statt stiller Änderung', await page.getByTestId('newpart-hint').isVisible() && cliCalls() === callsBeforeOpen);
await page.keyboard.press('Escape');
await prompt().fill('');

// 7) Zweites, anders aufgebautes Bauteil
await page.keyboard.press('Control+n');
await prompt().fill('Erstelle einen zylindrischen Abstandshalter, 10 mm hoch, Außendurchmesser 12 mm, mit einer Innenbohrung von 5,3 mm für M5. Höhe, Außendurchmesser und Innenbohrung sollen einstellbar sein.');
await send();
await page.locator('[data-derived="wand"]').first().waitFor({ timeout: 300000 }).catch(() => {});
await page.waitForTimeout(300);
const ids = await page.locator('input[data-param]').evaluateAll((els) => els.map((e) => e.dataset.param));
check('Abstandshalter hat eigene Parameter', ids.length >= 3 && !ids.includes('spiel'), ids.join(', '));
check('Abstandshalter Außenmaße 12 × 12 × 10 mm', (await dims()).includes('12 × 12 × 10 mm'), await dims());
const hoehe = ids.find((i) => /hoehe/i.test(i));
if (hoehe) { await field(hoehe).fill('25'); await field(hoehe).press('Enter'); await page.waitForTimeout(300); check('Höhe auf 25 mm geändert', (await dims()).includes('12 × 12 × 25 mm'), await dims()); }
await page.screenshot({ path: join(out, '07-abstandshalter.png') });

// 8) Rückfrage (nur mit Test-Double deterministisch)
if (logDir) {
  await page.keyboard.press('Control+n');
  await prompt().fill('Ein kleines Gehäuse für eine Platine');
  await send();
  await page.getByTestId('qform').waitFor();
  check('Rückfrage als Formular auf der Startansicht', (await page.getByTestId('qform').innerText()).includes('Innenmaße'));
  await page.screenshot({ path: join(out, '08-rueckfrage.png') });
  { const pos = await page.getByTestId('qform').evaluate((el) => { const r = el.getBoundingClientRect(); const h = document.querySelector('.start h1')?.getBoundingClientRect(); return { pos: getComputedStyle(el).position, top: Math.round(r.top), h1: h ? Math.round(h.bottom) : -1 }; });
    check('Rückfrage auf der Startansicht liegt im Fluss unter der Überschrift (Nachaudit)', pos.pos !== 'absolute' && pos.top >= pos.h1 && pos.h1 > 0, JSON.stringify(pos)); }
  const before = cliCalls();
  await page.getByTestId('qform').getByRole('button', { name: '60 × 40 × 20 mm' }).click();
  await page.getByTestId('q-send').click();
  await page.getByTestId('progress').waitFor();
  await page.getByTestId('progress').waitFor({ state: 'detached', timeout: 60000 });
  check('Antwort aus dem Formular je Frage an Claude (UX-005)', cliCalls() === before + 1 && /Antwort: 60 × 40 × 20 mm/.test(readFileSync(join(logDir, readdirSync(logDir).sort().at(-1)), 'utf8')));
}

// 9) Vorlagen-Galerie: sofort bearbeitbar, ohne Claude
const callsBeforeTpl = cliCalls();
await page.getByTestId('project-menu').click();
await page.getByTestId('menu-templates').click();
await page.getByTestId('gallery').waitFor();
await page.waitForTimeout(800);
await page.screenshot({ path: join(out, '09-vorlagen.png') });
await page.getByTestId('gallery').locator('.tcard').filter({ hasText: 'Winkel' }).first().click();
await page.waitForTimeout(300);
check('Vorlage geladen, ohne Claude-Aufruf', (await page.getByTestId('gallery').count()) === 0 && (await page.locator('input[data-param]').count()) >= 3 && cliCalls() === callsBeforeTpl, await dims());

// 10) Messwerkzeug (Draufsicht auf die Vorlage)
await view('Oben');
await page.getByTestId('tool-measure').click();
const vb = await page.getByTestId('viewer').boundingBox();
await page.mouse.click(vb.x + vb.width / 2 - 40, vb.y + vb.height / 2);
await page.mouse.click(vb.x + vb.width / 2 + 40, vb.y + vb.height / 2);
await page.waitForTimeout(200);
const mtxt = (await page.getByTestId('measurebar').innerText()).replace(/\n/g, ' ');
check('Messen: zwei Punkte ergeben Abstand mit ΔX/ΔY/ΔZ', /\d mm/.test(mtxt) && /ΔZ 0/.test(mtxt) && await page.getByTestId('measure-label').isVisible(), mtxt);
await page.screenshot({ path: join(out, '10-messen.png') });
await page.keyboard.press('Escape');
check('Esc beendet das Messen', (await page.getByTestId('measurebar').count()) === 0);

// 10b) Elemente per Drag & Drop und per Klick (Draufsicht auf den Winkel)
const callsBeforeEl = cliCalls();
await page.keyboard.press('i');
await page.getByRole('radio', { name: 'M4' }).click();
const vb2 = await page.getByTestId('viewer').boundingBox();
await page.dragAndDrop('[data-element="senkkopf"]', '[data-testid="viewer"] canvas', { targetPosition: { x: vb2.width / 2 - 60, y: vb2.height / 2 } });
await page.waitForTimeout(400);
const grpText = await page.locator('[data-group^="Senkbohrung M4"]').innerText().catch(() => '');
check('Drag & Drop: Senkbohrung M4 mit Positionsparametern', /Abstand X von Flächenmitte/.test(grpText), grpText.replace(/\n/g, ' | ').slice(0, 120));
check('Drag & Drop ohne Claude-Aufruf, weiterhin ein Körper', cliCalls() === callsBeforeEl && (await page.getByTestId('checks').innerText()).includes('Ein zusammenhängender Körper'));
await page.locator('[data-element="langloch"]').click();
check('Klick wählt Element, Hinweisleiste erscheint', await page.getByTestId('placebar').isVisible());
await page.mouse.click(vb2.x + vb2.width / 2 + 60, vb2.y + vb2.height / 2);
await page.waitForTimeout(400);
check('Klick auf Fläche fügt Langloch ein', (await page.locator('[data-group^="Langloch"]').count()) === 1);
const xField = page.locator('[data-group^="Senkbohrung M4"] input[data-param$="X"]');
await xField.fill('-12'); await xField.press('Enter');
await page.waitForTimeout(300);
check('Position lässt sich als Parameter ändern', (await page.getByTestId('stale').count()) === 0);
await page.screenshot({ path: join(out, '10b-elemente.png') });
await page.getByRole('button', { name: /^„Langloch.*entfernen$/ }).click();
check('Element lässt sich entfernen', (await page.locator('[data-group^="Langloch"]').count()) === 0);
await page.locator('.insp .ph h2').click();
await page.keyboard.press('Control+z');
await page.waitForTimeout(300);
check('Strg+Z holt entferntes Element zurück', (await page.locator('[data-group^="Langloch"]').count()) === 1);

// 10c) Zusatzwunsch: eigener Bohrungsdurchmesser beim Einfügen, Werkzeug bleibt aktiv
if (!(await page.getByTestId('palette').isVisible())) await page.keyboard.press('i');
await page.locator('[data-element="durchgang"]').click();
await page.getByRole('radio', { name: 'M3' }).click();
check('Ø-Feld zeigt Normwert M3 (3,4 mm)', (await page.getByTestId('insert-diameter').inputValue()) === '3,4');
await page.getByTestId('insert-diameter').fill('4,5');
await page.screenshot({ path: join(out, 'DBG.png') }); await page.mouse.click(vb2.x + vb2.width / 2 + 180, vb2.y + vb2.height / 2);
await page.waitForTimeout(400);
const dIn = page.locator('[data-group^="Durchgangsbohrung M3"] input[data-param$="D"]');
check('Eingefügte Bohrung hat Ø 4,5 mm als änderbares Maß', (await dIn.count()) === 1 && (await dIn.inputValue()) === '4,5', await dIn.inputValue().catch(() => '–'));
check('Einfügen-Werkzeug bleibt nach dem Klick aktiv', await page.getByTestId('placebar').isVisible());
await dIn.fill('2,8'); await dIn.press('Enter'); await page.waitForTimeout(400);
check('Bohrungsdurchmesser rechts nachträglich änderbar', (await page.getByTestId('stale').count()) === 0);
await page.keyboard.press('Escape');
await page.keyboard.press('Escape');
check('Esc beendet das Einfügen', (await page.getByTestId('placebar').count()) === 0);

// 11) Bild als Eingabe
if (logDir) {
  await page.keyboard.press('Control+n');
  const fcImg = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Skizze oder Foto' }).click();
  const pngPath = join(out, 'skizze.png');
  writeFileSync(pngPath, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
  await (await fcImg).setFiles(pngPath);
  await page.waitForTimeout(300);
  await prompt().fill('Bauteil wie auf der Skizze');
  await send();
  await page.getByTestId('progress').waitFor({ state: 'detached', timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(300);
  const last = JSON.parse(readFileSync(join(logDir, readdirSync(logDir).sort().at(-1)), 'utf8'));
  check('Bild wird an Claude übergeben', last.hasImage === true && last.args.includes('stream-json'), (await dims()));
}

// 12) Import: STL mit Bohrung per Drag & Drop, STEP über OpenCascade, Folgeprompt, Speichern/Öffnen mit eingebettetem Netz
{
  // STL eines Quaders 40 × 30 × 8 mm
  const box = [[0,0,0],[40,0,0],[40,30,0],[0,30,0],[0,0,8],[40,0,8],[40,30,8],[0,30,8]];
  const faces = [[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]];
  const stl = Buffer.alloc(84 + faces.length * 50); stl.writeUInt32LE(faces.length, 80);
  faces.forEach((f, i) => f.forEach((vi, k) => box[vi].forEach((c, j) => stl.writeFloatLE(c + 100, 84 + i * 50 + 12 + k * 12 + j * 4))));
  const stlPath = join(out, 'platte.stl'); writeFileSync(stlPath, stl);
  await importVia(stlPath);
  await page.getByTestId('computing').waitFor({ state: 'detached', timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(500);
  check('STL-Import: Außenmaße 40 × 30 × 8 mm, Netz geschlossen', (await dims()).includes('40 × 30 × 8 mm') && /geschlossen: Bohrungen/.test(await hist()), await dims());
  await field('groesseZ').fill('12'); await field('groesseZ').press('Enter'); await page.waitForTimeout(1200);
  check('Import auf Maß skalieren: Höhe 12 mm, proportional → 60 × 45 × 12 mm', (await dims()).includes('60 × 45 × 12 mm') && (await field('groesseX').inputValue()) === '60', await dims());
  check('Maßstab wird angezeigt (150 %)', (await derived('massstabZ')) === '150 %', await derived('massstabZ'));
  check('Proportionale Änderung ist ein Verlaufseintrag', /Höhe \(Z\) 12 mm, proportional/.test(await hist()));
  await page.getByTestId('ratio-lock').click();
  await field('groesseX').fill('80'); await field('groesseX').press('Enter'); await page.waitForTimeout(1200);
  check('Kettenschloss offen: nur die Breite ändert sich (80 × 45 × 12 mm)', (await dims()).includes('80 × 45 × 12 mm'), await dims());
  await field('groesseX').fill('60'); await field('groesseX').press('Enter'); await page.waitForTimeout(1200);
  await page.getByTestId('ratio-lock').click();
  await view('Oben');
  await page.waitForTimeout(200);
  await page.keyboard.press('i');
  const vb3 = await page.getByTestId('viewer').boundingBox();
  await page.dragAndDrop('[data-element="durchgang"]', '[data-testid="viewer"] canvas', { targetPosition: { x: vb3.width / 2 + 30, y: vb3.height / 2 } });
  await page.getByTestId('computing').waitFor({ state: 'detached', timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(800);
  check('Bohrung auf importiertem Netz (feste Koordinaten)', (await page.locator('[data-group^="Durchgangsbohrung"] input[data-param$="X"]').count()) === 1 && (await page.getByTestId('checks').innerText()).includes('Ein zusammenhängender Körper'), (await hist()).slice(-120));
  await page.keyboard.press('Escape');
  check('Bohrtiefe = gemessene Materialstärke (12 mm)', (await field('bohrung1Tiefe').inputValue()) === '12', await field('bohrung1Tiefe').inputValue());
  await page.screenshot({ path: join(out, '12-import-stl.png') });
  if (logDir) {
    await prompt().fill('Oben mittig eine M4-Bohrung');
    await send();
    if (await page.getByTestId('newpart-hint').isVisible().catch(() => false)) await page.getByTestId('newpart-no').click();
    await page.getByTestId('progress').waitFor({ state: 'detached', timeout: 60000 }).catch(() => {});
    await page.getByTestId('computing').waitFor({ state: 'detached', timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(500);
    const lastP = JSON.parse(readFileSync(join(logDir, readdirSync(logDir).sort().at(-1)), 'utf8')).prompt;
    check('Folgeprompt mit Netz: Kenndaten statt Dreiecke an Claude, Modell übernommen', /import1: „platte“, 40 × 30 × 8 mm/.test(lastP) && lastP.length < 40000 && /M4-Bohrung oben mittig/.test(await hist()), `${lastP.length} Zeichen`);
  }
  // Speichern + Öffnen mit eingebettetem Netz
  const dlP = page.waitForEvent('download');
  await page.keyboard.press('Control+s');
  const pp = join(out, 'import-projekt.morph'); await (await dlP).saveAs(pp);
  const pj = readFileSync(pp);
  const dimsSaved = await dims();
  await page.keyboard.press('Control+n');
  await openVia(pp);
  await page.getByTestId('computing').waitFor({ state: 'detached', timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(800);
  check('Projekt mit eingebettetem Netz speichern und öffnen (.morph mit Netzdatei)', pj.includes('meshes/import1.bin') && (await dims()) === dimsSaved, await dims());
  // 3MF: eigener Export (ein Objekt) und Projekt mit zwei Objekten (Auswahl)
  await importVia(join(out, 'export.3mf'));
  await page.getByTestId('computing').waitFor({ state: 'detached', timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(500);
  check('3MF-Import (eigener Export) mit gleichen Außenmaßen, Netz als geschlossen erkannt', (await dims()).includes('81,6 × 70 × 23 mm') && /geschlossen: Bohrungen/.test(await hist()), await dims());
  const cubeXml = (s) => `<mesh><vertices>${[[0,0,0],[s,0,0],[s,s,0],[0,s,0],[0,0,s],[s,0,s],[s,s,s],[0,s,s]].map(([x,y,z]) => `<vertex x="${x}" y="${y}" z="${z}"/>`).join('')}</vertices><triangles>${[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]].map(([a,b,c]) => `<triangle v1="${a}" v2="${b}" v3="${c}"/>`).join('')}</triangles></mesh>`;
  const model = `<?xml version="1.0"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1" name="Würfel klein" type="model">${cubeXml(10)}</object><object id="2" name="Würfel groß" type="model">${cubeXml(25)}</object></resources><build><item objectid="1"/><item objectid="2" transform="1 0 0 0 1 0 0 0 1 40 0 0"/></build></model>`;
  const files = [['3D/3dmodel.model', Buffer.from(model)]];
  const zparts = [], zcent = []; let zoff = 0;
  for (const [n, d] of files) { const nb = Buffer.from(n); const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(d.length, 22); h.writeUInt16LE(nb.length, 26); zparts.push(h, nb, d); const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(d.length, 24); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(zoff, 42); zcent.push(c, nb); zoff += 30 + nb.length + d.length; }
  const zcd = Buffer.concat(zcent); const zend = Buffer.alloc(22); zend.writeUInt32LE(0x06054b50, 0); zend.writeUInt16LE(files.length, 8); zend.writeUInt16LE(files.length, 10); zend.writeUInt32LE(zcd.length, 12); zend.writeUInt32LE(zoff, 16);
  const multiPath = join(out, 'zwei-objekte.3mf'); writeFileSync(multiPath, Buffer.concat([...zparts, zcd, zend]));
  await importVia(multiPath);
  await page.getByTestId('pick3mf').waitFor({ timeout: 10000 });
  await page.screenshot({ path: join(out, '12c-3mf-auswahl.png') });
  await page.getByTestId('pick3mf').getByRole('button', { name: /Würfel groß/ }).click();
  await page.getByTestId('computing').waitFor({ state: 'detached', timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(500);
  check('3MF mit zwei Objekten: Auswahl, einzelnes Objekt 25 × 25 × 25 mm', (await dims()).includes('25 × 25 × 25 mm'), await dims());
  await importVia(multiPath);
  await page.getByTestId('pick3mf').getByRole('button', { name: 'Alle zusammen übernehmen' }).click();
  await page.getByTestId('computing').waitFor({ state: 'detached', timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(500);
  check('3MF: alle zusammen (65 × 25 × 25 mm)', (await dims()).includes('65 × 25 × 25 mm'), await dims());
  // STEP
  const stepSrc = join(process.cwd(), 'node_modules/occt-import-js/test/testfiles/cube-10x10mm/Cube 10x10.stp');
  await importVia(stepSrc);
  await page.getByTestId('computing').waitFor({ state: 'detached', timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(800);
  check('STEP-Import über OpenCascade: Würfel 10 × 10 × 10 mm', (await dims()).includes('10 × 10 × 10 mm'), await dims());
  await page.screenshot({ path: join(out, '12b-import-step.png') });
}

// 13) Einstellungen: sofortige Auswahl wird vom Nachladen nicht überschrieben
await page.getByTestId('project-menu').click();
await page.getByTestId('menu-settings').click();
await page.getByTestId('settings-dialog').getByRole('radio', { name: 'Dunkel' }).click();
await page.waitForTimeout(1500);
check('Einstellungen: Auswahl bleibt nach dem Nachladen erhalten', (await page.getByTestId('settings-dialog').getByRole('radio', { name: 'Dunkel' }).getAttribute('aria-checked')) === 'true');
check('Einstellungen: kein „nicht erreichbar“ bei laufendem Dienst', !(await page.getByTestId('settings-dialog').innerText()).includes('nicht erreichbar'));
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
check('Abbrechen nimmt die Vorschau des Farbschemas zurück', (await page.evaluate(() => document.documentElement.dataset.theme)) === 'light');

// 14) Sofortschutz (Schritt 1 des Audit-Plans)
{
  // UX-004: jeder Dialog schließt mit genau einem Esc
  const oneEsc = async (open, testid) => { await open(); await page.getByTestId(testid).waitFor(); await page.waitForTimeout(250); const tipShown = await page.locator('.tip').count(); await page.keyboard.press('Escape'); await page.waitForTimeout(250); return (await page.getByTestId(testid).count()) === 0 && tipShown === 0; };
  const escOk = [
    await oneEsc(() => menu('Tastenkürzel'), 'shortcuts'),
    await oneEsc(async () => { await page.getByTestId('project-menu').click(); await page.getByTestId('menu-settings').click(); }, 'settings-dialog'),
    await oneEsc(async () => { await page.getByTestId('project-menu').click(); await page.getByTestId('menu-templates').click(); }, 'gallery'),
    await oneEsc(async () => { await page.getByTestId('project-menu').click(); await page.getByRole('menuitem', { name: /Papierkorb/ }).click(); }, 'trash-dialog'),
  ];
  check('Esc schließt Kürzel-, Einstellungs-, Vorlagen- und Papierkorb-Dialog beim ersten Druck, ohne Tooltip', escOk.every(Boolean), escOk.join(','));

  // UX-001: zwei Neustarts hintereinander verlieren nichts
  const loadTpl = async (id) => { await page.getByTestId('project-menu').click(); await page.getByTestId('menu-templates').click(); await page.locator(`[data-template="${id}"]`).first().click(); await page.getByTestId('params').waitFor(); await page.waitForTimeout(400); };
  await loadTpl('winkel');
  const winkelDims = await dims();
  check('Vorlage: kein Text behauptet, Claude habe Werte ergänzt (UX-023)', !/Claude ergänzt/.test(await page.locator('aside').last().innerText()));
  await loadTpl('rohrschelle');
  await page.keyboard.press('Control+n');
  await page.waitForTimeout(800);
  await page.getByTestId('lib-card').first().waitFor();
  const libTitles = await page.getByTestId('lib-card').allInnerTexts();
  check('Zwei Neustarts: beide vorigen Bauteile sind in der Bibliothek', libTitles.some((t) => t.startsWith('Winkel')) && libTitles.some((t) => t.startsWith('Rohrschelle')), libTitles.slice(0, 3).join(' | ').replace(/\n/g, ' '));
  await page.getByTestId('lib-card').filter({ hasText: 'Winkel' }).first().click();
  await page.getByTestId('params').waitFor(); await page.waitForTimeout(500);
  check('Bauteil aus der Bibliothek öffnet mit seinen Maßen', (await dims()) === winkelDims, await dims());
  check('Fenstertitel nennt das Bauteil', (await page.title()) === 'Winkel – MorphSmith', await page.title());
  check('Kein Hinweistext behauptet mehr „bleibt im Verlauf“', !(await page.content()).includes('bleibt im Verlauf'));

  // UX-032: Plakette zeigt Befunde auch ohne Bauteil-Spalte
  await page.getByRole('button', { name: 'Bauteil-Spalte ausblenden' }).click();
  await page.locator('.check.ok, .check.warn').first().waitFor({ state: 'detached', timeout: 2000 }).catch(() => {});
  await page.waitForTimeout(600);
  await page.getByTestId('print-pill').click();
  check('Druckbarkeits-Plakette öffnet die Befunde ohne Bauteil-Spalte', await page.getByTestId('checks-pop').isVisible().catch(() => false));
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Bauteil-Spalte einblenden' }).click();
  await page.getByTestId('params').waitFor();

  // UX-002: fehlgeschlagene Sicherung wird sichtbar
  await page.route('**/api/library/*', (r) => (r.request().method() === 'PUT' ? r.fulfill({ status: 500, body: 'kaputt' }) : r.continue()));
  await page.locator('input[data-param]').first().fill('33'); await page.locator('input[data-param]').first().press('Enter');
  await page.locator('input[data-param]').first().press('Enter');
  await page.waitForTimeout(2000);
  check('Fehlgeschlagene automatische Sicherung zeigt die Kopfzeile innerhalb von 2 s', /fehlgeschlagen/.test(await page.getByTestId('savestate').innerText()), await page.getByTestId('savestate').innerText());
  await page.unroute('**/api/library/*');
  await page.locator('input[data-param]').first().fill('34'); await page.locator('input[data-param]').first().press('Enter');
  await page.locator('input[data-param]').first().press('Enter');
  await page.waitForTimeout(1500);
  check('Nach erfolgreicher Sicherung verschwindet die Warnung', !/fehlgeschlagen/.test(await page.getByTestId('savestate').innerText()));

  if (logDir) {
    // UX-010 + UX-063: Fehler mit verständlichem Text, Prompt bleibt, „Erneut versuchen“
    await prompt().fill('NUTZUNGSLIMIT Abstandshalter mit Bohrung');
    await page.getByTestId('send-new').click();
    await page.locator('[data-entry="note"]').last().waitFor({ timeout: 20000 });
    await page.waitForTimeout(300);
    const errEntry = await page.locator('[data-entry="note"]').last().innerText();
    check('Nutzungslimit: verständlicher Titel mit Freigabezeit, Rohtext nur in den Details', /Nutzungslimit von Claude erreicht/.test(errEntry) && /Wieder verfügbar ab/.test(errEntry) && !/usage limit reached/.test(errEntry.split('Technische Details')[0]), errEntry.slice(0, 140).replace(/\n/g, ' | '));
    check('Nach dem Fehler steht der Text wieder in der Eingabezeile', (await prompt().inputValue()) === 'NUTZUNGSLIMIT Abstandshalter mit Bohrung');
    check('Fehlereintrag hat „Erneut versuchen“', await page.getByTestId('retry').isVisible());
    check('Kein Text der Oberfläche nennt npm, Backend oder einen HTTP-Status', !/npm|Backend|Fehler 50\d|HTTP 50\d/.test(await page.locator('body').innerText()));
    await prompt().fill('');

    // UX-003: Abbrechen gibt die CLI sofort frei
    await prompt().fill('LANGSAM Abstandshalter');
    await page.getByTestId('send-new').click();
    await page.getByTestId('progress').waitFor();
    await page.waitForTimeout(1000);
    await page.getByTestId('progress').getByRole('button', { name: 'Abbrechen' }).click();
    await page.getByTestId('progress').waitFor({ state: 'detached', timeout: 5000 });
    check('Nach dem Abbrechen steht der Text wieder in der Eingabezeile', (await prompt().inputValue()) === 'LANGSAM Abstandshalter');
    await prompt().fill('Abstandshalter 12 mm');
    const t0 = Date.now();
    await page.getByTestId('send-new').click();
    await page.getByTestId('progress').waitFor({ state: 'detached', timeout: 20000 });
    await page.waitForTimeout(300);
    const lastNote = await page.locator('[data-entry]').last().innerText();
    check('Neue Anfrage direkt nach dem Abbrechen wird angenommen', !/läuft schon|bereits/.test(lastNote) && Date.now() - t0 < 15000, `${Date.now() - t0} ms`);
  }

  // UX-070: Renderfehler zeigt eine Fehlerseite; Neu laden stellt das Bauteil wieder her
  const before = await dims();
  await page.waitForTimeout(1200); // Sicherung abwarten
  const errsBefore = consoleErrors.length;
  await page.evaluate(() => { window.__msCrash = true; });
  await page.locator('input[data-param]').first().fill('35'); await page.locator('input[data-param]').first().press('Enter');
  await page.getByTestId('crash').waitFor({ timeout: 5000 }).catch(() => {});
  check('Renderfehler zeigt die Fehlerseite statt einer weißen Seite', await page.getByTestId('crash').isVisible().catch(() => false));
  await page.evaluate(() => { window.__msCrash = false; });
  consoleErrors.splice(errsBefore); // der absichtliche Absturz protokolliert Fehler in der Konsole
  await page.reload();
  await page.getByTestId('params').waitFor({ timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(800);
  check('Nach „Neu laden“ ist das Bauteil wiederhergestellt', (await page.getByTestId('params').count()) > 0 && (await dims()) === before, await dims().catch(() => '–'));

  // UX-063: zu langer Text lässt sich nicht senden
  await prompt().fill('x'.repeat(4500));
  check('4500 Zeichen: Senden gesperrt, Hinweis nennt die Grenze', (await page.getByTestId('send').isDisabled()) && /4\.000/.test(await page.getByTestId('prompt-length').innerText()), await page.getByTestId('prompt-length').innerText().catch(() => ''));
  await prompt().fill('');

  // UX-036: ohne Internet zeigt der Status das und sperrt das Senden
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  await page.waitForTimeout(200);
  await prompt().fill('Bohrung vergrößern');
  check('Offline: Status „Keine Internetverbindung“, Ändern gesperrt', /Keine Internetverbindung/.test(await page.getByTestId('cli-status').first().innerText()) && await page.getByTestId('send').isDisabled());
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.waitForTimeout(200);
  check('Wieder online: Ändern freigegeben', !(await page.getByTestId('send').isDisabled()));
  await prompt().fill('');
}

// 15) Ergebnis an Bauteil und Stand gebunden (Schritt 2, UX-066)
if (logDir) {
  const loadTpl2 = async (id) => { await page.getByTestId('project-menu').click(); await page.getByTestId('menu-templates').click(); await page.locator(`[data-template="${id}"]`).first().click(); await page.getByTestId('params').waitFor(); await page.waitForTimeout(400); };
  await loadTpl2('u-halter');
  await prompt().fill('WARTEN Bohrungen durch Langlöcher ersetzen');
  await send();
  await page.getByTestId('progress').waitFor();
  await loadTpl2('winkel');
  await page.getByTestId('progress').waitFor({ state: 'detached', timeout: 20000 });
  await page.waitForTimeout(400);
  check('Vorlage in der Wartezeit geladen: Ergebnis landet nicht im neuen Bauteil, sondern wird angeboten', (await page.locator('.ttl-in').inputValue()) === 'Winkel' && !/Langloch/i.test(await hist()) && await page.getByTestId('offer').isVisible(), await page.locator('.ttl-in').inputValue());
  await page.getByTestId('offer-new').click();
  await page.waitForTimeout(500);
  check('„Als neues Bauteil öffnen“ öffnet das Ergebnis', /Langloch/i.test(await page.locator('.ttl-in').inputValue() + ' ' + await hist()), await page.locator('.ttl-in').inputValue());
  // Rückgängig in der Wartezeit
  await loadTpl2('abstandshalter');
  await page.locator('input[data-param]').first().fill('5'); await page.locator('input[data-param]').first().press('Enter');
  await page.locator('input[data-param]').first().press('Enter');
  await page.waitForTimeout(400);
  await prompt().fill('WARTEN Abstandshalter daraus machen');
  await send();
  if (await page.getByTestId('newpart-hint').isVisible().catch(() => false)) await page.getByTestId('newpart-no').click();
  await page.getByTestId('progress').waitFor();
  await page.getByTestId('undo').click();
  await page.getByTestId('progress').waitFor({ state: 'detached', timeout: 20000 });
  await page.waitForTimeout(400);
  check('Rückgängig in der Wartezeit: Ergebnis wird angeboten, nicht auf den älteren Stand geschrieben', await page.getByTestId('offer').isVisible() && await page.getByTestId('offer-apply').isVisible(), (await hist()).slice(-200));
  if (await page.getByTestId('offer').isVisible()) await page.getByRole('button', { name: 'Ergebnis verwerfen' }).click();
}

// 16) Bibliothek: schnell schließen, Papierkorb (Schritt 3, UX-011)
{
  await page.keyboard.press('Control+n');
  await page.getByTestId('lib-card').first().waitFor();
  await page.getByTestId('lib-card').filter({ hasText: 'Winkel' }).first().click();
  await page.getByTestId('params').waitFor(); await page.waitForTimeout(1200);
  const f = page.locator('input[data-param]').first();
  await f.fill('27'); await f.press('Enter');
  await page.waitForTimeout(100);
  await page.reload(); // innerhalb von 100 ms „schließen“
  await page.getByTestId('params').waitFor({ timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(500);
  check('Maß ändern und sofort schließen: nach dem Neustart ist die Änderung da', (await page.locator('input[data-param]').first().inputValue().catch(() => '')) === '27', await page.locator('input[data-param]').first().inputValue().catch(() => '–'));
  await page.keyboard.press('Control+n');
  await page.getByTestId('lib-card').first().waitFor();
  const libCount = async () => Number((await page.locator('.lib-h .small').innerText()).match(/\d+/)[0]);
  const before = await libCount();
  const victim = page.locator('.lib-item').filter({ hasText: 'Rohrschelle' }).first();
  await victim.hover();
  await victim.getByRole('button', { name: /Papierkorb/ }).click();
  await page.waitForTimeout(400);
  check('Löschen verschiebt in den Papierkorb', (await libCount()) === before - 1, `${before} → ${await libCount()}`);
  await page.getByTestId('open-trash').click();
  await page.getByTestId('trash-restore').first().click();
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  check('Wiederherstellen aus dem Papierkorb', (await libCount()) === before);
  await page.screenshot({ path: join(out, '16-bibliothek.png') });
}

// 17) Schritt 4: Rückfrage blockiert nicht, Fortschritt in Phasen, Hand-Werte, Fähigkeiten, Einstellungen
if (logDir) {
  const lastPrompt = () => JSON.parse(readFileSync(join(logDir, readdirSync(logDir).sort().at(-1)), 'utf8')).prompt;
  const waitDone = async () => { await page.getByTestId('progress').waitFor({ state: 'detached', timeout: 30000 }); await page.waitForTimeout(400); };
  await page.keyboard.press('Control+n');
  await page.getByTestId('start').waitFor();
  const caps = await page.getByTestId('caps').innerText().catch(() => '');
  check('Startansicht nennt Fähigkeiten und mindestens zwei Grenzen (UX-029)', /Gut für/.test(caps) && /Nicht möglich:.*Gewinde.*,/.test(caps), caps.slice(0, 120));
  // Neues Teil per Text, dann am Teil von Hand ändern
  await prompt().fill('U-Halter für ein Netzteil');
  await send();
  await waitDone();
  await field('wandstaerke').fill('4'); await field('wandstaerke').press('Enter');
  await page.waitForTimeout(400);
  check('Von Hand geändertes Maß trägt ein eigenes Symbol (nicht das Schloss)', (await page.locator('[data-field="wandstaerke"] [data-testid="manual"]').count()) === 1);
  await prompt().fill('Bohrungen durch Langlöcher ersetzen');
  await send();
  if (await page.getByTestId('newpart-hint').isVisible().catch(() => false)) await page.getByTestId('newpart-no').click();
  await waitDone();
  check('Hand-Wert geht als „beibehalten“ an Claude und bleibt erhalten (UX-028)', /von Hand eingestellte Werte[^\n]*wandstaerke/i.test(lastPrompt()) && (await field('wandstaerke').inputValue()) === '4', (await field('wandstaerke').inputValue()));
  await field('wandstaerke').fill('4,5'); await field('wandstaerke').press('Enter');
  await page.waitForTimeout(400);
  await prompt().fill('ZURUECKSETZEN Kanten auf Standard');
  await send();
  if (await page.getByTestId('newpart-hint').isVisible().catch(() => false)) await page.getByTestId('newpart-no').click();
  await waitDone();
  const ov = await page.getByTestId('overrode').last().innerText().catch(() => '');
  check('Ändert Claude einen Hand-Wert, zeigt der Verlauf das mit „Meine Werte wiederherstellen“', /Wandstärke 4,5 → 3/.test(ov) && await page.getByTestId('restore-mine').isVisible().catch(() => false), ov.replace(/\n/g, ' ') || (await hist()).slice(-400));
  await page.getByTestId('restore-mine').click();
  await page.waitForTimeout(500);
  check('„Meine Werte wiederherstellen“ setzt 4,5 mm zurück', (await field('wandstaerke').inputValue()) === '4,5', await field('wandstaerke').inputValue());
  await prompt().fill('alles 20 % größer');
  await send();
  if (await page.getByTestId('newpart-hint').isVisible().catch(() => false)) await page.getByTestId('newpart-no').click();
  await waitDone();
  check('„alles 20 % größer“ schützt keine Werte', !/von Hand eingestellte Werte/i.test(lastPrompt()));

  // Rückfrage über der Eingabezeile, Verlauf zu, verschiedene Breiten
  if (await page.getByTestId('history').isVisible().catch(() => false)) await page.getByRole('button', { name: 'Verlauf ausblenden' }).click().catch(() => {});
  await prompt().fill('Ein Gehäuse für eine Platine');
  await page.getByTestId('send-new').click();
  await page.getByTestId('qform').waitFor({ timeout: 20000 });
  const vis = [];
  for (const w of [1000, 1280, 1426]) {
    await page.setViewportSize({ width: w, height: 800 }); await page.waitForTimeout(250);
    const b = await page.getByTestId('qform').boundingBox();
    vis.push(!!b && b.y >= 0 && b.y + 40 < 800 && b.x >= 0 && b.x + b.width <= w + 1);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  check('Rückfrage-Formular bei 1000, 1280 und 1426 px ohne Verlauf sichtbar', vis.every(Boolean), vis.join(','));
  await page.screenshot({ path: join(out, '17-rueckfrage-formular.png') });
  await prompt().fill('Spiel 0,8 mm');
  await send();
  if (await page.getByTestId('newpart-hint').isVisible().catch(() => false)) await page.getByTestId('newpart-no').click();
  await waitDone();
  check('Während der Rückfrage ändert die Eingabezeile das aktuelle Bauteil; Rückfrage bleibt offen', /Änderungswunsch: Spiel 0,8 mm/.test(lastPrompt()) && await page.getByTestId('qform').isVisible());
  await page.getByTestId('q-suggest').click();
  await waitDone();
  check('„Claude soll Werte vorschlagen“ erstellt das Teil und schließt das Formular', (await page.getByTestId('qform').count()) === 0 && /Vorschlagswerte|ersten Entwurf/.test(lastPrompt()));

  // Fortschritt in Phasen mit Korrekturrunde
  await prompt().fill('WARTEN KAPUTT Abstandshalter');
  await page.getByTestId('send-new').click();
  await page.locator('[data-step="repair"]').waitFor({ timeout: 15000 }).catch(() => {});
  const steps = await page.getByTestId('gen-steps').first().innerText().catch(() => '');
  check('Fortschritt zeigt „Korrektur angefordert (2/2)“ mit Grund und Zeit je Schritt (UX-022)', /Claude entwirft\s*\d+ s/.test(steps) && /Antwort wird geprüft\s*\d+ s/.test(steps) && /Korrektur angefordert \(2\/2\): \S+/.test(steps), steps.replace(/\n/g, ' | '));
  await page.screenshot({ path: join(out, '17-fortschritt.png') });
  await waitDone();

  // Einstellungen: Modell testen, Protokoll
  await page.getByTestId('project-menu').click(); await page.getByTestId('menu-settings').click();
  await page.getByTestId('settings-dialog').waitFor();
  await page.getByTestId('model-select').selectOption('*');
  await page.getByTestId('model-custom').fill('gpt-4');
  await page.getByTestId('cli-test').click();
  await page.getByTestId('cli-test-result').waitFor({ timeout: 15000 });
  check('Ungültiger Modellname wird beim Testen gemeldet (UX-049)', /ungültig/.test(await page.getByTestId('cli-test-result').innerText()), await page.getByTestId('cli-test-result').innerText());
  await page.getByTestId('model-select').selectOption('sonnet');
  await page.getByTestId('cli-test').click();
  await page.getByTestId('cli-test-result').waitFor({ timeout: 15000 });
  check('Gültiges Modell: Verbunden mit Antwortzeit und Version', /Verbunden: sonnet antwortet in [\d,.]+ s · CLI 9\.9\.9/.test(await page.getByTestId('cli-test-result').innerText()), await page.getByTestId('cli-test-result').innerText());
  await page.getByTestId('genlog-open').click();
  await page.getByTestId('genlog').waitFor();
  const rows = await page.getByTestId('genlog').locator('tbody tr').count();
  check('Protokoll zeigt die letzten Anfragen mit Dauer und Versuchen (UX-050)', rows >= 3 && /2\s*$/m.test(await page.getByTestId('genlog').innerText()), `${rows} Zeilen`);
  await page.screenshot({ path: join(out, '17-einstellungen.png') });
  await page.getByRole('button', { name: 'Abbrechen' }).click();
}

// 18) Schritt 5: großes Netz, Druckerprofil, Bohrungsmaß aus dem Profil, Befunde im Modell
{
  // Kugel mit ca. 400 000 Dreiecken als binäre STL
  const lat = 447, lon = 894, R = 20; const tri = [];
  const P = (i, j) => { const t = Math.PI * i / lat, f = 2 * Math.PI * j / lon; return [R * Math.sin(t) * Math.cos(f), R * Math.sin(t) * Math.sin(f), R * Math.cos(t) + R]; };
  let count = 0; for (let i = 0; i < lat; i++) count += (i > 0 ? lon : 0) + (i < lat - 1 ? lon : 0);
  const big = Buffer.alloc(84 + count * 50); big.writeUInt32LE(count, 80); let o = 84;
  const put = (a, b, c) => { for (const v of [a, b, c]) for (const x of v) { big.writeFloatLE(x, o + 12 + (o2++) * 4); } };
  let o2 = 0;
  for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++) {
    const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
    if (i > 0) { o2 = 0; put(a, b, d); o += 50; }
    if (i < lat - 1) { o2 = 0; put(b, c, d); o += 50; }
  }
  const bigPath = join(out, 'kugel-fein.stl'); writeFileSync(bigPath, big);
  await page.keyboard.press('Control+n');
  await page.getByTestId('start').waitFor();
  const t0 = Date.now();
  await importVia(bigPath);
  await page.getByTestId('bigmesh').waitFor({ timeout: 60000 });
  const bigText = await page.getByTestId('bigmesh').innerText();
  check('Sehr feines Netz: Wahl statt Zeitüberschreitung (UX-007)', /Dreiecke/.test(bigText) && /vereinfacht/.test(bigText) && await page.getByTestId('big-simple').isVisible(), `${count} Dreiecke, ${Date.now() - t0} ms bis zur Frage`);
  check('Import-Frage erwähnt weder „Änderung“ noch „Vorschau“', !/Änderung|Vorschau/.test(bigText));
  await page.screenshot({ path: join(out, '18-grosses-netz.png') });
  const t1 = Date.now();
  await page.getByTestId('big-full').click();
  await page.getByTestId('params').waitFor({ timeout: 60000 });
  await page.getByTestId('computing').waitFor({ state: 'detached', timeout: 60000 }).catch(() => {});
  const importMs = Date.now() - t1;
  check('Unverändert importiert: Kugel 40 × 40 × 40 mm', (await dims()).includes('40 × 40 × 40 mm'), `${await dims()}, ${importMs} ms`);
  const t2 = Date.now();
  await field('groesseZ').fill('20'); await field('groesseZ').press('Enter');
  await page.waitForFunction(() => document.querySelector('[data-testid="dims"] .val')?.textContent?.includes('20'), null, { timeout: 30000 });
  check('Größe ändern am feinen Netz ohne CSG (UX-006)', (await dims()).includes('× 20 mm'), `${Date.now() - t2} ms im Browser (inkl. Eingabeverzögerung)`);

  // Druckerprofil: echte Platte, Druckraum-Prüfung
  await page.getByTestId('project-menu').click(); await page.getByTestId('menu-settings').click();
  await page.getByTestId('settings-dialog').waitFor();
  await page.getByTestId('printer-select').selectOption('a1mini');
  await page.getByRole('checkbox', { name: /Claude nutzt diese Werte/ }).check();
  await page.getByRole('button', { name: 'Speichern' }).click();
  await page.getByTestId('project-menu').click(); await page.getByTestId('menu-templates').click(); await page.locator('[data-template="montageplatte"]').first().click(); await page.getByTestId('params').waitFor(); await page.waitForTimeout(600);
  for (const id of ['laenge', 'breite']) { await field(id).fill('250'); await field(id).press('Enter'); await page.waitForTimeout(300); }
  await page.waitForTimeout(1200);
  const ch = await page.getByTestId('checks').innerText();
  check('A1 mini: zu großes Teil meldet den Druckraum (UX-008)', /Passt nicht in den Druckraum \(180 × 180 × 180 mm\)/.test(ch), ch.replace(/\n/g, ' | '));
  await page.screenshot({ path: join(out, '18-druckraum.png') });
  await page.evaluate(() => document.activeElement?.blur()); await page.waitForTimeout(900);
  // Befund im Modell zeigen
  const btn = page.locator('[data-check="wall"]').first();
  if (await btn.count()) { await btn.click(); await page.waitForTimeout(300); }
  check('Klick auf „Dünnste Stelle“ markiert die Stelle im Modell (UX-015)', (await btn.getAttribute('aria-pressed').catch(() => null)) === 'true');
  await page.screenshot({ path: join(out, '18-befund.png') });
  if (await btn.count()) await btn.click();
  // Bohrungsmaß aus dem Profil (Standard-Zugabe 0,3)
  await page.keyboard.press('i');
  await page.getByTestId('palette').waitFor();
  check('Einfügen: M3-Durchgang mit Profil-Zugabe 0,3 → Ø 3,3 mm mit Herkunft (UX-068)', (await page.getByTestId('insert-diameter').inputValue()) === '3,3' && /Zugabe aus den Einstellungen/.test(await page.getByTestId('palette').innerText()), await page.getByTestId('insert-diameter').inputValue());
  await page.keyboard.press('Escape');
  // Profil zurücksetzen
  await page.getByTestId('project-menu').click(); await page.getByTestId('menu-settings').click();
  await page.getByTestId('printer-select').selectOption('');
  await page.getByRole('checkbox', { name: /Claude nutzt diese Werte/ }).uncheck();
  await page.getByRole('button', { name: 'Speichern' }).click();
}

// 19) Schritt 6: Zoom, Maßfelder als Spinbutton, Werkzeugleiste, Tastatur in der Ansicht, Verlauf-Überlagerung
{
  await page.getByTestId('settings-dialog').waitFor({ state: 'detached' }).catch(() => {});
  await page.locator('.readout .val').click(); await page.keyboard.press('Control+n'); await page.getByTestId('start').waitFor();
  await page.getByTestId('project-menu').click(); await page.getByTestId('menu-templates').click(); await page.getByTestId('gallery').locator('[data-template="montageplatte"]').click(); await page.getByTestId('params').waitFor(); await page.waitForTimeout(800);
  // Zoom (UX-009) – im Browser über CSS-Zoom, in der Desktop-App über den Electron-Zoomfaktor
  await page.locator('.readout .val').click();
  await page.keyboard.press('Control+Equal');
  const z1 = await page.evaluate(() => document.documentElement.style.zoom);
  await page.reload(); await page.getByTestId('params').waitFor();
  const z2 = await page.evaluate(() => document.documentElement.style.zoom);
  await page.keyboard.press('Control+0');
  const z3 = await page.evaluate(() => document.documentElement.style.zoom);
  check('Strg+Plus vergrößert auf 110 %, bleibt nach Neustart, Strg+0 setzt zurück (UX-009)', z1 === '1.1' && z2 === '1.1' && z3 === '', `${z1} / ${z2} / „${z3}“`);
  // Strg+Mausrad / Touchpad-Pinch: Oberfläche bleibt, nur die Ansicht zoomt
  {
    const camZoom = () => page.evaluate(() => window.__viewer.camera.zoom);
    const insp = await page.getByTestId('params').boundingBox();
    await page.mouse.move(insp.x + insp.width / 2, insp.y + 200);
    await page.keyboard.down('Control'); await page.mouse.wheel(0, -100); await page.keyboard.up('Control'); await page.waitForTimeout(200);
    const zUi = await page.evaluate(() => document.documentElement.style.zoom);
    const vb = await page.locator('.stage canvas').first().boundingBox();
    await page.mouse.move(vb.x + vb.width / 2, vb.y + vb.height / 2);
    const c0 = await camZoom();
    await page.keyboard.down('Control'); for (let i = 0; i < 10; i++) await page.mouse.wheel(0, -10); await page.keyboard.up('Control'); await page.waitForTimeout(300);
    const c1 = await camZoom();
    await page.keyboard.down('Control'); await page.mouse.wheel(0, -100); await page.keyboard.up('Control'); await page.waitForTimeout(300);
    const c2 = await camZoom();
    const zUi2 = await page.evaluate(() => document.documentElement.style.zoom);
    check('Strg+Mausrad und Pinch ändern nie die Oberfläche', zUi === '' && zUi2 === '', `„${zUi}“ / „${zUi2}“`);
    check('Pinch (kleine Strg-Schritte) in der Ansicht zoomt das Modell', c1 > c0 * 1.02, `${c0.toFixed(2)} → ${c1.toFixed(2)}`);
    check('Strg+Mausrad in der Ansicht zoomt in normalen Schritten (kein Sprung)', c2 > c1 && c2 < c1 * 2, `${c1.toFixed(2)} → ${c2.toFixed(2)}`);
  }
  // Spinbutton (UX-064)
  const L = field('laenge');
  const sem = await L.evaluate((e) => [e.getAttribute('role'), e.getAttribute('aria-valuetext'), e.getAttribute('aria-valuemin'), e.getAttribute('aria-valuemax')].join('|'));
  check('Maßfeld ist Spinbutton mit „80 Millimeter“, Minimum und Maximum (UX-064)', sem === 'spinbutton|80 Millimeter|30|300', sem);
  await L.focus(); await page.keyboard.press('PageUp'); await page.waitForTimeout(200);
  const pu = await L.inputValue();
  await page.keyboard.press('Home'); await page.waitForTimeout(200);
  const home = await L.inputValue();
  check('Bild auf = 10 Schritte, Pos1 = kleinster Wert', pu === '90' && home === '30', `${pu} / ${home}`);
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  await page.evaluate(() => document.activeElement?.blur());
  // Klick auf die Einheit fokussiert das Feld (UX-018)
  await page.locator('[data-field="breite"] .unit').click();
  check('Klick auf „mm“ setzt den Fokus ins Maßfeld (UX-018)', await page.evaluate(() => document.activeElement?.getAttribute('data-param')) === 'breite');
  // Werkzeugleiste mit einem Tab-Stopp (UX-065)
  await page.getByTestId('tool-orbit').focus();
  await page.keyboard.press('ArrowDown');
  const afterArrow = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
  await page.keyboard.press('Tab');
  const afterTab = await page.evaluate(() => !!document.activeElement?.closest('.rail'));
  const tabStops = await page.locator('.rail button[tabindex="0"]').count();
  check('Werkzeugleiste: Pfeil wählt innerhalb, Tab verlässt sie, ein Tab-Stopp (UX-065)', afterArrow === 'tool-insert' && !afterTab && tabStops === 1, `${afterArrow}, in Leiste nach Tab: ${afterTab}, Tab-Stopps ${tabStops}`);
  // Tastatur in der Ansicht (UX-041)
  const az = () => page.evaluate(() => { const v = window.__viewer; const o = v.camera.position.clone().sub(v.controls.target); return Math.atan2(o.y, o.x) * 180 / Math.PI; });
  await page.getByTestId('viewer').focus();
  const a0 = await az(); await page.keyboard.press('ArrowLeft'); const a1 = await az();
  const d = ((a0 - a1) % 360 + 360) % 360;
  check('Pfeil links in der fokussierten Ansicht dreht um 15° (UX-041)', Math.abs(d - 15) < 0.5, `${d.toFixed(2)}°`);
  // Verlauf-Überlagerung bei 1000 × 640 (UX-035)
  await page.setViewportSize({ width: 1000, height: 640 }); await page.waitForTimeout(300);
  if (!(await page.locator('aside.hist').count())) await page.getByTestId('history-toggle').click();
  await page.waitForTimeout(300);
  const hb = await page.locator('aside.hist').boundingBox(), pb = await page.getByTestId('prompt').boundingBox();
  check('1000 × 640: Eingabezeile bei offenem Verlauf vollständig sichtbar (UX-035)', !!hb && !!pb && hb.y + hb.height <= pb.y + 1 && pb.y + pb.height <= 641, `Verlauf bis ${hb && Math.round(hb.y + hb.height)}, Eingabe ab ${pb && Math.round(pb.y)}`);
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  check('Esc schließt die Verlauf-Überlagerung', (await page.locator('aside.hist').count()) === 0);
  await page.getByTestId('history-toggle').click(); await page.waitForTimeout(200);
  await page.locator('#prompt-input').focus(); await page.waitForTimeout(200);
  check('Fokus in der Eingabezeile schließt die Überlagerung', (await page.locator('aside.hist').count()) === 0);
  // Verlauf bei 1426 px und leerem Speicher offen (UX-034)
  await page.setViewportSize({ width: 1426, height: 780 });
  await page.evaluate(() => localStorage.removeItem('dk.historyOpen')); await page.reload(); await page.getByTestId('params').waitFor(); await page.waitForTimeout(400);
  check('1426 px, leerer Speicher: Verlauf offen (UX-034)', (await page.locator('aside.hist').count()) === 1);
  await page.screenshot({ path: join(out, '19-1426.png') });
  await page.setViewportSize({ width: 1440, height: 900 });
}

// 20) Schritt 7: Verlauf, Einfügen ohne Maus, Anordnungen, Maßfelder, Meldungen, Spalten, Kürzel, Fläche als Kontext
{
  const tid = (x) => page.getByTestId(x);
  await page.locator('.readout .val').click().catch(() => {});
  await page.keyboard.press('Control+n'); await tid('start').waitFor();
  await tid('project-menu').click(); await tid('menu-templates').click(); await tid('gallery').locator('[data-template="montageplatte"]').click(); await tid('params').waitFor(); await page.waitForTimeout(800);
  check('Menü heißt „Datei“ (Glossar, UX-052)', (await tid('project-menu').innerText()).trim() === 'Datei');
  // Einfügen ohne Maus (UX-024)
  await page.keyboard.press('i'); await tid('palette').waitFor();
  const faceName = await tid('place-face').evaluate((e) => e.options[e.selectedIndex].text);
  await tid('place-d1').focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
  const grp = page.locator('[data-group^="Durchgangsbohrung M3"]');
  check('M3-Durchgang nur mit Tastatur mittig auf die Oberseite (UX-024)', /^Oben – Platte/.test(faceName) && (await grp.count()) === 1 && (await grp.locator('input[data-param$="X"]').inputValue()) === '0', faceName);
  // Gespiegelt (UX-025)
  await tid('arrange').locator('[data-arrange="mirror"]').click();
  await tid('place-go').click(); await page.waitForTimeout(600);
  const g2 = page.locator('[data-group^="Durchgangsbohrung M3 2"]');
  const g2params = await g2.locator('input[data-param]').evaluateAll((els) => els.map((e) => e.dataset.param));
  check('Gespiegelt: ein Klick, ein gemeinsamer Abstandsparameter (UX-025)', g2params.filter((x) => /X$/.test(x)).length === 1 && /gespiegelt/.test(await g2.innerText()), g2params.join(','));
  // Reihe
  await tid('arrange').locator('[data-arrange="row"]').click();
  await tid('arrange-n1').fill('4'); await tid('place-d2').fill('12'); await tid('place-go').click(); await page.waitForTimeout(800);
  const g3 = await page.locator('[data-group^="Durchgangsbohrung M3 3"]').innerText();
  check('Reihe mit 4 Bohrungen hat „Anzahl“ und „Abstand“', /Anzahl/.test(g3) && /Abstand in X/.test(g3), g3.replace(/\n/g, ' | '));
  await tid('arrange').locator('[data-arrange="single"]').click();
  await page.keyboard.press('Escape');
  // Verlauf: Nummern, Auswahl, Tastatur (UX-042, UX-019)
  const nums = await page.locator('[data-testid="state-num"]').allInnerTexts();
  check('Jeder Stand im Verlauf hat eine Nummer (UX-042)', nums.length >= 4 && nums[0] === '#1' && nums.at(-1) === `#${nums.length}`, nums.join(' '));
  const visibleActs = await page.locator('aside.hist .e-acts').count();
  await page.locator('aside.hist li[data-id]').first().click();
  const actsAfter = await page.locator('aside.hist li[data-id]').first().locator('.e-acts').isVisible();
  await page.keyboard.press('ArrowDown');
  const selId = await page.evaluate(() => document.activeElement?.getAttribute('data-id'));
  const secondId = await page.locator('aside.hist li[data-id]').nth(1).getAttribute('data-id');
  check('Ausgewählter Eintrag zeigt „Zurück zu hier“ ohne Hover, Pfeil wechselt (UX-019)', visibleActs <= 1 && actsAfter && selId === secondId, `Aktionen vorher ${visibleActs}, nach Klick ${actsAfter}, Pfeil → ${selId === secondId}`);
  // Rückgängig nennt den Schritt (UX-054)
  const undoLabel = await tid('undo').getAttribute('aria-label');
  check('Rückgängig nennt den Schritt (UX-054)', /^Rückgängig: Durchgangsbohrung M3 3/.test(undoLabel ?? ''), undoLabel);
  // Maßfelder: Tipp-Pause und Ausdrücke (UX-039, UX-060)
  const L = field('laenge');
  await L.click(); await L.fill('');
  for (const ch of '0,5') { await page.keyboard.type(ch); await page.waitForTimeout(150); }
  const errWhileTyping = await page.locator('[data-field="laenge"] .msg').count();
  await page.keyboard.press('Escape'); await page.keyboard.press('Control+a'); await page.keyboard.type('50+2*0,5'); await page.keyboard.press('Enter'); await page.waitForTimeout(600);
  check('Tippen „0,5“ mit 150 ms Abstand zeigt keine Fehlermeldung (UX-039)', errWhileTyping === 0);
  check('„50+2*0,5“ setzt 51 mm (UX-060)', (await L.inputValue()) === '51', await L.inputValue());
  // Meldungen (UX-027)
  await page.getByRole('button', { name: /„Durchgangsbohrung M3 3“ entfernen/ }).click();
  await page.waitForTimeout(6000);
  const undoNotice = page.getByTestId('notice').filter({ hasText: 'entfernt' });
  const still = await undoNotice.isVisible();
  await tid('project-menu').click(); await tid('menu-settings').click(); await tid('settings-dialog').waitFor();
  await page.getByRole('button', { name: 'Speichern' }).click(); await page.waitForTimeout(300);
  const both = (await undoNotice.isVisible()) && (await page.getByTestId('notice').filter({ hasText: 'Einstellungen gespeichert' }).isVisible());
  const nb = await undoNotice.boundingBox(), vb = await tid('viewer').boundingBox();
  check('Meldung mit Aktion bleibt (6 s) und wird von der nächsten nicht verdrängt; Einstellungen geben Rückmeldung (UX-027)', still && both, `nach 6 s ${still}, Stapel ${both}`);
  check('Meldungen verdecken nicht die Modellmitte', !!nb && !!vb && nb.x + nb.width < vb.x + vb.width / 2 + 40, nb && vb ? `${Math.round(nb.x + nb.width)} < ${Math.round(vb.x + vb.width / 2)}` : '');
  // Spaltenbreite per Tastatur, bleibt nach Neustart (UX-058)
  await tid('splitter-insp').focus(); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft');
  const w1 = Math.round((await page.locator('aside.insp').boundingBox()).width);
  await page.reload(); await tid('params').waitFor(); await page.waitForTimeout(400);
  const w2 = Math.round((await page.locator('aside.insp').boundingBox()).width);
  check('Bauteil-Spalte per Tastatur breiter, bleibt nach Neustart (UX-058)', w1 === 352 && w2 === 352, `${w1} / ${w2}`);
  await page.evaluate(() => { localStorage.removeItem('ms.inspW'); document.documentElement.style.removeProperty('--insp-w'); });
  // Kürzel gruppiert (UX-057)
  await page.locator('.readout .val').click(); await page.keyboard.press('?'); await tid('shortcuts').waitFor();
  const groups = await tid('shortcuts').locator('h3').allInnerTexts();
  check('Kürzelübersicht in Gruppen (UX-057)', groups.join(',') === 'Datei,Bearbeiten,Werkzeuge,Ansicht,Eingabe', groups.join(','));
  await page.keyboard.press('Escape');
  // Fläche als Kontext (UX-040)
  const vb2 = await tid('viewer').boundingBox();
  await page.mouse.click(vb2.x + vb2.width / 2, vb2.y + vb2.height / 2); await page.waitForTimeout(300);
  const chip = await tid('selection').innerText().catch(() => '');
  check('Klick auf eine Fläche zeigt den Kontext-Chip (UX-040)', /Fläche: Oben/.test(chip), chip);
  if (logDir && chip) {
    await page.locator('#prompt-input').fill('hier eine M4-Senkbohrung'); await page.getByTestId('send').click();
    await page.getByTestId('progress').first().waitFor({ state: 'detached', timeout: 30000 }).catch(() => {});
    const lp = JSON.parse(readFileSync(join(logDir, readdirSync(logDir).sort().at(-1)), 'utf8')).prompt;
    check('Der Prompt enthält die gewählte Fläche', /Der Nutzer hat im Modell eine Fläche gewählt: Oben/.test(lp));
  }
  await page.screenshot({ path: join(out, '20-schritt7.png') });
}

check('Keine Konsolenfehler', consoleErrors.length === 0, consoleErrors.join(' | '));
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} Prüfungen bestanden`);
process.exit(failed.length ? 1 : 0);
