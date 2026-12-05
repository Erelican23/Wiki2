import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { currentCli } from './claude';
import { startServer } from './app';

const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
startServer(Number(process.env.PORT || 8787), dist).then((port) =>
  console.log(`Backend läuft auf http://127.0.0.1:${port} (CLI: ${currentCli().path})`));
