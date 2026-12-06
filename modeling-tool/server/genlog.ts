/** Generierungsprotokoll (UX-050): eine JSON-Zeile pro Anfrage in generations.log neben settings.json. */
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { settingsFile } from './settings';

export interface GenLogLine {
  time: string;
  mode: 'neu' | 'aenderung' | 'antwort';
  status: 'ok' | 'rueckfrage' | 'fehler' | 'abgebrochen';
  durationMs: number;
  attempts: number;
  kind?: string;
  promptLength: number;
  model?: string | null;
  image?: boolean;
  /** nur mit Einstellung „Prompttexte protokollieren“ */
  prompt?: string;
}

export const logFile = () => join(dirname(settingsFile()), 'generations.log');
const MAX_BYTES = 2_000_000;

export function appendGenLog(line: GenLogLine) {
  try {
    const f = logFile();
    mkdirSync(dirname(f), { recursive: true });
    // Größe begrenzen: alte Datei einmal als .1 behalten
    if (existsSync(f) && statSync(f).size > MAX_BYTES) renameSync(f, `${f}.1`);
    appendFileSync(f, JSON.stringify(line) + '\n');
  } catch { /* Protokoll darf eine Generierung nie scheitern lassen */ }
}

export function readGenLog(max = 200): GenLogLine[] {
  try {
    return readFileSync(logFile(), 'utf8').split('\n').filter(Boolean).slice(-max).map((l) => JSON.parse(l) as GenLogLine);
  } catch { return []; }
}
