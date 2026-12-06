/** Einstellungen und Autosave als Dateien (in der Desktop-App im Benutzerordner der App). */
import { mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export interface Settings {
  cliPath?: string | null;
  model?: string | null;
  /** Toleranzprofil, wird neuen Modellen als Vorgabe mitgegeben */
  tolerances?: { fit: number; loose: number; screw: number; nozzle: number } | null;
  slicerPath?: string | null;
  theme?: 'hell' | 'dunkel' | null;
  /** Prompttexte ins Generierungsprotokoll schreiben (Standard: nein, nur Länge) */
  logPrompts?: boolean;
}

const file = () => process.env.DRUCKTEIL_SETTINGS || join(homedir(), '.druckteil-konstrukteur', 'settings.json');
export const settingsFile = () => file();
/** Ordner der geschlossenen Bauteile aus Version 0.7 (wird einmalig in die Bibliothek übernommen) */
export const closedDir = () => join(dirname(file()), 'geschlossen');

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
    logPrompts: s.logPrompts === true,
  };
  mkdirSync(dirname(file()), { recursive: true });
  writeFileSync(file(), JSON.stringify(clean, null, 2));
  return clean;
}
/** Schreibt atomar: erst in eine Nachbardatei, dann umbenennen. Ein Absturz hinterlässt nie eine halbe Datei. */
export function writeAtomic(target: string, data: string | Buffer) {
  mkdirSync(dirname(target), { recursive: true });
  const tmp = `${target}.${process.pid}.tmp`;
  writeFileSync(tmp, data);
  renameSync(tmp, target);
}
