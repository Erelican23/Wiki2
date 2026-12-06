import { mkdirSync, mkdtempSync, writeFileSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

const proj = (title: string) => JSON.stringify({ format: 'druckteil-projekt', version: 2, savedAt: '', title, model: { name: title }, values: {} });
let dir = '';
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'ms-lib-'));
  process.env.DRUCKTEIL_SETTINGS = join(dir, 'settings.json');
  (await import('../server/library')).resetMigrationFlag();
});

describe('Bauteilbibliothek (UX-011)', () => {
  it('übernimmt beim ersten Start Sicherung, geschlossene Bauteile und zuletzt geöffnete Dateien', async () => {
    writeFileSync(join(dir, 'autosave.json'), proj('Aus der Sicherung'));
    mkdirSync(join(dir, 'geschlossen'));
    writeFileSync(join(dir, 'geschlossen', '00000000000001-winkel.json'), proj('Winkel'));
    const ext = join(dir, 'extern.json'); writeFileSync(ext, proj('Externe Datei'));
    writeFileSync(join(dir, 'recent.json'), JSON.stringify([{ path: ext }, { path: join(dir, 'fehlt.json') }]));
    const L = await import('../server/library');
    const list = L.listLibrary();
    expect(list.map((e) => e.title).sort()).toEqual(['Aus der Sicherung', 'Externe Datei', 'Winkel']);
    expect(list.find((e) => e.title === 'Externe Datei')!.origin).toBe(ext);
    // nur einmal
    L.resetMigrationFlag();
    expect(L.listLibrary().length).toBe(3);
  });
  it('20 Bauteile bleiben alle erhalten; Löschen verschiebt in den Papierkorb, Wiederherstellen holt zurück', async () => {
    const L = await import('../server/library');
    for (let i = 0; i < 20; i++) L.writeEntry(`doc-${i}`, Buffer.from(proj(`Teil ${i}`)), { title: `Teil ${i}` });
    expect(L.listLibrary().length).toBe(20);
    expect(L.trashEntry('doc-3')).toBe(true);
    expect(L.listLibrary().length).toBe(19);
    expect(L.listTrash().map((e) => e.id)).toEqual(['doc-3']);
    expect(L.restoreEntry('doc-3')).toBe(true);
    expect(L.listLibrary().length).toBe(20);
    expect(L.readEntry('../settings')).toBeNull();
  });
  it('Papierkorb leert sich nach 30 Tagen', async () => {
    const L = await import('../server/library');
    L.writeEntry('alt', Buffer.from(proj('Alt')), { title: 'Alt' });
    L.trashEntry('alt');
    const metaPath = join(dir, 'bauteile', 'papierkorb', 'alt.meta.json');
    writeFileSync(metaPath, JSON.stringify({ id: 'alt', title: 'Alt', time: 0, bytes: 1, deletedAt: Date.now() - 31 * 24 * 3600_000 }));
    utimesSync(metaPath, new Date(0), new Date(0));
    expect(L.listTrash()).toEqual([]);
  });
});
