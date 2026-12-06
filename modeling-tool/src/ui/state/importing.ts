/** Bilder anhängen und Netze importieren (STL, OBJ, 3MF, STEP). */
import * as H from '../../core/history';
import { MAX_TRIANGLES, SIMPLIFY_AT, SIMPLIFY_TO, SLOW_TRIANGLES, detectFormat, finishMesh, importModel, occtToTriangles, parseObj, parseStl, type ImportedMesh } from '../../core/importers';
import { defaultValues } from '../../core/model';
import { simplifyMesh } from '../../core/simplify';
import { mergeObjects, parse3mf, type ThreeMfObject } from '../../core/threemfImport';
import { readStep } from '../geomClient';
import { desktop } from '../platform';
import { get, set } from './store';
import { fmt1, notify, show } from './core';
import { startFresh } from './document';

// ---------- Bilder ----------
export function shrinkImage(dataUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1568 / Math.max(img.width, img.height));
      if (k === 1 && dataUrl.length < 1_500_000) { resolve(dataUrl); return; }
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}
export async function takeImage(name: string, dataUrl: string) {
  try { set({ image: { name, dataUrl: await shrinkImage(dataUrl) } }); } catch { notify('Das Bild ließ sich nicht lesen.', 'error'); }
}
export async function pickImage() {
  if (desktop) { const img = await desktop.readImage(); if (img) void takeImage(img.name, img.dataUrl); return; }
  const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/png,image/jpeg,image/webp';
  input.onchange = () => { const f = input.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => void takeImage(f.name, String(r.result)); r.readAsDataURL(f); };
  input.click();
}
export const clearImage = () => set({ image: null });


// ---------- Import ----------
export async function importFile(f: File) {
  const format = detectFormat(f.name);
  if (!format) { notify('Unterstützt werden STL, OBJ, 3MF und STEP (.stp, .step).', 'error'); return; }
  if (f.size > 150 * 1024 * 1024) { notify('Die Datei ist größer als 150 MB.', 'error'); return; }
  set({ importing: f.name });
  try {
    const buf = await f.arrayBuffer();
    const name = f.name.replace(/\.[^.]+$/, '');
    if (format === '3mf') {
      const r = await parse3mf(buf);
      const warnings = r.warnings ?? [];
      if (r.objects.length > 1) { set({ pick3mf: { file: f.name, objects: r.objects, skipped: r.skipped, warnings } }); return; }
      await finishImport(r.objects[0].triangles, f.name, r.objects[0].name || name, format, r.skipped, warnings);
      return;
    }
    const tris = format === 'stl' ? parseStl(buf) : format === 'obj' ? parseObj(new TextDecoder().decode(buf)) : occtToTriangles(await readStep(buf) as Parameters<typeof occtToTriangles>[0]);
    await finishImport(tris, f.name, name, format, []);
  } catch (e) {
    notify(`„${f.name}“ ließ sich nicht importieren.`, 'error', { details: [(e as Error).message] });
  } finally { set({ importing: null }); }
}
export async function choose3mf(objs: ThreeMfObject[], label: string) {
  const p = get().pick3mf; if (!p) return;
  set({ pick3mf: null, importing: p.file });
  try { await finishImport(objs.length === 1 ? objs[0].triangles : mergeObjects(objs), p.file, label, '3mf', p.skipped, p.warnings); }
  catch (e) { notify(`„${p.file}“ ließ sich nicht importieren.`, 'error', { details: [(e as Error).message] }); }
  finally { set({ importing: null }); }
}
export async function finishImport(tris: Float32Array, file: string, name: string, format: ImportedMesh['format'], skipped: string[], warnings: string[] = [], decided = false) {
  const count = tris.length / 9;
  // Sehr feines Netz: erst fragen (UX-007). Ansehen, Skalieren und Drehen gehen auch unverändert (Schnellpfad, UX-006).
  if (!decided && count > SIMPLIFY_AT && count <= MAX_TRIANGLES) {
    await new Promise((r) => setTimeout(r, 0));
    const simple = simplifyMesh(tris, SIMPLIFY_TO);
    set({ bigImport: { file, name, format, tris, count, simple: { triangles: simple.triangles, count: simple.count, deviation: simple.deviation }, skipped, warnings } });
    return;
  }
  const mesh = finishMesh(tris, name, format);
  const doc = importModel(mesh);
  const snap: H.Snap = { model: doc, values: defaultValues(doc), locked: [] };
  const assets = { import1: mesh };
  const errs = await show(snap, { fit: true, assets });
  if (errs) throw new Error(errs[0]);
  startFresh(name);
  const i = mesh.info;
  const hints = [
    i.closed ? 'Netz geschlossen: Bohrungen und Anbauten funktionieren.' : `Netz nicht geschlossen (${i.openEdges} offene Kanten). Anzeige und Export gehen, Bohrungen können fehlschlagen.`,
    ...warnings,
    ...(i.triangles > SIMPLIFY_AT ? ['Sehr feines Netz: Skalieren und Drehen gehen sofort, Bohrungen und Anbauten können sehr lange dauern. Für solche Arbeiten erneut importieren und „Vereinfachen“ wählen.'] : i.triangles > SLOW_TRIANGLES ? ['Feines Netz: Bohrungen und Anbauten können einige Sekunden dauern.'] : []),
    ...(skipped.length ? [`Nicht übernommen: ${skipped.slice(0, 6).join(', ')}${skipped.length > 6 ? ' …' : ''}`] : []),
    'Die Form ist fest. Skalieren und Drehen geht rechts, Bohrungen über „Einfügen“ oder per Text.',
  ];
  set((s) => ({ assets, history: H.pushState(s.history, { kind: 'import', title: `Importiert: ${file}`, detail: `${i.size.map(fmt1).join(' × ')} mm · ${i.triangles.toLocaleString('de-DE')} Dreiecke`, hints, snap }), saveState: 'ungesichert' }));
  // Überraschende Fälle (z. B. Vasenmodus, offenes Netz) zusätzlich sichtbar melden, nicht nur im Verlauf
  const loud = [...warnings, ...(i.closed ? [] : [hints[0]])];
  if (loud.length) notify(`Import: ${loud[0]}`, 'info', { details: loud.slice(1) });
}
/** Antwort auf die Frage beim großen Netz */
export async function resolveBigImport(choice: 'simple' | 'full' | null) {
  const b = get().bigImport; if (!b) return;
  set({ bigImport: null });
  if (!choice) return;
  set({ importing: b.file });
  try {
    const extra = choice === 'simple' ? [`Vereinfacht von ${b.count.toLocaleString('de-DE')} auf ${b.simple.count.toLocaleString('de-DE')} Dreiecke (Abweichung höchstens ${fmt1(Math.max(0.1, b.simple.deviation))} mm).`] : [];
    await finishImport(choice === 'simple' ? b.simple.triangles : b.tris, b.file, b.name, b.format, b.skipped, [...extra, ...b.warnings], true);
  } catch (e) { notify(`„${b.file}“ ließ sich nicht importieren.`, 'error', { details: [(e as Error).message] }); }
  finally { set({ importing: null }); }
}
export function pickImport() {
  const input = document.createElement('input'); input.type = 'file'; input.accept = '.stl,.obj,.3mf,.stp,.step';
  input.onchange = () => { const f = input.files?.[0]; if (f) void importFile(f); };
  input.click();
}
