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
// Klickziele (UX-018): sichtbare interaktive Elemente unter 24 × 24 px, ohne Links im Fließtext
async function targets(p, label) {
  const small = await p.evaluate(() => [...document.querySelectorAll('button, [role="button"], [role="radio"], [role="tab"], input:not([type="hidden"]), select, a[href], summary')]
    .filter((e) => { const r = e.getBoundingClientRect(); const st = getComputedStyle(e); return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && !e.closest('[aria-hidden="true"]'); })
    .filter((e) => !(e.matches('.linklike, .linkbtn, a') && e.closest('p, .caps, .hint, .small, .lead, .fly-hint, li.check, .qform-note')))
    .filter((e) => !(e.matches('input[type="range"]'))) // Regler: Trefferfläche ist die ganze Spur
    .map((e) => { const r = (e.matches('input[type="checkbox"], input[type="radio"]') && e.closest('label') || e).getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), t: (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 30) }; })
    .filter((x) => x.w < 24 || x.h < 24));
  report.push({ label: `${label} Klickziele`, small });
  console.log(`${label} Klickziele < 24 px: ${small.length ? small.map((x) => `${x.t} (${x.w}×${x.h})`).join(', ') : 'keine'}`);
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
    if (w === 1440) { await axe(p, `${theme} Startansicht`); if (theme === 'light') await targets(p, 'Startansicht'); }
    await p.locator('[data-template="u-halter"]').click();
    await p.waitForTimeout(1200);
    await p.screenshot({ path: join(out, `${theme}-${w}-modell.png`) });
    if (w === 1440) { await axe(p, `${theme} Modell`); if (theme === 'light') await targets(p, 'Modell'); }
    await p.locator('input[data-param="laenge"], input[data-param]').first().focus();
    await p.waitForTimeout(150);
    await p.keyboard.press('Escape');
    await p.locator('.readout .val').click();
    await p.keyboard.press('i');
    await p.waitForTimeout(300);
    await p.screenshot({ path: join(out, `${theme}-${w}-einfuegen.png`) });
    if (w === 1440) { await axe(p, `${theme} Einfügen`); if (theme === 'light') await targets(p, 'Einfügen'); }
    await p.keyboard.press('Escape');
    if (w === 1440) {
      await p.getByTestId('project-menu').click(); await p.getByTestId('menu-settings').click(); await p.waitForTimeout(300);
      await p.screenshot({ path: join(out, `${theme}-${w}-einstellungen.png`) });
      await axe(p, `${theme} Einstellungen`); if (theme === 'light') await targets(p, 'Einstellungen');
      await p.keyboard.press('Escape');
    }
    if (errs.length) console.log(`${theme} ${w}: Konsolenfehler`, errs);
    await ctx.close();
  }
}
// Kontrastdesign (UX-017): Fokus auf Knöpfen sichtbar, aktives Werkzeug unterscheidbar
{
  const ctx = await b.newContext({ viewport: { width: 1440, height: 860 }, forcedColors: 'active' });
  const p = await ctx.newPage();
  await p.goto('http://localhost:5173/'); await p.waitForTimeout(1000);
  if (!(await p.getByTestId('start').isVisible())) { await p.keyboard.press('Control+n'); await p.waitForTimeout(300); }
  await p.locator('[data-template="u-halter"]').click(); await p.waitForTimeout(1200);
  const res = [];
  for (const sel of ['[data-testid="tool-orbit"]', '[data-testid="tool-measure"]', '[data-testid="display"]', '[data-testid="project-menu"]', 'input[data-param]']) {
    await p.locator(sel).first().focus(); await p.keyboard.press('Shift'); 
    res.push(await p.locator(sel).first().evaluate((e) => { const t = e.matches('input') ? e.closest('.num') : e; const st = getComputedStyle(t); return { sel: e.getAttribute('data-testid') || e.tagName, outline: st.outlineStyle !== 'none' && parseFloat(st.outlineWidth) >= 2 }; }));
  }
  await p.keyboard.press('Escape');
  const tool = await p.locator('[data-testid="tool-orbit"]').evaluate((e) => getComputedStyle(e).outlineStyle !== 'none' || getComputedStyle(e).backgroundColor !== getComputedStyle(document.querySelector('[data-testid="tool-measure"]')).backgroundColor);
  await p.screenshot({ path: join(out, 'kontrast-modell.png') });
  console.log('Kontrastdesign Fokus:', res.map((r) => `${r.sel} ${r.outline ? 'sichtbar' : 'FEHLT'}`).join(', '), '· aktives Werkzeug', tool ? 'unterscheidbar' : 'NICHT unterscheidbar');
  report.push({ label: 'Kontrastdesign', focus: res, activeTool: tool });
  await ctx.close();
}
// 150 % Zoom bei 1426 × 780 (= 951 × 520 CSS-px): nichts abgeschnitten (UX-009)
{
  const ctx = await b.newContext({ viewport: { width: 951, height: 520 }, deviceScaleFactor: 1.5 });
  const p = await ctx.newPage();
  await p.goto('http://localhost:5173/'); await p.waitForTimeout(1000);
  if (!(await p.getByTestId('start').isVisible())) { await p.keyboard.press('Control+n'); await p.waitForTimeout(300); }
  await p.locator('[data-template="u-halter"]').click(); await p.waitForTimeout(1200);
  const r = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, out: [...document.querySelectorAll('.topbar button, .prompt button, .prompt textarea, .rail button, .views button')].filter((e) => { const q = e.getBoundingClientRect(); return q.width > 0 && (q.right > innerWidth + 1 || q.bottom > innerHeight + 1); }).map((e) => (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 30)) }));
  await p.screenshot({ path: join(out, 'zoom150-modell.png') });
  console.log(`Zoom 150 % (951 × 520): Breite ${r.sw}, abgeschnitten: ${r.out.length ? r.out.join(', ') : 'nichts'}`);
  report.push({ label: 'Zoom 150 %', ...r });
  await ctx.close();
}
writeFileSync(join(out, 'axe.json'), JSON.stringify(report, null, 1));
await b.close();
