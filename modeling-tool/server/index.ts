import express from 'express';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CLI, CliError, cliVersion } from './claude';
import { generate } from './generate';
import { validateModelDoc } from '../src/core/model';
import type { GenerateRequest } from './prompt';

const PORT = Number(process.env.PORT || 8787);
const app = express();
app.use(express.json({ limit: '2mb' }));

app.get('/api/status', async (_req, res) => {
  res.json({ cli: CLI, version: await cliVersion() });
});

let busy = false;
app.post('/api/generate', async (req, res) => {
  const body = req.body as GenerateRequest;
  if (typeof body?.prompt !== 'string' || !body.prompt.trim()) return res.status(400).json({ error: 'Bitte einen Text eingeben.' });
  if (body.prompt.length > 4000) return res.status(400).json({ error: 'Der Text ist zu lang (max. 4000 Zeichen).' });
  if (body.model) {
    const errs = validateModelDoc(body.model);
    if (errs.length) return res.status(400).json({ error: 'Das aktuelle Modell ist ungültig.', details: errs });
  }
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

// Produktionsmodus: gebaute Oberfläche ausliefern
const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(join(dist, 'index.html')));
}

app.listen(PORT, '127.0.0.1', () => console.log(`Backend läuft auf http://127.0.0.1:${PORT} (CLI: ${CLI})`));
