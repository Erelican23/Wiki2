/**
 * Bauteil als Dokument der Bibliothek: neu, Vorlage, öffnen, als Datei exportieren.
 * Jedes Bauteil hat eine feste Kennung (docId) und wird automatisch in der Bibliothek gespeichert (library.ts).
 */
import * as H from '../../core/history';
import { encodeMesh, upgradeImportScale, type ImportedMesh } from '../../core/importers';
import { defaultValues, type GeoNode, type ModelDoc } from '../../core/model';
import { readProjectBytes } from '../../core/morphFile';
import { makeProject } from '../../core/project';
import { patchLibrary } from '../api';
import { baseName, desktop, fileName, isDesktop, openProjectDialog, saveAs, SaveError } from '../platform';
import { get, newDocId, set, type Assets } from './store';
import { notify, show } from './core';
import { genDispatch } from './generation';
import { flushAutosave, openFromLibrary, rememberOpenDoc, serialize, upsertLibraryEntry } from './library';

/**
 * Neues, leeres Dokument. Das bisherige bleibt in der Bibliothek (ausstehendes Speichern wird vorher geschrieben).
 * Liefert Titel und Kennung des bisherigen Bauteils, falls es Inhalt hatte.
 */
export function startFresh(title: string): { id: string; title: string } | null {
  const s = get();
  const had = s.history.entries.some((e) => e.snap) ? { id: s.docId, title: s.title } : null;
  void flushAutosave();
  // Eine offene Rückfrage gehört zum bisherigen Bauteil; eine laufende Anfrage bleibt an ihr Bauteil gebunden (UX-066)
  if (s.gen.phase === 'question') genDispatch({ type: 'dismiss' });
  set({ docId: newDocId(), notices: s.notices.filter((x) => !x.action), history: H.emptyHistory(), assets: {}, title, projectPath: null, fileSnapshot: null, saveState: 'leer', savedAt: null, autosaveError: null, newPartHint: null, compare: null, tool: 'orbit', focusGroup: null, draft: null, unreadable: [], paramErrors: [], selection: null });
  return had;
}
const backTo = (prev: { id: string; title: string } | null, what: string) => {
  if (prev) notify(`${what} „${prev.title}“ ist in der Bibliothek.`, 'info', { action: { label: `Zurück zu „${prev.title}“`, run: () => void openFromLibrary(prev.id) } });
};

/** Zur Bibliothek (Startansicht). Ein leeres Dokument wird nicht gespeichert. */
export function newProject() {
  const prev = startFresh('Neues Bauteil');
  rememberOpenDoc(null);
  void show(null);
  backTo(prev, 'Neues Bauteil begonnen.');
}
export const goHome = newProject;

export async function loadTemplate(t: { name: string; model: ModelDoc }) {
  set({ dialog: null });
  // Werte einer Vorlage sind Vorgaben der Vorlage, keine Vorschläge von Claude
  const model: ModelDoc = { ...t.model, parameters: t.model.parameters.map((p) => (p.source === 'vorschlag' ? { ...p, source: 'angegeben' as const } : p)) };
  const snap: H.Snap = { model, values: defaultValues(model), locked: [] };
  const errs = await show(snap, { fit: true, assets: {} });
  if (errs) { notify('Diese Vorlage lässt sich nicht berechnen.', 'error', { details: errs }); return; }
  const prev = startFresh(t.name);
  set((s) => ({ history: H.pushState(s.history, { kind: 'template', title: `Vorlage „${t.name}“`, detail: `${t.model.parameters.length} Maße`, snap }), saveState: 'ungesichert' }));
  backTo(prev, `Vorlage „${t.name}“ geladen.`);
}

export function usedAssets(h: H.History, assets: Assets) {
  const refs = new Set<string>();
  const scan = (n: GeoNode) => { if (n.type === 'mesh') refs.add(n.ref); if ('children' in n) n.children.forEach(scan); };
  for (const e of h.entries) if (e.snap) scan(e.snap.model.geometry);
  return Object.fromEntries(Object.entries(assets).filter(([k]) => refs.has(k)));
}
/** Projektdaten ohne Netze (die stehen im .morph-Container getrennt) */
export function projectOf(history: H.History, title: string) {
  const snap = H.current(history); if (!snap) return null;
  return makeProject(snap.model, snap.values, { title, locked: snap.locked, history });
}
/** Älteres JSON-Format mit eingebetteten Netzen (für .json-Dateien und den Notfall beim Schließen des Browsers) */
export function legacyJson(history: H.History, assets: Assets, title: string) {
  const p = projectOf(history, title); if (!p) return null;
  const a = usedAssets(history, assets);
  return JSON.stringify({ ...p, ...(Object.keys(a).length ? { assets: Object.fromEntries(Object.entries(a).map(([k, m]) => [k, encodeMesh(m)])) } : {}) });
}

/** Meldet einen Schreibfehler mit Ursache und dem Ausweg „Als Datei exportieren …“ */
export function writeFailed(what: string, e: unknown) {
  const msg = e instanceof SaveError ? e.message : (e as Error)?.message ?? String(e);
  notify(`${what} fehlgeschlagen.`, 'error', { kind: 'save', details: [msg], action: { label: 'Als Datei exportieren …', run: () => void save(true) } });
}

