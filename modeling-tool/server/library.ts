/**
 * Bauteilbibliothek (UX-011): jedes Bauteil ist eine Datei im Ordner „bauteile“ neben den Einstellungen,
 * automatisch gespeichert bei jeder Änderung. Löschen verschiebt in den Papierkorb (30 Tage).
 *   <id>.morph       Inhalt (.morph-Container oder, nach der Übernahme, ein älteres JSON-Projekt)
 *   <id>.meta.json   Titel, Zeit, Größe, Ursprungsdatei
 *   <id>.thumb       Vorschaubild als data:-URL
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { closedDir, settingsFile, writeAtomic } from './settings';

export interface LibEntry { id: string; title: string; time: number; bytes: number; origin?: string | null; deletedAt?: number }

export const TRASH_DAYS = 30;
const libDir = () => join(dirname(settingsFile()), 'bauteile');
const trashDir = () => join(libDir(), 'papierkorb');
const safeId = (id: string) => /^[a-zA-Z0-9-]{1,80}$/.test(id);
const metaOf = (dir: string, id: string): LibEntry | null => { try { return JSON.parse(readFileSync(join(dir, `${id}.meta.json`), 'utf8')); } catch { return null; } };

function listDir(dir: string): LibEntry[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.morph')).map((f) => {
    const id = f.slice(0, -6);
    const m = metaOf(dir, id);
    const st = statSync(join(dir, f));
    return { id, title: m?.title || 'Bauteil', time: m?.time ?? st.mtimeMs, bytes: st.size, origin: m?.origin ?? null, ...(m?.deletedAt ? { deletedAt: m.deletedAt } : {}) };
  }).sort((a, b) => b.time - a.time);
}

export function listLibrary(): LibEntry[] { migrateOnce(); purgeTrash(); return listDir(libDir()); }
export function listTrash(): LibEntry[] { purgeTrash(); return listDir(trashDir()); }

export function readEntry(id: string): Buffer | null {
  if (!safeId(id)) return null;
  try { return readFileSync(join(libDir(), `${id}.morph`)); } catch { return null; }
}
export function readThumb(id: string): string | null {
  if (!safeId(id)) return null;
  for (const d of [libDir(), trashDir()]) { try { return readFileSync(join(d, `${id}.thumb`), 'utf8'); } catch { /* weiter */ } }
  return null;
}

export function writeEntry(id: string, data: Buffer, meta: { title: string; origin?: string | null }): LibEntry {
  if (!safeId(id)) throw new Error('Ungültige Kennung.');
  mkdirSync(libDir(), { recursive: true });
  writeAtomic(join(libDir(), `${id}.morph`), data);
  const old = metaOf(libDir(), id);
  const entry: LibEntry = { id, title: meta.title || 'Bauteil', time: Date.now(), bytes: data.length, origin: meta.origin === undefined ? old?.origin ?? null : meta.origin };
  writeAtomic(join(libDir(), `${id}.meta.json`), JSON.stringify(entry));
  return entry;
}
export function writeThumb(id: string, dataUrl: string) {
  if (!safeId(id) || !/^data:image\/(png|jpeg);base64,/.test(dataUrl)) return;
  writeAtomic(join(libDir(), `${id}.thumb`), dataUrl);
}
export function setMeta(id: string, patch: Partial<Pick<LibEntry, 'title' | 'origin'>>) {
  const m = metaOf(libDir(), id); if (!m) return;
  writeAtomic(join(libDir(), `${id}.meta.json`), JSON.stringify({ ...m, ...patch }));
}

const move = (from: string, to: string, id: string) => {
  mkdirSync(to, { recursive: true });
  for (const ext of ['.morph', '.meta.json', '.thumb']) if (existsSync(join(from, id + ext))) renameSync(join(from, id + ext), join(to, id + ext));
};
export function trashEntry(id: string): boolean {
  if (!safeId(id) || !existsSync(join(libDir(), `${id}.morph`))) return false;
  const m = metaOf(libDir(), id);
  if (m) writeAtomic(join(libDir(), `${id}.meta.json`), JSON.stringify({ ...m, deletedAt: Date.now() }));
  move(libDir(), trashDir(), id);
  return true;
}
export function restoreEntry(id: string): boolean {
  if (!safeId(id) || !existsSync(join(trashDir(), `${id}.morph`))) return false;
  move(trashDir(), libDir(), id);
  const m = metaOf(libDir(), id);
  if (m) { delete m.deletedAt; writeAtomic(join(libDir(), `${id}.meta.json`), JSON.stringify(m)); }
  return true;
}
function purgeTrash() {
  const limit = Date.now() - TRASH_DAYS * 24 * 3600_000;
  for (const e of listDir(trashDir())) if ((e.deletedAt ?? e.time) < limit) for (const ext of ['.morph', '.meta.json', '.thumb']) rmSync(join(trashDir(), e.id + ext), { force: true });
}

/**
 * Einmalige Übernahme beim ersten Start mit Bibliothek: automatische Sicherung, geschlossene Bauteile (UX-001)
 * und zuletzt geöffnete Dateien der Desktop-App erscheinen als Bauteile.
 */
let migrated = false;
function migrateOnce() {
  if (migrated) return;
  migrated = true;
  const marker = join(libDir(), '.uebernommen');
  if (existsSync(marker)) return;
  mkdirSync(libDir(), { recursive: true });
  const base = dirname(settingsFile());
  let n = 0;
  const take = (text: string, time: number, origin: string | null) => {
    let title = 'Bauteil';
    try { const j = JSON.parse(text); if (j?.format !== 'druckteil-projekt') return; title = j.title || j.model?.name || title; } catch { return; }
    const id = `alt-${time.toString(36)}-${(n++).toString(36)}`;
    writeAtomic(join(libDir(), `${id}.morph`), text);
    writeAtomic(join(libDir(), `${id}.meta.json`), JSON.stringify({ id, title, time, bytes: Buffer.byteLength(text), origin }));
  };
  const seen = new Set<string>();
  const tryFile = (p: string, origin: string | null) => {
    try { const text = readFileSync(p, 'utf8'); const key = text.length + ':' + text.slice(0, 200); if (seen.has(key)) return; seen.add(key); take(text, statSync(p).mtimeMs, origin); } catch { /* fehlt oder unlesbar */ }
  };
  tryFile(join(base, 'autosave.json'), null);
  if (existsSync(closedDir())) for (const f of readdirSync(closedDir())) if (f.endsWith('.json')) tryFile(join(closedDir(), f), null);
  try {
    const recent = JSON.parse(readFileSync(join(base, 'recent.json'), 'utf8')) as { path: string }[];
    for (const r of recent) if (r?.path && existsSync(r.path)) tryFile(r.path, r.path);
  } catch { /* keine Liste */ }
  writeFileSync(marker, new Date().toISOString());
}
/** Nur für Tests */
export const resetMigrationFlag = () => { migrated = false; };
export const originName = (p?: string | null) => (p ? basename(p) : null);
