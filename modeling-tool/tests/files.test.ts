import { chmodSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { usableSavePath, writeAtomic, writeErrorText } from '../electron/files';

describe('Speichern in der Desktop-App (UX-067, UX-069)', () => {
  it('beschreibt nur absolute Pfade direkt; ein bloßer Dateiname führt zu „Speichern unter“', () => {
    expect(usableSavePath('halter.json')).toBe(false);
    expect(usableSavePath('./halter.json')).toBe(false);
    expect(usableSavePath('')).toBe(false);
    expect(usableSavePath(undefined)).toBe(false);
    expect(usableSavePath(join(tmpdir(), 'halter.json'))).toBe(true);
  });
  it('schreibt atomar und hinterlässt keine Zwischendatei', () => {
    const d = mkdtempSync(join(tmpdir(), 'ms-files-'));
    const f = join(d, 'teil.json');
    writeFileSync(f, 'alt');
    writeAtomic(f, 'neu');
    expect(readFileSync(f, 'utf8')).toBe('neu');
    expect(readdirSync(d)).toEqual(['teil.json']);
  });
  it('scheitert das Schreiben, bleibt die alte Datei lesbar und die Ursache ist verständlich', () => {
    if (process.platform === 'win32' || process.getuid?.() === 0) return; // Rechte lassen sich hier nicht entziehen
    const d = mkdtempSync(join(tmpdir(), 'ms-files-'));
    const f = join(d, 'teil.json');
    writeFileSync(f, 'alt');
    chmodSync(d, 0o500);
    try {
      let err: NodeJS.ErrnoException | null = null;
      try { writeAtomic(f, 'neu'); } catch (e) { err = e as NodeJS.ErrnoException; }
      expect(err).not.toBeNull();
      expect(readFileSync(f, 'utf8')).toBe('alt');
      expect(writeErrorText(err!, f)).toMatch(/Schreibberechtigung/);
    } finally { chmodSync(d, 0o700); }
  });
});
