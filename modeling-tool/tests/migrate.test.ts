import { describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { migrateLegacyData } from '../electron/migrate';

const dirs = () => { const root = mkdtempSync(join(tmpdir(), 'ms-mig-')); return { old: join(root, 'Druckteil-Konstrukteur'), neu: join(root, 'MorphSmith') }; };

describe('Datenübernahme nach Umbenennung', () => {
  it('kopiert Einstellungen, Autosave und Zuletzt-Liste in den neuen Ordner', () => {
    const { old, neu } = dirs();
    mkdirSync(old, { recursive: true });
    writeFileSync(join(old, 'settings.json'), '{"cliPath":"x"}');
    writeFileSync(join(old, 'autosave.json'), '{"a":1}');
    writeFileSync(join(old, 'recent.json'), '[]');
    writeFileSync(join(old, 'Cookies'), 'nicht kopieren');
    expect(migrateLegacyData(old, neu).sort()).toEqual(['autosave.json', 'recent.json', 'settings.json']);
    expect(readFileSync(join(neu, 'settings.json'), 'utf8')).toBe('{"cliPath":"x"}');
    expect(existsSync(join(neu, 'Cookies'))).toBe(false);
    expect(existsSync(join(old, 'settings.json'))).toBe(true);
  });
  it('überschreibt nichts, wenn der neue Ordner schon Daten hat', () => {
    const { old, neu } = dirs();
    mkdirSync(old, { recursive: true }); mkdirSync(neu, { recursive: true });
    writeFileSync(join(old, 'settings.json'), 'alt'); writeFileSync(join(old, 'recent.json'), 'alt');
    writeFileSync(join(neu, 'settings.json'), 'neu');
    expect(migrateLegacyData(old, neu)).toEqual([]);
    expect(readFileSync(join(neu, 'settings.json'), 'utf8')).toBe('neu');
    expect(existsSync(join(neu, 'recent.json'))).toBe(false);
  });
  it('tut nichts ohne alten Ordner', () => {
    const { old, neu } = dirs();
    expect(migrateLegacyData(old, neu)).toEqual([]);
    expect(existsSync(neu)).toBe(false);
  });
});