/**
 * Strg+S: Das Bauteil ist ohnehin in der Bibliothek gespeichert. Ist es mit einer Datei verknüpft (geöffnet oder
 * früher exportiert), wird diese aktualisiert; sonst bzw. mit `as` öffnet sich „Als Datei exportieren“.
 */
export async function save(as = false) {
  const s = get();
  if (!H.current(s.history)) { notify('Es gibt noch nichts zu speichern.'); return; }
  const linked = !as && s.projectPath ? s.projectPath : undefined;
  const legacy = !!linked && /\.json$/i.test(linked);
  let target: string | null;
  try {
    const data = legacy ? legacyJson(s.history, s.assets, s.title)! : await serialize(s);
    target = await saveAs(`${fileName(s.title)}.morph`, data, legacy ? 'json' : 'morph', linked);
  } catch (e) { writeFailed(linked ? 'Speichern in die Datei' : 'Export', e); return; }
  if (!target) return;
  const path = isDesktop ? target : null;
  set({ projectPath: path, fileSnapshot: s.history });
  if (path) void patchLibrary(s.docId, { origin: path });
  notify(`${linked ? 'Datei aktualisiert' : 'Als Datei gespeichert'}: ${baseName(target)}`, 'ok', { kind: 'save' });
}

/**
 * Öffnet Projektdaten (.morph oder älteres JSON). Ohne `docId` wird das Bauteil neu in die Bibliothek übernommen
 * (Öffnen, Ziehen, Doppelklick); mit `docId` ist es ein Bauteil der Bibliothek.
 */
export async function loadProjectBytes(path: string, bytes: Uint8Array, opts: { docId?: string; origin?: string | null; quiet?: boolean } = {}): Promise<boolean> {
  const r = await readProjectBytes(bytes);
  const label = opts.docId ? path : baseName(path);
  if (!r.ok) { if (!opts.quiet) notify(`„${label}“ lässt sich nicht öffnen.`, 'error', { details: r.errors }); return false; }
  const assets: Record<string, ImportedMesh> = r.meshes;
  let history = r.project.history ?? H.pushState(H.emptyHistory(), { kind: 'open', title: `Geöffnet: ${label}`, snap: { model: r.project.model, values: r.project.values, locked: r.project.locked } });
  // Ältere Importe mit Prozent-Skalierung auf Zielmaße in mm umstellen
  const original = history;
  const sizes = Object.fromEntries(Object.entries(assets).map(([k, m]) => [k, m.info.size])) as Record<string, [number, number, number]>;
  if (Object.keys(sizes).length) {
    history = { ...history, entries: history.entries.map((e) => {
      if (!e.snap) return e;
      const u = upgradeImportScale(e.snap.model, e.snap.values, sizes);
      return u ? { ...e, snap: { ...e.snap, model: u.doc, values: u.values, locked: e.snap.locked.filter((id) => id !== 'skalierung') } } : e;
    }) };
  }
  const fallback = { model: r.project.model, values: r.project.values, locked: r.project.locked };
  let errs = await show(H.current(history) ?? fallback, { fit: true, assets });
  // Scheitert nur die Umstellung auf mm, das Projekt im alten Prozent-Format öffnen statt gar nicht
  if (errs && history !== original && !(await show(H.current(original) ?? fallback, { fit: true, assets }))) { history = original; errs = null; }
  if (errs) { notify(`„${label}“ enthält eine Geometrie, die sich nicht berechnen lässt.`, 'error', { details: errs }); return false; }
  const title = r.project.title || r.project.model.name;
  startFresh(title);
  // Nur ein echter, absoluter Pfad wird zur verknüpften Datei (ein gezogener Dateiname ohne Ordner nicht)
  const origin = opts.origin !== undefined ? opts.origin : isDesktop && /^([a-zA-Z]:[\\/]|\\\\|\/)/.test(path) ? path : null;
  const docId = opts.docId ?? newDocId();
  set({ docId, history, assets, title, projectPath: origin, fileSnapshot: origin ? history : null, saveState: opts.docId ? 'gesichert' : 'ungesichert' });
  rememberOpenDoc(docId);
  if (!opts.docId) upsertLibraryEntry({ id: docId, title, time: Date.now(), bytes: bytes.length, origin });
  return true;
}

export async function open() {
  const f = await openProjectDialog();
  if (f && await loadProjectBytes(f.path, f.bytes)) notify(`„${baseName(f.path)}“ in die Bibliothek übernommen.`, 'ok');
}
/** Datei per Pfad (Doppelklick, „Öffnen mit“, zweite Instanz) */
export async function openPath(path: string) {
  const r = await desktop?.readFile(path);
  if (!r) return;
  if ('error' in r) { notify(r.error, 'error'); return; }
  // Schon in der Bibliothek? Dann das vorhandene Bauteil öffnen statt eine Kopie anzulegen
  const known = get().library?.find((e) => e.origin === path);
  if (known && await openFromLibrary(known.id)) return;
  await loadProjectBytes(r.path, r.bytes);
}

export const setTitle = (title: string) => set({ title, saveState: get().shown ? 'ungesichert' : get().saveState });
