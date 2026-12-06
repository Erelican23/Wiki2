import { describe, expect, it } from 'vitest';
import * as H from '../src/core/history';
import { bindResult, genReduce, idle, reapplyEdits, type GenCtx, type GenState } from '../src/ui/state/genMachine';

const model = (ids: string[]) => ({ format: 'druckteil-modell', version: 1, name: 'T', parameters: ids.map((id) => ({ id, label: id, unit: 'mm', value: 1, source: 'angegeben' as const })), geometry: { type: 'cube', size: [1, 1, 1] } }) as never;
const ctx = (o: Partial<GenCtx> = {}): GenCtx => ({ docId: 'd1', docTitle: 'Teil', baseEntryId: null, mode: 'change', prompt: 'x', startedAt: 0, ...o });
const q = { entryId: 'q1', originalPrompt: 'Gehäuse', questions: [] };

describe('Zustandsautomat der Generierung (UX-030)', () => {
  it('idle → running → idle (Modell)', () => {
    const r = genReduce(idle, { type: 'send', ctx: ctx() });
    expect(r.phase).toBe('running');
    expect(genReduce(r, { type: 'model' })).toEqual(idle);
  });
  it('Änderung während offener Rückfrage: danach ist die Rückfrage wieder offen (UX-005)', () => {
    const r = genReduce({ phase: 'question', question: q }, { type: 'send', ctx: ctx({ mode: 'change' }) });
    expect(r.phase).toBe('running');
    expect(genReduce(r, { type: 'model' })).toEqual({ phase: 'question', question: q });
    const n = genReduce({ phase: 'question', question: q }, { type: 'send', ctx: ctx({ mode: 'new' }) });
    expect(genReduce(n, { type: 'model' })).toEqual(idle);
  });
  it('running → question → running → idle', () => {
    const r = genReduce(genReduce(idle, { type: 'send', ctx: ctx({ mode: 'new' }) }), { type: 'question', question: q });
    expect(r).toEqual({ phase: 'question', question: q });
    const r2 = genReduce(r, { type: 'send', ctx: ctx({ mode: 'answer' }) });
    expect(r2.phase === 'running' && r2.question).toEqual(q);
    expect(genReduce(r2, { type: 'model' })).toEqual(idle);
  });
  it('Fehler oder Abbruch bei einer Antwort lassen die Rückfrage offen', () => {
    const running: GenState = { phase: 'running', ctx: ctx({ mode: 'answer' }), question: q };
    expect(genReduce(running, { type: 'error' })).toEqual({ phase: 'question', question: q });
    expect(genReduce(running, { type: 'abort' })).toEqual({ phase: 'question', question: q });
  });
  it('Fehler ohne Rückfrage → idle; Verwerfen beendet eine Rückfrage', () => {
    expect(genReduce(genReduce(idle, { type: 'send', ctx: ctx() }), { type: 'error' })).toEqual(idle);
    expect(genReduce({ phase: 'question', question: q }, { type: 'dismiss' })).toEqual(idle);
  });
  it('nie zwei Anfragen gleichzeitig; unpassende Ereignisse ändern nichts', () => {
    const r = genReduce(idle, { type: 'send', ctx: ctx({ prompt: 'a' }) });
    expect(genReduce(r, { type: 'send', ctx: ctx({ prompt: 'b' }) })).toBe(r);
    expect(genReduce(idle, { type: 'model' })).toBe(idle);
    expect(genReduce(idle, { type: 'dismiss' })).toBe(idle);
    expect(genReduce(r, { type: 'dismiss' })).toBe(r);
  });
});

describe('Ergebnis an Bauteil und Stand binden (UX-066)', () => {
  const snap = (v: Record<string, number>) => ({ model: model(Object.keys(v)), values: v, locked: [] });
  let h = H.pushState(H.emptyHistory(), { kind: 'template', title: 'A', snap: snap({ a: 1, b: 2 }) });
  const base = h.entries[h.cursor].id;
  it('unverändert → anwenden', () => expect(bindResult(ctx({ baseEntryId: base }), 'd1', h)).toEqual({ kind: 'apply' }));
  it('anderes Bauteil → anbieten', () => expect(bindResult(ctx({ baseEntryId: base }), 'd2', h)).toEqual({ kind: 'offer', reason: 'other-part' }));
  it('nur Maßänderungen in der Wartezeit → anwenden und Maße erneut anwenden', () => {
    const h2 = H.pushState(h, { kind: 'edit', title: 'a', paramId: 'a', snap: snap({ a: 5, b: 2 }) });
    const b = bindResult(ctx({ baseEntryId: base }), 'd1', h2);
    expect(b.kind).toBe('apply-reapply');
  });
  it('Rückgängig in der Wartezeit → anbieten statt auf den älteren Stand schreiben', () => {
    const h2 = H.pushState(h, { kind: 'edit', title: 'a', paramId: 'a', snap: snap({ a: 5, b: 2 }) });
    const c = ctx({ baseEntryId: h2.entries[h2.cursor].id });
    expect(bindResult(c, 'd1', H.undo(h2))).toEqual({ kind: 'offer', reason: 'moved' });
  });
  it('anderer Schritt als Maßänderung in der Wartezeit → anbieten', () => {
    const h2 = H.pushState(h, { kind: 'element', title: 'Bohrung', snap: snap({ a: 1, b: 2 }) });
    expect(bindResult(ctx({ baseEntryId: base }), 'd1', h2)).toEqual({ kind: 'offer', reason: 'moved' });
  });
  it('neues Bauteil: angewendet nur, wenn am Dokument nichts passiert ist', () => {
    expect(bindResult(ctx({ mode: 'new', baseEntryId: base }), 'd1', h)).toEqual({ kind: 'apply' });
    expect(bindResult(ctx({ mode: 'new', baseEntryId: null }), 'd1', h)).toEqual({ kind: 'offer', reason: 'moved' });
  });
  it('Maße aus der Wartezeit: vorhandene übernehmen, entfallene melden', () => {
    h = H.pushState(h, { kind: 'edit', title: 'a', paramId: 'a', snap: snap({ a: 5, b: 2, c: 9 }) });
    const r = reapplyEdits([h.entries[h.cursor]], { a: 1, b: 2, c: 3 }, { values: { a: 10, b: 20 }, paramIds: ['a', 'b'] });
    expect(r.values).toEqual({ a: 5, b: 20 });
    expect(r.applied).toEqual(['a']);
    expect(r.dropped).toEqual(['c']);
  });
});
