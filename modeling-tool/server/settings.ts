/** Einstellungen und Autosave als Dateien (in der Desktop-App im Benutzerordner der App). */
import { mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export interface Settings {
  cliPath?: string | null;
  model?: string | null;
  /** Toleranzprofil, wird neuen Modellen als Vorgabe mitgegeben */
  tolerances?: { fit: number; loose: number; screw: number; nozzle: number } | null;
  slicerPath?: string | null;
  theme?: 'hell' | 'dunkel' | null;
}

const file = () => process.env.DRUCKTEIL_SETTINGS || join(homedir(), '.druckteil-konstrukteur', 'settings.json');
const autosaveFile = () => join(dirname(file()), 'autosave.json');

export const DEFAULT_TOLERANCES = { fit: 0.2, loose: 0.4, screw: 0.3, nozzle: 0.4 };

export function loadSettings(): Settings {
  try { return JSON.parse(readFileSync(file(), 'utf8')); } catch { return {}; }
}
export function saveSettings(s: Settings): Settings {
  const t = s.tolerances;
  const clean: Settings = {
    cliPath: s.cliPath?.trim() || null,
    model: s.model?.trim() || null,
    tolerances: t && [t.fit, t.loose, t.screw, t.nozzle].every((x) => typeof x === 'number' && x >= 0 && x < 10) ? t : null,
    slicerPath: s.slicerPath?.trim() || null,
    theme: s.theme === 'dunkel' || s.theme === 'hell' ? s.theme : null,
  };
  mkdirSync(dirname(file()), { recursive: true });
  writeFileSync(file(), JSON.stringify(clean, null, 2));
  return clean;
}
export function readAutosave(): string | null {
  try { return readFileSync(autosaveFile(), 'utf8'); } catch { return null; }
}
export function writeAutosave(text: string) {
  mkdirSync(dirname(autosaveFile()), { recursive: true });
  const tmp = autosaveFile() + '.tmp';
  writeFileSync(tmp, text);
  renameSync(tmp, autosaveFile()); // atomar, damit ein Absturz keine halbe Datei hinterlässt
}
