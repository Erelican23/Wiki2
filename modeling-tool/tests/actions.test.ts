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
    let sent: { clarification?: { answers?: string[] } } = {};
    api.generate = async (body) => { sent = body as typeof sent; return { response: { status: 'modell', modell: abstandshalter() }, attempts: 1, durationMs: 1 }; };
    A.setAnswer(0, '10 mm');
    await A.send('', { answer: true });
    expect(sent.clarification?.answers).toEqual(['10 mm']);
    expect(S.get().gen.phase).toBe('idle');
    expect(S.get().qAnswers).toEqual([]);
    expect(S.get().shown?.model.name).toBe(abstandshalter().name);
  });
  it('Offene Rückfrage blockiert nicht: Eingabezeile ändert das aktuelle Bauteil (UX-005)', async () => {
    await A.loadTemplate(tpl('winkel'));
    api.generate = async () => ({ response: { status: 'rueckfrage', fragen: [{ frage: 'Wie breit?' }, { frage: 'Wie tief?' }] }, attempts: 1, durationMs: 1 });
    await A.send('Bohrung ergänzen', { mode: 'change' });
    expect(S.get().question?.base).toBe('change');
    A.setAnswer(1, '30 mm');
    let body: { prompt?: string; clarification?: unknown; model?: unknown } = {};
    api.generate = async (b) => { body = b as typeof body; return { response: { status: 'modell', modell: S.get().shown!.model }, attempts: 1, durationMs: 1 }; };
    await A.send('Stärke 4 mm', { mode: 'change' });
    expect(body.prompt).toBe('Stärke 4 mm');
    expect(body.clarification).toBeUndefined();
    expect(S.get().gen.phase).toBe('question');
    expect(S.get().qAnswers).toEqual(['', '30 mm']);
    await A.send('', { answer: true });
    expect((body.clarification as { answers: string[] }).answers).toEqual(['', '30 mm']);
    expect(body.model).toBeTruthy();
    expect(S.get().gen.phase).toBe('idle');
  });
  it('Von Hand geänderte Werte: geschützt, Überschreiben wird gemeldet, „Meine Werte wiederherstellen“ (UX-028)', async () => {
    await A.loadTemplate(tpl('winkel'));
    const p0 = S.get().shown!.model.parameters[0];
    A.editParam(p0.id, p0.value + 7);
    await new Promise((r) => setTimeout(r, 120));
    expect(A.currentValues()[p0.id]).toBe(p0.value + 7);
    let body: { protected?: string[] } = {};
    const model = S.get().shown!.model;
    api.generate = async (b) => { body = b as typeof body; return { response: { status: 'modell', modell: model }, attempts: 1, durationMs: 1 }; };
    await A.send('Bohrungen als Langloch', { mode: 'change' });
    expect(body.protected).toEqual([p0.id]);
    const e = S.get().history.entries[S.get().history.cursor];
    expect(e.overrode?.[0]).toMatchObject({ id: p0.id, mine: p0.value + 7, theirs: p0.value });
    await A.restoreMyValues(e.id);
    expect(A.currentValues()[p0.id]).toBe(p0.value + 7);
    // Ganzes Teil: nichts geschützt
    await A.send('alles 20 % größer', { mode: 'change' });
    expect(body.protected).toEqual([]);
  });
  it('Abbruch: Antworten bleiben im Formular, Rückfrage bleibt offen', async () => {
    api.generate = async () => ({ response: { status: 'rueckfrage', fragen: [{ frage: 'Wie hoch?' }] }, attempts: 1, durationMs: 1 });
    await A.send('Gehäuse', { mode: 'new' });
    api.generate = (_b, signal) => new Promise((_res, rej) => signal!.addEventListener('abort', async () => { const { ApiError } = await import('../src/ui/api'); rej(new ApiError('Abgebrochen.', [], 'aborted')); }));
    A.setAnswer(0, '20 mm');
    const p = A.send('', { answer: true });
    await tick();
    expect(S.get().busy).not.toBeNull();
    A.cancelGeneration();
    await p;
    expect(S.get().qAnswers).toEqual(['20 mm']);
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

describe('Übergabe an den Slicer (UX-031)', () => {
  it('zwei Übergaben hintereinander ergeben zwei Dateinamen', () => {
    const t = new Date(2026, 11, 6, 9, 5, 7);
    const a = A.handoffName('Halter', 3, t), b = A.handoffName('Halter', 3, t);
    expect(a).toBe('halter-stand3-090507.3mf');
    expect(b).not.toBe(a);
  });
});

