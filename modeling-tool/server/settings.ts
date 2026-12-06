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
}

const file = () => process.env.DRUCKTEIL_SETTINGS || join(homedir(), '.druckteil-konstrukteur', 'settings.json');
const autosaveFile = () => join(dirname(file()), 'autosave.json');
/** Ordner für geschlossene Bauteile (vor jedem „Neues Bauteil“ wird das bisherige hier abgelegt) */
export const closedDir = () => join(dirname(file()), 'geschlossen');
export const CLOSED_KEEP = 20;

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
/** Schreibt atomar: erst in eine Nachbardatei, dann umbenennen. Ein Absturz hinterlässt nie eine halbe Datei. */
export function writeAtomic(target: string, data: string | Buffer) {
  mkdirSync(dirname(target), { recursive: true });
  const tmp = `${target}.${process.pid}.tmp`;
  writeFileSync(tmp, data);
  renameSync(tmp, target);
}
export function writeAutosave(text: string) { writeAtomic(autosaveFile(), text); }

export interface ClosedPart { id: string; title: string; time: number; bytes: number }
const safeId = (id: string) => /^[a-z0-9-]{1,80}$/.test(id);
export function listClosed(): ClosedPart[] {
  try {
    return readdirSync(closedDir()).filter((f) => f.endsWith('.json')).map((f) => {
      const p = join(closedDir(), f); const st = statSync(p);
      let title = f;
      try { title = JSON.parse(readFileSync(p, 'utf8')).title || title; } catch { /* Titel bleibt der Dateiname */ }
      const id = f.slice(0, -5);
      return { id, title, time: Number(id.slice(0, 14)) || st.mtimeMs, bytes: st.size };
    }).sort((a, b) => (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
  } catch { return []; }
}
export function readClosed(id: string): string | null {
  if (!safeId(id)) return null;
  try { return readFileSync(join(closedDir(), `${id}.json`), 'utf8'); } catch { return null; }
}
/** Legt ein Bauteil ab und behält nur die letzten CLOSED_KEEP. Liefert die neue Kennung. */
let lastClosed = 0;
export function writeClosed(text: string, title: string): string {
  const slug = title.toLowerCase().replace(/[äöüß]/g, (c) => ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' })[c]!).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'bauteil';
  // Kennung beginnt mit einer streng steigenden Zeit (ms, 14 Stellen): Sortieren nach Kennung = nach Alter
  const now = Math.max(Date.now(), lastClosed + 1); lastClosed = now;
  const id = `${String(now).padStart(14, '0')}-${slug}`;
  writeAtomic(join(closedDir(), `${id}.json`), text);
  for (const old of listClosed().slice(CLOSED_KEEP)) { try { unlinkSync(join(closedDir(), `${old.id}.json`)); } catch { /* egal */ } }
  return id;
}
