import express from 'express';
import { existsSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { CliError, cliVersion, currentCli, cliLoggedIn, parseImage } from './claude';
import { desktopAppCli, detectCli } from './cli-detect';
import { generate } from './generate';
import { loadSettings, saveSettings, readAutosave, writeAutosave } from './settings';
import { validateModelDoc } from '../src/core/model';
import type { GenerateRequest } from './prompt';

/** Baut die Express-App (API + optional die gebaute Oberfläche aus distDir). */
export function createApp(distDir?: string) {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/status', async (_req, res) => {
    const cli = currentCli();
    const version = await cliVersion();
    res.json({ cli: cli.path, source: cli.source, version, loggedIn: version ? await cliLoggedIn() : null });
  });

  app.get('/api/settings', (_req, res) => {
    res.json({ settings: loadSettings(), detected: detectCli(null), desktopApp: desktopAppCli() });
  });
  app.put('/api/settings', (req, res) => {
    res.json({ settings: saveSettings({ ...loadSettings(), ...(req.body ?? {}) }) });
  });

  // Automatisches Speichern des aktuellen Projekts (wird beim nächsten Start wiederhergestellt)
  app.get('/api/autosave', (_req, res) => { const a = readAutosave(); a ? res.type('json').send(a) : res.status(204).end(); });
  app.put('/api/autosave', express.text({ type: '*/*', limit: '10mb' }), (req, res) => { writeAutosave(String(req.body ?? '')); res.status(204).end(); });

  let busy = false;
  app.post('/api/generate', async (req, res) => {
    const body = req.body as GenerateRequest;
    if (typeof body?.prompt !== 'string' || !body.prompt.trim()) return res.status(400).json({ error: 'Bitte einen Text eingeben.' });
    if (body.prompt.length > 4000) return res.status(400).json({ error: 'Der Text ist zu lang (max. 4000 Zeichen).' });
    if (body.model) {
      const errs = validateModelDoc(body.model, { meshRefs: Object.keys(body.meshes ?? {}) });
      if (errs.length) return res.status(400).json({ error: 'Das aktuelle Modell ist ungültig.', details: errs });
    }
    if (body.image !== undefined && (typeof body.image !== 'string' || !parseImage(body.image))) return res.status(400).json({ error: 'Das Bild hat kein unterstütztes Format (PNG, JPEG, WebP, GIF).' });
    if (body.meshes !== undefined && (typeof body.meshes !== 'object' || Object.values(body.meshes).some((m) => !Array.isArray(m?.size) || m.size.length !== 3 || m.size.some((x) => !(typeof x === 'number' && x > 0))))) return res.status(400).json({ error: 'Ungültige Angaben zu importierten Netzen.' });
    if (busy) return res.status(429).json({ error: 'Es läuft bereits eine Generierung. Bitte warten.' });
    busy = true;
    const t = Date.now();
    console.log(`[generate] ${body.model ? 'Änderung' : 'Neu'}: ${body.prompt.slice(0, 120)}`);
    try {
      const r = await generate(body, (s) => console.log(`[generate] ${s}`));
      console.log(`[generate] fertig nach ${((Date.now() - t) / 1000).toFixed(1)} s, ${r.attempts} Versuch(e)`);
      res.json(r);
    } catch (e) {
      const err = e as Error & { details?: string[] };
      console.log(`[generate] Fehler: ${err.message}`);
      res.status(e instanceof CliError ? 503 : 502).json({ error: err.message, details: err.details, kind: e instanceof CliError ? e.kind : 'invalid' });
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
