/**
 * Befehle der Oberfläche ohne Browser: Neues Bauteil, Rückgängig, Rückfrage, Abbruch, Bindung an das Bauteil.
 * API und Plattform sind durch Attrappen ersetzt.
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import templates from '../src/templates/templates.json';

// Minimale Browser-Umgebung (keine echte Seite nötig)
const mem = new Map<string, string>();
Object.assign(globalThis, {
  window: Object.assign(globalThis, { innerWidth: 1440, matchMedia: () => ({ matches: false }) }),
  localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v), removeItem: (k: string) => mem.delete(k) },
  document: { getElementById: () => null, documentElement: { dataset: {} } },
});

const api = vi.hoisted(() => ({ lib: new Map<string, { title: string; bytes: Uint8Array }>(), generate: null as null | ((body: unknown, signal?: AbortSignal) => Promise<unknown>) }));
vi.mock('../src/ui/api', async (orig) => {
  const real = await orig<typeof import('../src/ui/api')>();
  return {
    ...real,
    writeLibrary: async (id: string, bytes: Uint8Array, title: string) => { api.lib.set(id, { title, bytes }); return { id, title, time: Date.now(), bytes: bytes.length }; },
    readLibrary: async (id: string) => api.lib.get(id)?.bytes ?? null,
    listLibrary: async () => [...api.lib].map(([id, e]) => ({ id, title: e.title, time: 0, bytes: e.bytes.length })),
    writeThumb: async () => undefined,
    generateModel: (body: unknown, signal?: AbortSignal) => api.generate!(body, signal),
    backendStatus: async () => ({ cli: 'fake', source: 'path', version: '1', loggedIn: true }),
    ping: async () => true,
  };
});

type T = { name: string; model: never };
const tpl = (id: string) => (templates as unknown as (T & { id: string })[]).find((t) => t.id === id)!;
let A: typeof import('../src/ui/state/actions');
let S: typeof import('../src/ui/state/store');
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

beforeAll(async () => {
  A = await import('../src/ui/state/actions');
  S = await import('../src/ui/state/store');
});
beforeEach(() => { S.resetStore(); A.resetLibraryState(); api.lib.clear(); });

const abstandshalter = () => JSON.parse(JSON.stringify(tpl('abstandshalter').model));

describe('Dokument', () => {
  it('Neues Bauteil zweimal hintereinander: beide vorigen sind in der Bibliothek (UX-001, UX-011)', async () => {
    await A.loadTemplate(tpl('winkel'));
    await A.loadTemplate(tpl('rohrschelle'));
    A.newProject();
    await A.flushAutosave();
    expect([...api.lib.values()].map((e) => e.title)).toEqual(['Winkel', 'Rohrschelle']);
    expect(S.get().shown).toBeNull();
  });
  it('Strg+Z auf der Startansicht tut nichts; das Bauteil kommt aus der Bibliothek zurück', async () => {
    await A.loadTemplate(tpl('winkel'));
    const id = S.get().docId;
    A.newProject();
    await A.flushAutosave();
    A.undo(); await tick();
    expect(S.get().shown).toBeNull();
    await A.refreshLibrary();
    expect(await A.openFromLibrary(id)).toBe(true);
    expect(S.get().docId).toBe(id);
    expect(S.get().title).toBe('Winkel');
    expect(S.get().history.entries.at(-1)!.kind).toBe('template');
  });
  it('Vorlagenwerte gelten nicht als Claude-Vorschläge (UX-023)', async () => {
    await A.loadTemplate(tpl('winkel'));
    expect(S.get().shown!.model.parameters.some((p) => p.source === 'vorschlag')).toBe(false);
  });
});

describe('Generierung', () => {
  it('Rückfrage, Antwort, Modell', async () => {
    api.generate = async () => ({ response: { status: 'rueckfrage', fragen: [{ frage: 'Wie hoch?', optionen: ['10 mm'] }] }, attempts: 1, durationMs: 1 });
    await A.send('Gehäuse', { mode: 'new' });
    expect(S.get().gen.phase).toBe('question');
    expect(S.get().question?.questions[0]).toMatchObject({ frage: 'Wie hoch?' });
    api.generate = async (body) => { expect((body as { clarification?: unknown }).clarification).toBeTruthy(); return { response: { status: 'modell', modell: abstandshalter() }, attempts: 1, durationMs: 1 }; };
    await A.send('10 mm');
    expect(S.get().gen.phase).toBe('idle');
    expect(S.get().shown?.model.name).toBe(abstandshalter().name);
  });
  it('Abbruch: Text zurück in die Eingabe, Rückfrage bleibt offen', async () => {
    api.generate = async () => ({ response: { status: 'rueckfrage', fragen: [{ frage: 'Wie hoch?' }] }, attempts: 1, durationMs: 1 });
    await A.send('Gehäuse', { mode: 'new' });
    api.generate = (_b, signal) => new Promise((_res, rej) => signal!.addEventListener('abort', async () => { const { ApiError } = await import('../src/ui/api'); rej(new ApiError('Abgebrochen.', [], 'aborted')); }));
    const p = A.send('20 mm');
    await tick();
    expect(S.get().busy).not.toBeNull();
    A.cancelGeneration();
    await p;
    expect(S.get().prompt).toBe('20 mm');
    expect(S.get().gen.phase).toBe('question');
  });
  it('Fehler: Eintrag mit Art und Lösung, Text bleibt erhalten (UX-010, UX-063)', async () => {
    const { ApiError } = await import('../src/ui/api');
    api.generate = async () => { throw new ApiError('Das Nutzungslimit von Claude ist erreicht.', ['usage limit'], 'limit', { resetAt: Date.now() + 3600_000 }); };
    await A.send('Abstandshalter', { mode: 'new' });
    const e = S.get().history.entries.at(-1)!;
    expect(e.errorKind).toBe('limit');
    expect(e.title).toMatch(/Nutzungslimit/);
    expect(e.detail).toMatch(/Wieder verfügbar ab/);
    expect(S.get().prompt).toBe('Abstandshalter');
  });
  it('Bauteil in der Wartezeit gewechselt: Ergebnis landet nicht im neuen Bauteil (UX-066)', async () => {
    await A.loadTemplate(tpl('winkel'));
    let release!: () => void;
    api.generate = () => new Promise((res) => { release = () => res({ response: { status: 'modell', modell: abstandshalter() }, attempts: 1, durationMs: 1 }); });
    const p = A.send('Mach ihn höher', { mode: 'change' });
    await tick();
    await A.loadTemplate(tpl('rohrschelle'));
    release(); await p;
    expect(S.get().title).toBe('Rohrschelle');
    expect(S.get().history.entries.every((e) => e.kind !== 'ai')).toBe(true);
    expect(S.get().offer?.reason).toBe('other-part');
  });
  it('Rückgängig in der Wartezeit: Ergebnis wird angeboten, nicht auf den älteren Stand geschrieben', async () => {
    await A.loadTemplate(tpl('abstandshalter'));
    const id = S.get().shown!.model.parameters[0].id;
    A.editParam(id, 17); await tick(100);
    let release!: () => void;
    api.generate = () => new Promise((res) => { release = () => res({ response: { status: 'modell', modell: abstandshalter() }, attempts: 1, durationMs: 1 }); });
    const p = A.send('Mach ihn höher', { mode: 'change' });
    await tick();
    A.undo(); await tick();
    release(); await p;
    expect(S.get().offer?.reason).toBe('moved');
    await A.offerApply();
    expect(S.get().offer).toBeNull();
    expect(S.get().history.entries.at(-1)!.kind).toBe('ai');
  });
});
