// Oberflächenprüfung: Screenshots in mehreren Fensterbreiten (hell/dunkel) und axe-core-Prüfung (WCAG 2.1 AA).
// Aufruf: node scripts/ui-check.mjs <ausgabeordner>   (erwartet laufende App auf :5173)
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const axeSrc = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const out = process.argv[2] || '/tmp/ui-check';
mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const report = [];
async function axe(p, label) {
  await p.addScriptTag({ content: axeSrc });
  const r = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] })).violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, help: v.help, t: v.nodes.slice(0, 3).map((x) => x.target.join(' ')) })));
  report.push({ label, violations: r });
  console.log(`${label}: ${r.length ? r.map((v) => `${v.id}(${v.impact},${v.n})`).join(' ') : 'keine Verstöße'}`);
}
for (const theme of ['light', 'dark']) {
  for (const w of [1024, 1280, 1440, 1920]) {
    const h = w === 1024 ? 700 : w === 1920 ? 1080 : 860;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: theme });
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto('http://localhost:5173/');
    await p.evaluate(() => { localStorage.removeItem('dk.historyOpen'); });
    await p.reload();
    await p.waitForTimeout(1200);
    if (!(await p.getByTestId('start').isVisible())) { await p.keyboard.press('Control+n'); await p.waitForTimeout(300); }
    await p.screenshot({ path: join(out, `${theme}-${w}-start.png`) });
    if (w === 1440) await axe(p, `${theme} Startansicht`);
    await p.locator('[data-template="u-halter"]').click();
    await p.waitForTimeout(1200);
    await p.screenshot({ path: join(out, `${theme}-${w}-modell.png`) });
    if (w === 1440) await axe(p, `${theme} Modell`);
    await p.locator('input[data-param="laenge"], input[data-param]').first().focus();
    await p.waitForTimeout(150);
    await p.keyboard.press('Escape');
    await p.locator('.readout .val').click();
    await p.keyboard.press('i');
    await p.waitForTimeout(300);
    await p.screenshot({ path: join(out, `${theme}-${w}-einfuegen.png`) });
    if (w === 1440) await axe(p, `${theme} Einfügen`);
    await p.keyboard.press('Escape');
    if (w === 1440) {
      await p.getByTestId('project-menu').click(); await p.getByTestId('menu-settings').click(); await p.waitForTimeout(300);
      await p.screenshot({ path: join(out, `${theme}-${w}-einstellungen.png`) });
      await axe(p, `${theme} Einstellungen`);
      await p.keyboard.press('Escape');
    }
    if (errs.length) console.log(`${theme} ${w}: Konsolenfehler`, errs);
    await ctx.close();
  }
}
writeFileSync(join(out, 'axe.json'), JSON.stringify(report, null, 1));
await b.close();
