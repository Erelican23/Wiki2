/** Dateihilfen ohne Electron-Abhängigkeit (testbar). */
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute } from 'node:path';

/** Nur absolute Pfade werden direkt beschrieben; alles andere (z. B. ein bloßer Dateiname aus dem Browser) geht über „Speichern unter“. */
export const usableSavePath = (p: string | undefined | null): p is string => !!p && isAbsolute(p);

/** Schreibt atomar: erst in eine Nachbardatei, dann umbenennen. */
export function writeAtomic(target: string, data: string | Buffer) {
  mkdirSync(dirname(target), { recursive: true });
  const tmp = `${target}.${process.pid}.tmp`;
  writeFileSync(tmp, data);
  renameSync(tmp, target);
}

/** Verständliche Ursache für einen Schreibfehler */
export function writeErrorText(e: NodeJS.ErrnoException, target: string): string {
  if (e.code === 'EACCES' || e.code === 'EPERM') return `Keine Schreibberechtigung für „${target}“ (Datei schreibgeschützt oder Ordner gesperrt).`;
  if (e.code === 'ENOSPC') return 'Auf dem Laufwerk ist kein Platz mehr.';
  if (e.code === 'ENOENT') return `Der Ordner existiert nicht mehr: „${dirname(target)}“.`;
  if (e.code === 'EBUSY') return `„${target}“ ist in einem anderen Programm geöffnet.`;
  return `„${target}“ ließ sich nicht schreiben: ${e.message}`;
}
