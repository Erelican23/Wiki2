import express from 'express';
import { existsSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { CliError, cliVersion, currentCli, cliLoggedIn, parseImage, testConnection } from './claude';
import { desktopAppCli, detectCli } from './cli-detect';
import { generate, type GenPhase } from './generate';
import { appendGenLog, logFile, readGenLog, type GenLogLine } from './genlog';
import { listLibrary, listTrash, readEntry, readThumb, restoreEntry, setMeta, trashEntry, writeEntry, writeThumb } from './library';
import { loadSettings, saveSettings } from './settings';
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

  // „Verbindung testen“ mit einem (noch nicht gespeicherten) Modellnamen (UX-049)
  app.post('/api/cli-test', async (req, res) => {
    const model = typeof req.body?.model === 'string' ? req.body.model : null;
    const r = await testConnection(model);
    if (r.version) noteAuth(r.loggedIn);
    res.json(r);
  });
  app.get('/api/genlog', (_req, res) => res.json({ path: logFile(), lines: readGenLog() }));

  app.get('/api/settings', (_req, res) => {
    res.json({ settings: loadSettings(), detected: detectCli(null), desktopApp: desktopAppCli() });
  });
  app.put('/api/settings', (req, res) => {
    res.json({ settings: saveSettings({ ...loadSettings(), ...(req.body ?? {}) }) });
  });

  // Bauteilbibliothek (UX-011)
  const bin = express.raw({ type: '*/*', limit: '500mb' });
  const dec = (v: unknown) => { try { return typeof v === 'string' ? decodeURIComponent(v) : ''; } catch { return ''; } };
  app.get('/api/library', (_req, res) => res.json(listLibrary()));
  app.get('/api/library/trash', (_req, res) => res.json(listTrash()));
  app.get('/api/library/:id', (req, res) => { const b = readEntry(req.params.id); b ? res.type('application/octet-stream').send(b) : res.status(404).json({ error: 'Nicht gefunden.' }); });
  app.put('/api/library/:id', bin, (req, res) => {
    try {
      const origin = req.get('X-Origin');
      res.json(writeEntry(req.params.id, Buffer.isBuffer(req.body) ? req.body : Buffer.from(String(req.body ?? '')), { title: dec(req.get('X-Title')), origin: origin === undefined ? undefined : dec(origin) || null }));
    } catch (e) { res.status(500).json({ error: (e as Error).message }); }
  });
  // sendBeacon beim Schließen des Browserfensters (kann keine Kopfzeilen setzen: Titel als Abfrageparameter)
  app.post('/api/library/:id', bin, (req, res) => {
    try { writeEntry(req.params.id, Buffer.isBuffer(req.body) ? req.body : Buffer.from(String(req.body ?? '')), { title: String(req.query.title ?? '') }); res.status(204).end(); }
    catch (e) { res.status(500).json({ error: (e as Error).message }); }
  });
  app.get('/api/library/:id/thumb', (req, res) => { const t = readThumb(req.params.id); t ? res.type('text/plain').send(t) : res.status(204).end(); });
  app.put('/api/library/:id/thumb', express.text({ type: '*/*', limit: '5mb' }), (req, res) => { writeThumb(req.params.id, String(req.body ?? '')); res.status(204).end(); });
  app.patch('/api/library/:id', (req, res) => { setMeta(req.params.id, { ...(typeof req.body?.title === 'string' ? { title: req.body.title } : {}), ...('origin' in (req.body ?? {}) ? { origin: req.body.origin } : {}) }); res.status(204).end(); });
  app.delete('/api/library/:id', (req, res) => res.status(trashEntry(req.params.id) ? 204 : 404).end());
  app.post('/api/library/:id/restore', (req, res) => res.status(restoreEntry(req.params.id) ? 204 : 404).end());

  let busy = false;
  app.post('/api/generate', async (req, res) => {
    const body = req.body as GenerateRequest;
    if (typeof body?.prompt !== 'string' || !body.prompt.trim()) return res.status(400).json({ error: 'Bitte einen Text eingeben.' });
    if (body.prompt.length > 4000) return res.status(400).json({ error: 'Der Text ist zu lang (höchstens 4000 Zeichen).', kind: 'too_long' });
    if (body.model) {
      const errs = validateModelDoc(body.model, { meshRefs: Object.keys(body.meshes ?? {}) });
      if (errs.length) return res.status(400).json({ error: 'Das aktuelle Modell ist ungültig.', details: errs });
    }
    if (body.selection !== undefined && !(typeof body.selection?.text === 'string' && body.selection.text.length < 300 && [body.selection.point, body.selection.normal].every((v) => Array.isArray(v) && v.length === 3 && v.every((x) => typeof x === 'number' && Number.isFinite(x))))) return res.status(400).json({ error: 'Ungültige Auswahl im Modell.' });
    if (body.image !== undefined && (typeof body.image !== 'string' || !parseImage(body.image))) return res.status(400).json({ error: 'Das Bild hat kein unterstütztes Format (PNG, JPEG, WebP, GIF).' });
    if (body.meshes !== undefined && (typeof body.meshes !== 'object' || Object.values(body.meshes).some((m) => !Array.isArray(m?.size) || m.size.length !== 3 || m.size.some((x) => !(typeof x === 'number' && x > 0))))) return res.status(400).json({ error: 'Ungültige Angaben zu importierten Netzen.' });
    if (busy) return res.status(429).json({ error: 'Es läuft bereits eine Generierung.', kind: 'busy' });
    busy = true;
    const t = Date.now();
    // Bricht die Oberfläche die Anfrage ab (oder schließt sich), wird der CLI-Prozess beendet
    const ac = new AbortController();
    res.on('close', () => { if (!res.writableFinished) ac.abort(); });
    // Mit „Accept: application/x-ndjson“ kommt der Fortschritt zeilenweise (UX-022); das Ende ist eine
    // Zeile {type:"result"} oder {type:"error", status, …}. Ohne bleibt es eine einfache JSON-Antwort.
    const stream = /application\/x-ndjson/.test(req.get('Accept') ?? '');
    const line = (o: object) => { if (!res.writableEnded) res.write(JSON.stringify(o) + '\n'); };
    if (stream) { res.status(200).type('application/x-ndjson'); res.setHeader('Cache-Control', 'no-cache'); res.flushHeaders(); }
    const fail = (status: number, o: object) => {
      if (ac.signal.aborted) return;
      if (stream) { line({ type: 'error', status, ...o }); res.end(); } else if (!res.headersSent) res.status(status).json(o);
    };
    const mode: GenLogLine['mode'] = body.model ? 'aenderung' : body.clarification ? 'antwort' : 'neu';
    const settings = loadSettings();
    const logBase = { mode, promptLength: body.prompt.length, model: settings.model ?? null, image: !!body.image, ...(settings.logPrompts ? { prompt: body.prompt } : {}) };
    let attempts = 0;
    console.log(`[generate] ${body.model ? 'Änderung' : 'Neu'}: ${body.prompt.slice(0, 120)}`);
    try {
      const r = await generate(body, (s) => console.log(`[generate] ${s}`), ac.signal, (p: GenPhase) => {
        if (p.phase !== 'check') attempts = p.attempt;
        if (stream) line({ type: 'phase', ...p, t: Date.now() - t });
      });
      console.log(`[generate] fertig nach ${((Date.now() - t) / 1000).toFixed(1)} s, ${r.attempts} Versuch(e)`);
      noteAuth(true);
      appendGenLog({ time: new Date(t).toISOString(), ...logBase, status: r.response.status === 'rueckfrage' ? 'rueckfrage' : 'ok', durationMs: Date.now() - t, attempts: r.attempts });
      if (stream) { line({ type: 'result', ...r }); res.end(); } else res.json(r);
    } catch (e) {
      const err = e as Error & { details?: string[] };
      console.log(`[generate] ${ac.signal.aborted ? 'abgebrochen' : `Fehler: ${err.message}`}`);
      const kind = ac.signal.aborted ? 'aborted' : e instanceof CliError ? e.kind : 'invalid';
      appendGenLog({ time: new Date(t).toISOString(), ...logBase, status: ac.signal.aborted ? 'abgebrochen' : 'fehler', kind, durationMs: Date.now() - t, attempts: Math.max(attempts, 1) });
      if (e instanceof CliError) {
        if (e.kind === 'auth') noteAuth(false);
        fail(503, { error: err.message, kind: e.kind, details: e.raw ? [e.raw] : [], resetAt: e.resetAt, cli: currentCli().path });
      } else fail(502, { error: err.message, details: err.details, kind: 'invalid' });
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
    // Express 5 ruft den Callback auch bei einem Fehler (z. B. Port belegt) auf, mit dem Fehler als Argument
    const srv = createApp(distDir).listen(port, '127.0.0.1', (err?: Error) => (err ? reject(err) : resolve((srv.address() as AddressInfo).port)));
    srv.on('error', reject);
  });
}
