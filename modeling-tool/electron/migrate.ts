/**
 * Übernimmt beim ersten Start nach der Umbenennung (Druckteil-Konstrukteur → MorphSmith)
 * Einstellungen, Autosave und zuletzt geöffnete Dateien aus dem alten Benutzerordner.
 * Kopiert nur, was im neuen Ordner noch fehlt, und lässt den alten Ordner unangetastet.
 */
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const LEGACY_FILES = ['settings.json', 'autosave.json', 'recent.json'];

export function migrateLegacyData(oldDir: string, newDir: string): string[] {
  const copied: string[] = [];
  if (oldDir === newDir || !existsSync(oldDir)) return copied;
  // Hat der neue Ordner schon eigene Daten, gilt die Übernahme als erledigt.
  if (LEGACY_FILES.some((f) => existsSync(join(newDir, f)))) return copied;
  for (const f of LEGACY_FILES) {
    const src = join(oldDir, f);
    if (!existsSync(src)) continue;
    try {
      mkdirSync(newDir, { recursive: true });
      copyFileSync(src, join(newDir, f));
      copied.push(f);
    } catch { /* eine fehlende Datei darf den Start nicht verhindern */ }
  }
  return copied;
}
