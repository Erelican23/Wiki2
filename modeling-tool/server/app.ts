import express from 'express';
import { existsSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { CliError, cliVersion, currentCli, cliLoggedIn, parseImage } from './claude';
import { desktopAppCli, detectCli } from './cli-detect';
import { generate } from './generate';
import { listClosed, loadSettings, readAutosave, readClosed, saveSettings, writeAutosave, writeClosed } from './settings';
import { validateModelDoc } from '../src/core/model';
import type { GenerateRequest } from './prompt';

/** Baut die Express-App (API + optional die gebaute Oberfläche aus distDir). */
export function createApp(distDir?: string) {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  // Status der CLI. `auth status` kostet einen Prozessstart und läuft höchstens alle 10 min;
  // dazwischen gilt, was der letzte echte Aufruf ergeben hat. ?fresh=1 erzwingt eine neue Prüfung.
  let auth: { path: string; value: boolean | null; at: number } | null = null;
  const noteAuth = (value: boolean | null) => { auth = { path: currentCli().path, value, at: Date.now() }; };
  app.get('/api/ping', (_req, res) => res.json({ ok: true }));
  app.get('/api/status', async (req, res) => {
    const cli = currentCli();
    const version = await cliVersion();
    const fresh = req.query.fresh === '1' || !auth || auth.path !== cli.path || Date.now() - auth.at > 10 * 60_000;
    if (version && fresh) noteAuth(await cliLoggedIn());
    res.json({ cli: cli.path, source: cli.source, version, loggedIn: version ? auth!.value : null });
  });

  app.get('/api/settings', (_req, res) => {
    res.json({ settings: loadSettings(), detected: detectCli(null), desktopApp: desktopAppCli() });
  });
  app.put('/api/settings', (req, res) => {
    res.json({ settings: saveSettings({ ...loadSettings(), ...(req.body ?? {}) }) });
  });

  // Automatisches Speichern des aktuellen Projekts (wird beim nächsten Start wiederhergestellt)
  app.get('/api/autosave', (_req, res) => { const a = readAutosave(); a ? res.type('json').send(a) : res.status(204).end(); });
  // PUT aus der Oberfläche, POST per sendBeacon beim Schließen des Browserfensters
  const autosaveBody = express.text({ type: '*/*', limit: '200mb' });
  const putAutosave = (req: express.Request, res: express.Response) => {
    try { writeAutosave(String(req.body ?? '')); res.status(204).end(); } catch (e) { res.status(500).json({ error: (e as Error).message }); }
  };
  app.put('/api/autosave', autosaveBody, putAutosave);
  app.post('/api/autosave', autosaveBody, putAutosave);

  // Geschlossene Bauteile (Übergang bis zur Bauteilbibliothek)
  app.get('/api/closed', (_req, res) => res.json(listClosed()));
  app.get('/api/closed/:id', (req, res) => { const t = readClosed(req.params.id); t ? res.type('json').send(t) : res.status(404).json({ error: 'Nicht gefunden.' }); });
  app.post('/api/closed', autosaveBody, (req, res) => {
    try { const text = String(req.body ?? ''); const title = (() => { try { return JSON.parse(text).title ?? ''; } catch { return ''; } })(); res.json({ id: writeClosed(text, title) }); }
    catch (e) { res.status(500).json({ error: (e as Error).message }); }
  });

  let busy = false;
  app.post('/api/generate', async (req, res) => {
    const body = req.body as GenerateRequest;
    if (typeof body?.prompt !== 'string' || !body.prompt.trim()) return res.status(400).json({ error: 'Bitte einen Text eingeben.' });
    if (body.prompt.length > 4000) return res.status(400).json({ error: 'Der Text ist zu lang (höchstens 4000 Zeichen).', kind: 'too_long' });
    if (body.model) {
      const errs = validateModelDoc(body.model, { meshRefs: Object.keys(body.meshes ?? {}) });
      if (errs.length) return res.status(400).json({ error: 'Das aktuelle Modell ist ungültig.', details: errs });
    }
    if (body.image !== undefined && (typeof body.image !== 'string' || !parseImage(body.image))) return res.status(400).json({ error: 'Das Bild hat kein unterstütztes Format (PNG, JPEG, WebP, GIF).' });
    if (body.meshes !== undefined && (typeof body.meshes !== 'object' || Object.values(body.meshes).some((m) => !Array.isArray(m?.size) || m.size.length !== 3 || m.size.some((x) => !(typeof x === 'number' && x > 0))))) return res.status(400).json({ error: 'Ungültige Angaben zu importierten Netzen.' });
    if (busy) return res.status(429).json({ error: 'Es läuft bereits eine Generierung.', kind: 'busy' });
    busy = true;
    const t = Date.now();
    // Bricht die Oberfläche die Anfrage ab (oder schließt sich), wird der CLI-Prozess beendet
    const ac = new AbortController();
    res.on('close', () => { if (!res.writableFinished) ac.abort(); });
    console.log(`[generate] ${body.model ? 'Änderung' : 'Neu'}: ${body.prompt.slice(0, 120)}`);
    try {
      const r = await generate(body, (s) => console.log(`[generate] ${s}`), ac.signal);
      console.log(`[generate] fertig nach ${((Date.now() - t) / 1000).toFixed(1)} s, ${r.attempts} Versuch(e)`);
      noteAuth(true);
      res.json(r);
    } catch (e) {
      const err = e as Error & { details?: string[] };
      console.log(`[generate] ${ac.signal.aborted ? 'abgebrochen' : `Fehler: ${err.message}`}`);
      if (e instanceof CliError) {
        if (e.kind === 'auth') noteAuth(false);
        if (!res.headersSent && !ac.signal.aborted) res.status(503).json({ error: err.message, kind: e.kind, details: e.raw ? [e.raw] : [], resetAt: e.resetAt, cli: currentCli().path });
      } else if (!res.headersSent && !ac.signal.aborted) res.status(502).json({ error: err.message, details: err.details, kind: 'invalid' });
    } finally { busy = false; }
  });

  if (distDir && existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(join(distDir, 'index.html')));
  }
  return app;
}

/** Startet den Server auf 127.0.0.1; port 0 = freier Port. */
export function startServer(port: number, distDir?: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = createApp(distDir).listen(port, '127.0.0.1', () => resolve((srv.address() as AddressInfo).port));
    srv.on('error', reject);
  });
}
