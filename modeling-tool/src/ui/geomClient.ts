/**
 * Einheitliche Geometrie-Berechnung für die Oberfläche.
 * Normale Modelle: synchron (schnell). Modelle mit importierten Netzen: Web Worker mit Zeitlimit,
 * bei Überschreitung wird der Worker beendet und eine verständliche Meldung geliefert.
 */
import { evaluateModel, triangulate, type EvalSuccess } from '../core/geometry';
import type { GeoNode, ModelDoc } from '../core/model';
import occtJsUrl from 'occt-import-js/dist/occt-import-js.js?url';
import occtWasmUrl from 'occt-import-js/dist/occt-import-js.wasm?url';

export type Computed = Omit<EvalSuccess, 'geom'> & { triangles: Float32Array };
export type ComputeResult = Computed | { ok: false; errors: string[] };

export const MESH_TIMEOUT_MS = 30_000;
const hasMesh = (n: GeoNode): boolean => n.type === 'mesh' || ('children' in n && n.children.some(hasMesh));
export const usesMesh = (doc: ModelDoc) => hasMesh(doc.geometry);

let worker: Worker | null = null;
const sent = new Map<string, Float32Array>();
let seq = 0;
const pending = new Map<number, (r: ComputeResult) => void>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./evalWorker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e: MessageEvent<ComputeResult & { id: number }>) => { const { id, ...r } = e.data; pending.get(id)?.(r as ComputeResult); pending.delete(id); };
  sent.clear();
  return worker;
}
function killWorker(reason: string) {
  worker?.terminate(); worker = null; sent.clear();
  for (const [id, res] of pending) { res({ ok: false, errors: [reason] }); pending.delete(id); }
}

export function compute(doc: ModelDoc, values: Record<string, number>, meshes: Record<string, Float32Array> = {}): Promise<ComputeResult> {
  if (!usesMesh(doc)) {
    const r = evaluateModel(doc, values);
    if (!r.ok) return Promise.resolve(r);
    const { geom, ...rest } = r;
    return Promise.resolve({ ...rest, triangles: triangulate(geom) });
  }
  const w = getWorker();
  for (const [ref, tris] of Object.entries(meshes)) if (sent.get(ref) !== tris) { w.postMessage({ type: 'mesh', ref, triangles: tris }); sent.set(ref, tris); }
  const id = ++seq;
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      if (!pending.has(id)) return;
      killWorker(`Die Berechnung hat länger als ${MESH_TIMEOUT_MS / 1000} s gedauert und wurde abgebrochen. Das importierte Netz ist für diese Änderung zu fein oder nicht sauber geschlossen. Die Vorschau zeigt weiter den letzten gültigen Stand.`);
    }, MESH_TIMEOUT_MS);
    pending.set(id, (r) => { window.clearTimeout(timer); resolve(r); });
    w.postMessage({ type: 'eval', id, doc, values });
  });
}

/** STEP mit OpenCascade (WASM) in einem eigenen Worker einlesen. */
export function readStep(buf: ArrayBuffer): Promise<unknown> {
  const js = new URL(occtJsUrl, location.href).href, wasm = new URL(occtWasmUrl, location.href).href;
  const src = `importScripts(${JSON.stringify(js)});
onmessage = async (ev) => {
  try {
    const occt = await occtimportjs({ locateFile: () => ${JSON.stringify(wasm)} });
    const r = occt.ReadStepFile(new Uint8Array(ev.data), { linearUnit: 'millimeter', linearDeflectionType: 'bounding_box_ratio', linearDeflection: 0.002, angularDeflection: 0.4 });
    postMessage({ ok: true, result: r });
  } catch (e) { postMessage({ ok: false, error: String(e && e.message || e) }); }
};`;
  const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
  const w = new Worker(url);
  return new Promise((resolve, reject) => {
    const t = window.setTimeout(() => { w.terminate(); reject(new Error('Das Einlesen der STEP-Datei hat zu lange gedauert (über 2 Minuten).')); }, 120_000);
    w.onmessage = (e) => { window.clearTimeout(t); w.terminate(); URL.revokeObjectURL(url); if (e.data.ok) resolve(e.data.result); else reject(new Error(e.data.error)); };
    w.onerror = (e) => { window.clearTimeout(t); w.terminate(); reject(new Error(e.message || 'STEP-Import fehlgeschlagen')); };
    w.postMessage(buf, [buf]);
  });
}
