/** Einfache Einstellungen als JSON-Datei (in der Desktop-App im Benutzerordner der App). */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export interface Settings { cliPath?: string | null; model?: string | null }

const file = () => process.env.DRUCKTEIL_SETTINGS || join(homedir(), '.druckteil-konstrukteur', 'settings.json');

export function loadSettings(): Settings {
  try { return JSON.parse(readFileSync(file(), 'utf8')); } catch { return {}; }
}
export function saveSettings(s: Settings): Settings {
  const clean: Settings = { cliPath: s.cliPath?.trim() || null, model: s.model?.trim() || null };
  mkdirSync(dirname(file()), { recursive: true });
  writeFileSync(file(), JSON.stringify(clean, null, 2));
  return clean;
}
