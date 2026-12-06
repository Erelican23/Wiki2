import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const PORT = 18787;
const logDir = mkdtempSync(join(tmpdir(), 'fake-claude-'));
const settingsFile = join(mkdtempSync(join(tmpdir(), 'druckteil-settings-')), 'settings.json');
let server: ChildProcess;
const calls = () => readdirSync(logDir).sort().map((f) => JSON.parse(readFileSync(join(logDir, f), 'utf8')) as { args: string[]; prompt: string });
const post = async (body: unknown) => {
  const r = await fetch(`http://127.0.0.1:${PORT}/api/generate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, data: await r.json() };
};

beforeAll(async () => {
  server = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], { // ohne npx, damit es auch unter Windows startet
    env: { ...process.env, PORT: String(PORT), CLAUDE_CLI: join(__dirname, 'fake-claude.mjs'), FAKE_CLAUDE_LOG: logDir, DRUCKTEIL_SETTINGS: settingsFile },
    stdio: 'pipe',
  });
  await new Promise<void>((res, rej) => {
    server.stdout!.on('data', (d) => { if (String(d).includes('Backend läuft')) res(); });
    setTimeout(() => rej(new Error('Server startet nicht')), 20000);
  });
}, 30000);
afterAll(() => { server?.kill(); });

describe('Backend mit Test-Double der CLI', () => {
  it('meldet die CLI-Version', async () => {
    const r = await fetch(`http://127.0.0.1:${PORT}/api/status`).then((x) => x.json());
    expect(r.version).toMatch(/9\.9\.9/);
    expect(r.loggedIn).toBe(true);
    expect(r.source).toBe('umgebung');
  });

  it('CLI-Pfad aus den Einstellungen hat Vorrang und lässt sich wieder leeren', async () => {
    const put = (b: unknown) => fetch(`http://127.0.0.1:${PORT}/api/settings`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then((x) => x.json());
    await put({ cliPath: '/gibt/es/nicht/claude' });
    try {
      const s = await fetch(`http://127.0.0.1:${PORT}/api/status`).then((x) => x.json());
      expect(s.source).toBe('einstellung');
      expect(s.version).toBeNull();
      const g = await post({ prompt: 'Abstandshalter' });
      expect(g.status).toBe(503);
      expect(g.data.error).toMatch(/nicht gefunden/);
    } finally { await put({ cliPath: '' }); }
    expect((await fetch(`http://127.0.0.1:${PORT}/api/status`).then((x) => x.json())).source).toBe('umgebung');
  });

  it('ruft die CLI im Print-Modus ohne Werkzeuge auf und übergibt Formatbeschreibung + Prompt über stdin', async () => {
    const r = await post({ prompt: 'Erstelle einen U-förmigen Halter …' });
    expect(r.status).toBe(200);
    expect(r.data.response.status).toBe('modell');
    const c = calls().at(-1)!;
    expect(c.args).toEqual(['-p', '--output-format', 'json', '--tools', '', '--no-session-persistence']);
    expect(c.prompt).toMatch(/druckteil-modell/);
    expect(c.prompt).toMatch(/Wunsch des Nutzers: Erstelle einen U-förmigen Halter/);
  });

  it('Folgeprompt: aktuelle Modellbeschreibung und eingestellte Werte gehen mit, Ergebnis behält Spiel 0,8', async () => {
    const m = JSON.parse(readFileSync(join(__dirname, 'fixtures/u-halter.json'), 'utf8')).modell;
    const values = Object.fromEntries(m.parameters.map((p: { id: string; value: number }) => [p.id, p.value]));
    values.spiel = 0.8;
    const r = await post({ prompt: 'Ersetze die runden Bohrungen durch 8 mm lange Langlöcher parallel zu den langen Seiten', model: m, values });
    expect(r.status).toBe(200);
    const p = calls().at(-1)!.prompt;
    expect(p).toMatch(/Änderungswunsch: Ersetze die runden Bohrungen/);
    expect(p).toMatch(/- spiel \(Spiel pro Seite\): 0\.8 mm/);
    expect(p).toMatch(/"id":"spiel"[^}]*"value":0\.8/);
    const params = r.data.response.modell.parameters;
    expect(params.find((x: { id: string }) => x.id === 'spiel').value).toBe(0.8);
    expect(params.find((x: { id: string }) => x.id === 'lochBreite').value).toBe(4);
    expect(params.find((x: { id: string }) => x.id === 'langlochLaenge')).toBeTruthy();
  });

  it('Rückfrage und Antwort darauf', async () => {
    const q = await post({ prompt: 'Ein kleines Gehäuse für eine Platine' });
    expect(q.data.response.status).toBe('rueckfrage');
    expect(q.data.response.fragen[0].optionen).toContain('60 × 40 × 20 mm');
    const a = await post({ prompt: '60 × 40 × 20 mm', clarification: { originalPrompt: 'Ein kleines Gehäuse für eine Platine', questions: q.data.response.fragen } });
    expect(a.data.response.status).toBe('modell');
    expect(calls().at(-1)!.prompt).toMatch(/Antwort des Nutzers: 60 × 40 × 20 mm/);
  });

  it('ungültige Antwort wird mit Fehlerliste einmal zur Korrektur zurückgegeben', async () => {
    const before = calls().length;
    const r = await post({ prompt: 'KAPUTT bitte' });
    expect(r.status).toBe(200);
    expect(r.data.attempts).toBe(2);
    const repair = calls()[before + 1].prompt;
    expect(repair).toMatch(/## Korrektur/);
    expect(repair).toMatch(/unbekannter Knotentyp "sphere"/);
  });

  it('JSON in Code-Fences wird akzeptiert', async () => {
    const r = await post({ prompt: 'Abstandshalter FENCE' });
    expect(r.data.response.modell.name).toMatch(/Abstandshalter/);
  });

  it('Bild geht als stream-json-Nachricht mit Bildblock an die CLI', async () => {
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const r = await post({ prompt: 'Bauteil wie auf der Skizze', image: png });
    expect(r.status).toBe(200);
    expect(r.data.response.modell.name).toMatch(/Abstandshalter/);
    const c = calls().at(-1)! as { args: string[]; prompt: string; hasImage: boolean };
    expect(c.args.slice(0, 6)).toEqual(['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose']);
    expect(c.hasImage).toBe(true);
    expect(c.prompt).toMatch(/Bild beigefügt/);
    expect((await post({ prompt: 'x', image: 'data:text/html;base64,PGI+' })).status).toBe(400);
  });

  it('importiertes Netz: Kenndaten gehen an Claude, Prüfung mit Platzhalter, unbekannte Netze abgelehnt', async () => {
    const model = { format: 'druckteil-modell', version: 1, name: 'Import', parameters: [{ id: 'skalierung', label: 'Skalierung', unit: '%', value: 100, source: 'angegeben' }], geometry: { type: 'mesh', ref: 'import1', scale: 'skalierung / 100' } };
    const meshes = { import1: { name: 'Gehäuse.stl', size: [30, 20, 10], triangles: 1200, closed: true } };
    const r = await post({ prompt: 'Oben mittig eine M4-Bohrung', model, values: { skalierung: 100 }, meshes });
    expect(r.status).toBe(200);
    expect(JSON.stringify(r.data.response.modell.geometry)).toMatch(/"ref":"import1"/);
    const c = calls().at(-1)!;
    expect(c.prompt).toMatch(/import1: „Gehäuse.stl“, 30 × 20 × 10 mm/);
    expect(c.prompt).not.toMatch(/triangles"/);
    expect((await post({ prompt: 'x', model, values: {} })).status).toBe(400);
  });

  it('Normbohrung von Claude bekommt den Durchmesser aus dem Toleranzprofil, wie beim Einfügen (UX-068)', async () => {
    const put = (b: unknown) => fetch(`http://127.0.0.1:${PORT}/api/settings`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
    await put({ tolerances: { fit: 0.2, loose: 0.4, screw: 0.15, nozzle: 0.4 } });
    try {
      const model = { format: 'druckteil-modell', version: 1, name: 'Import', parameters: [{ id: 'skalierung', label: 'Skalierung', unit: '%', value: 100, source: 'angegeben' }], geometry: { type: 'mesh', ref: 'import1', scale: 'skalierung / 100' } };
      const r = await post({ prompt: 'Oben mittig eine M4-Bohrung', model, values: { skalierung: 100 }, meshes: { import1: { name: 'a.stl', size: [30, 20, 10], triangles: 12, closed: true } } });
      const hole = JSON.stringify(r.data.response.modell.geometry).match(/\{"type":"hole"[^}]*\}/)![0];
      expect(JSON.parse(hole.replace(/,"center":\[[^\]]*\]/, '')).diameter).toBe(4.15);
      const { placeElement } = await import('../src/core/place');
      const { defaultValues } = await import('../src/core/model');
      const { evaluateModel } = await import('../src/core/geometry');
      const plate = { format: 'druckteil-modell', version: 1, name: 'P', parameters: [{ id: 'd', label: 'Dicke', unit: 'mm', value: 5, source: 'angegeben' }], geometry: { type: 'box', size: [40, 40, 'd'], center: [0, 0, 'd / 2'] } } as never;
      const v = defaultValues(plate); const sc = (evaluateModel(plate, v) as { scope: Record<string, number> }).scope;
      const res = placeElement(plate, v, sc, { point: [0, 0, 5], normal: [0, 0, 1], thickness: 5 }, { kind: 'hole', holeKind: 'durchgang' }, 'M4', { screw: 0.15 });
      if ('error' in res) throw new Error(res.error);
      expect(Object.entries(res.values).find(([k]) => /D$|Durchmesser|durchmesser/.test(k))?.[1]).toBe(4.15);
    } finally { await put({ tolerances: null }); }
  });

  it('lehnt ein ungültiges aktuelles Modell ab', async () => {
    const r = await post({ prompt: 'x', model: { format: 'falsch' } });
    expect(r.status).toBe(400);
  });

  it('Abbrechen beendet den CLI-Prozess, die nächste Anfrage wird sofort angenommen (UX-003)', async () => {
    const ac = new AbortController();
    const slow = fetch(`http://127.0.0.1:${PORT}/api/generate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: 'LANGSAM Abstandshalter' }), signal: ac.signal }).catch(() => null);
    const deadline = Date.now() + 10000;
    while (!calls().some((c) => c.prompt.includes('LANGSAM')) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 50));
    const pid = (calls().find((c) => c.prompt.includes('LANGSAM')) as unknown as { pid: number }).pid;
    ac.abort(); await slow;
    await new Promise((r) => setTimeout(r, 500));
    const alive = (() => { try { process.kill(pid, 0); return true; } catch { return false; } })();
    expect(alive).toBe(false);
    const t = Date.now();
    const r = await post({ prompt: 'Abstandshalter' });
    expect(r.status).toBe(200);
    expect(Date.now() - t).toBeLessThan(5000);
  }, 20000);

  it('Fehlerarten: Nutzungslimit mit Freigabezeit, fehlende Anmeldung; Rohtext nur in den Details (UX-010)', async () => {
    const lim = await post({ prompt: 'NUTZUNGSLIMIT Abstandshalter' });
    expect(lim.status).toBe(503);
    expect(lim.data.kind).toBe('limit');
    expect(lim.data.resetAt).toBe(1767225600000);
    expect(lim.data.error).not.toMatch(/usage/);
    expect(lim.data.details.join(' ')).toMatch(/usage limit/);
    const auth = await post({ prompt: 'NICHTANGEMELDET Abstandshalter' });
    expect(auth.data.kind).toBe('auth');
    expect(auth.data.cli).toMatch(/fake-claude/);
    const st = await fetch(`http://127.0.0.1:${PORT}/api/status`).then((x) => x.json());
    expect(st.loggedIn).toBe(false); // letzter Aufruf zählt, ohne neuen Prozessstart
    const st2 = await fetch(`http://127.0.0.1:${PORT}/api/status?fresh=1`).then((x) => x.json());
    expect(st2.loggedIn).toBe(true);
    const long = await post({ prompt: 'x'.repeat(4001) });
    expect(long.data.kind).toBe('too_long');
  });

  it('Fortschritt als NDJSON: Entwurf, Prüfung, Korrektur 2/2 mit Grund (UX-022)', async () => {
    const r = await fetch(`http://127.0.0.1:${PORT}/api/generate`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' }, body: JSON.stringify({ prompt: 'KAPUTT Abstandshalter' }) });
    expect(r.headers.get('content-type')).toMatch(/ndjson/);
    const lines = (await r.text()).trim().split('\n').map((l) => JSON.parse(l));
    expect(lines.map((l) => l.phase ?? l.type)).toEqual(['draft', 'check', 'repair', 'check', 'result']);
    expect(lines[2]).toMatchObject({ attempt: 2 });
    expect(lines[2].reason).toBeTruthy();
    expect(lines.at(-1).attempts).toBe(2);
    const e = await fetch(`http://127.0.0.1:${PORT}/api/generate`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' }, body: JSON.stringify({ prompt: 'NUTZUNGSLIMIT' }) });
    const last = JSON.parse((await e.text()).trim().split('\n').at(-1)!);
    expect(last).toMatchObject({ type: 'error', status: 503, kind: 'limit' });
  });

  it('Verbindung testen meldet einen ungültigen Modellnamen sofort (UX-049)', async () => {
    const t = (model: string | null) => fetch(`http://127.0.0.1:${PORT}/api/cli-test`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model }) }).then((x) => x.json());
    const ok = await t('sonnet');
    expect(ok).toMatchObject({ ok: true, model: 'sonnet', loggedIn: true });
    expect(ok.version).toMatch(/9\.9\.9/);
    const bad = await t('gpt-4');
    expect(bad).toMatchObject({ ok: false, kind: 'model' });
    expect(bad.error).toMatch(/Modell/);
  });

  it('Generierungsprotokoll: eine Zeile je Anfrage mit Dauer und Versuchen, ohne Text (UX-050)', async () => {
    const before = (await fetch(`http://127.0.0.1:${PORT}/api/genlog`).then((x) => x.json())).lines.length;
    for (let i = 0; i < 3; i++) await post({ prompt: 'Abstandshalter GEHEIMTEXT' });
    const log = await fetch(`http://127.0.0.1:${PORT}/api/genlog`).then((x) => x.json());
    expect(log.lines.length).toBe(before + 3);
    for (const l of log.lines.slice(-3)) { expect(l).toMatchObject({ status: 'ok', attempts: 1, mode: 'neu' }); expect(l.durationMs).toBeGreaterThanOrEqual(0); }
    expect(JSON.stringify(log.lines)).not.toMatch(/GEHEIMTEXT/);
    expect(log.path).toMatch(/generations\.log$/);
  });

  it('Antworten aus dem Rückfrage-Formular gehen je Frage an Claude (UX-005)', async () => {
    await post({ prompt: 'Antworten', clarification: { originalPrompt: 'Gehäuse', questions: [{ frage: 'Innenmaße?' }, { frage: 'Wandstärke?' }], answers: ['60 × 40 × 20 mm', ''] } });
    const p = calls().at(-1)!.prompt;
    expect(p).toMatch(/Innenmaße\?\n  Antwort: 60 × 40 × 20 mm/);
    expect(p).toMatch(/Wandstärke\?\n  Antwort: \(keine Angabe/);
  });

  it('Bibliothek nimmt auch große Bauteile an und liefert sie unverändert zurück (UX-002, UX-011)', async () => {
    const big = new Uint8Array(25 * 1024 * 1024).map((_, i) => i % 251);
    const r = await fetch(`http://127.0.0.1:${PORT}/api/library/doc-gross`, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream', 'X-Title': encodeURIComponent('Großes Teil') }, body: big });
    expect(r.status).toBe(200);
    expect((await r.json()).title).toBe('Großes Teil');
    const back = new Uint8Array(await (await fetch(`http://127.0.0.1:${PORT}/api/library/doc-gross`)).arrayBuffer());
    expect(back.length).toBe(big.length);
    expect(back[1000]).toBe(big[1000]);
    const list = await fetch(`http://127.0.0.1:${PORT}/api/library`).then((x) => x.json()) as { id: string; title: string }[];
    expect(list.find((e) => e.id === 'doc-gross')?.title).toBe('Großes Teil');
    expect((await fetch(`http://127.0.0.1:${PORT}/api/library/doc-gross`, { method: 'DELETE' })).status).toBe(204);
    expect((await fetch(`http://127.0.0.1:${PORT}/api/library/doc-gross`)).status).toBe(404);
    expect((await fetch(`http://127.0.0.1:${PORT}/api/library/doc-gross/restore`, { method: 'POST' })).status).toBe(204);
    expect((await fetch(`http://127.0.0.1:${PORT}/api/library/..%2Fsettings`)).status).toBe(404);
  });
});
