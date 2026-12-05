import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { runChecks, type PrintCheck } from '../core/checks';
import { diffParams } from '../core/diff';
import { formatGermanNumber } from '../core/expr';
import { evaluateModel, triangulate, type EvalSuccess } from '../core/geometry';
import { defaultValues, type Frage, type ModelDoc } from '../core/model';
import { makeProject, parseProject } from '../core/project';
import { trianglesToStl } from '../core/stl';
import { trianglesTo3mf } from '../core/threemf';
import { Gallery, type Template } from './Gallery';
import { ApiError, backendStatus, generateModel, getSettings, loadAutosave, putSettings, storeAutosave, type AppSettings } from './api';
import { Assistant, type ChatEntry } from './Assistant';
import { Icon } from './icons';
import { Inspector } from './Inspector';
import { baseName, desktop, fileName, isDesktop, openProjectDialog, saveAs, type RecentFile } from './platform';
import { SettingsDialog, type CliStatus } from './Settings';
import { Viewer, type Measurement, type ViewerHandle, type ViewName } from './Viewer';

interface Shown { model: ModelDoc; values: Record<string, number>; result: EvalSuccess; triangles: Float32Array }
interface Snap { model: ModelDoc; values: Record<string, number>; locked: string[] }

const fmt = (n: number) => formatGermanNumber(n, 2);
/** Verkleinert große Bilder (max. 1568 px Kantenlänge, wie von Claude empfohlen) und hält sie unter ~1,5 MB. */
function shrinkImage(dataUrl: string): Promise<string> {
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
let uid = 0;
const nid = () => `${Date.now().toString(36)}-${uid++}`;
const EXAMPLES_NEW = ['Zylindrischer Abstandshalter, 10 mm hoch, Ø 12 mm, Bohrung für M5', 'Winkel 40 × 40 mm, 20 mm breit, 3 mm stark, je zwei 4,5-mm-Bohrungen', 'Kabelhalter für 3 Kabel mit 6 mm Durchmesser zum Anschrauben'];
const EXAMPLES_CHANGE = ['Wände 2 mm höher', 'Laschen 4 mm breiter', 'Bohrungen auf 5 mm vergrößern'];

export function App() {
  const [model, setModel] = useState<ModelDoc | null>(null);
  const [values, setValues] = useState<Record<string, number>>({});
  const [unreadable, setUnreadable] = useState<Set<string>>(new Set());
  const [shown, setShown] = useState<Shown | null>(null);
  const [paramErrors, setParamErrors] = useState<string[]>([]);
  const [fitKey, setFitKey] = useState(0);
  const [fieldKey, setFieldKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [busyStep, setBusyStep] = useState(0);
  const [chat, setChat] = useState<ChatEntry[]>([]);
  const [question, setQuestion] = useState<{ originalPrompt: string; questions: Frage[] } | null>(null);
  const [mode, setMode] = useState<'aendern' | 'neu'>('aendern');
  const [cli, setCli] = useState<CliStatus | null | undefined>(undefined);
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<AppSettings>({});
  const [dark, setDark] = useState(false);
  const [showDims, setShowDims] = useState(true);
  const [showEdges, setShowEdges] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [view, setViewName] = useState<ViewName>('iso');
  const [checks, setChecks] = useState<PrintCheck[] | null>(null);
  const [locked, setLocked] = useState<Set<string>>(new Set());
  const [highlight, setHighlight] = useState<Set<string>>(new Set());
  const [title, setTitle] = useState('Neues Projekt');
  const [projectPath, setProjectPath] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'leer' | 'gesichert' | 'ungesichert'>('leer');
  const [recent, setRecent] = useState<RecentFile[]>([]);
  const [showRecent, setShowRecent] = useState(false);
  const [image, setImage] = useState<{ name: string; dataUrl: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [computeMs, setComputeMs] = useState<number | null>(null);
  const [showGallery, setShowGallery] = useState(false);
  const [measure, setMeasure] = useState(false);
  const [measurement, setMeasurement] = useState<Measurement | null>(null);
  const [showExport, setShowExport] = useState(false);
  const [compare, setCompare] = useState<{ triangles: Float32Array; label: string } | null>(null);
  const [clip, setClip] = useState<{ axis: 'x' | 'y' | 'z'; pos: number; flip: boolean } | null>(null);
  const undoStack = useRef<Snap[]>([]);
  const redoStack = useRef<Snap[]>([]);
  const [, forceHist] = useState(0);
  const snapshots = useRef(new Map<number, Snap>());
  const lastEdit = useRef<{ id: string; t: number } | null>(null);
  const viewer = useRef<ViewerHandle>(null);
  const abortRef = useRef<AbortController | null>(null);
  const restoredRef = useRef(false);

  const notify = (t: string) => { setToast(t); window.setTimeout(() => setToast((x) => (x === t ? null : x)), 3500); };
  const refreshCli = useCallback(() => backendStatus().then(setCli), []);
  const cliOk = !!cli?.version && cli.loggedIn !== false;

  useEffect(() => {
    refreshCli();
    getSettings().then((s) => { setSettings(s.settings); setDark(s.settings.theme === 'dunkel'); }).catch(() => {});
    desktop?.recent().then(setRecent);
  }, [refreshCli]);
  useEffect(() => { document.body.classList.toggle('dark', dark); }, [dark]);
  useEffect(() => {
    const h = (e: Event) => notify(String((e as CustomEvent).detail));
    window.addEventListener('druckteil-toast', h);
    return () => window.removeEventListener('druckteil-toast', h);
  }, []);
  // Vergleich endet, sobald sich das Modell ändert (z. B. neues Projekt)
  useEffect(() => { if (!shown) { setCompare(null); setClip(null); setMeasure(false); } }, [shown]);

  // ---------- Geometrie ----------
  const compute = (m: ModelDoc, v: Record<string, number>) => {
    const t0 = performance.now();
    const r = evaluateModel(m, v);
    if (!r.ok) return r;
    const triangles = triangulate(r.geom);
    setComputeMs(Math.round(performance.now() - t0));
    return { ...r, triangles };
  };

  /** Modell + Werte übernehmen. Gibt Fehlerliste zurück, wenn nicht berechenbar. */
  const adopt = (m: ModelDoc, v: Record<string, number>, opts: { fit?: boolean; lockedIds?: string[] } = {}): string[] | null => {
    const r = compute(m, v);
    if (!r.ok) return r.errors;
    setModel(m); setValues(v); setUnreadable(new Set()); setParamErrors([]);
    setShown({ model: m, values: v, result: r, triangles: r.triangles });
    setFieldKey((k) => k + 1);
    if (opts.lockedIds) setLocked(new Set(opts.lockedIds.filter((id) => m.parameters.some((p) => p.id === id))));
    if (opts.fit) setFitKey((k) => k + 1);
    return null;
  };

  const snap = (): Snap | null => (shown ? { model: shown.model, values: shown.values, locked: [...locked] } : null);
  const pushUndo = (s: Snap | null = snap()) => { if (!s) return; undoStack.current.push(s); if (undoStack.current.length > 100) undoStack.current.shift(); redoStack.current = []; forceHist((x) => x + 1); };
  const restore = (s: Snap) => { adopt(s.model, s.values, { lockedIds: s.locked }); setSaveState('ungesichert'); };
  const undo = () => { const s = undoStack.current.pop(); const cur = snap(); if (!s || !cur) return; redoStack.current.push(cur); restore(s); forceHist((x) => x + 1); };
  const redo = () => { const s = redoStack.current.pop(); const cur = snap(); if (!s || !cur) return; undoStack.current.push(cur); restore(s); forceHist((x) => x + 1); };

  // Maßänderung: nur lokal neu berechnen
  const recomputeTimer = useRef<number | undefined>(undefined);
  const onParam = (id: string, v: number | null) => {
    if (!model) return;
    const nu = new Set(unreadable);
    if (v === null) nu.add(id); else nu.delete(id);
    setUnreadable(nu);
    if (v === null) return;
    const now = Date.now();
    if (!lastEdit.current || lastEdit.current.id !== id || now - lastEdit.current.t > 1000) pushUndo();
    lastEdit.current = { id, t: now };
    const next = { ...values, [id]: v };
    setValues(next);
    window.clearTimeout(recomputeTimer.current);
    recomputeTimer.current = window.setTimeout(() => {
      const r = compute(model, next);
      if (r.ok) {
        setShown({ model, values: next, result: r, triangles: r.triangles }); setParamErrors([]); setSaveState('ungesichert');
        const changedDerived = new Set(r.derived.filter((d) => shown && Math.abs((shown.result.scope[d.id] ?? NaN) - d.value) > 1e-9).map((d) => d.id));
        if (changedDerived.size) { setHighlight(changedDerived); window.setTimeout(() => setHighlight(new Set()), 1200); }
      } else setParamErrors(r.errors);
    }, 50);
  };
  const resetParam = (id: string) => { const p = model?.parameters.find((x) => x.id === id); if (p) { onParam(id, p.value); setFieldKey((k) => k + 1); } };
  const acceptSuggestion = (id: string) => {
    if (!shown) return;
    pushUndo();
    const m = { ...shown.model, parameters: shown.model.parameters.map((p) => (p.id === id ? { ...p, source: 'angegeben' as const, value: values[id] ?? p.value } : p)) };
    adopt(m, values);
    setSaveState('ungesichert');
  };
  const toggleLock = (id: string) => { setLocked((l) => { const n = new Set(l); if (n.has(id)) n.delete(id); else n.add(id); return n; }); setSaveState('ungesichert'); };

  const stale = !!model && !!shown && (paramErrors.length > 0 || unreadable.size > 0);

  // Druckbarkeit verzögert prüfen (Wandstärke kostet etwas Rechenzeit)
  useEffect(() => {
    if (!shown) { setChecks(null); return; }
    setChecks(null);
    const t = window.setTimeout(() => setChecks(runChecks(shown.triangles, shown.result.bodies, shown.result.bbox.min[2], { minWall: Math.max(0.4, (settings.tolerances?.nozzle ?? 0.4) * 2), overhangAngle: 45 })), 250);
    return () => window.clearTimeout(t);
  }, [shown, settings.tolerances?.nozzle]);

  // ---------- Generierung ----------
  const send = async (text: string, opts: { allowSuggestions?: boolean } = {}) => {
    const isChange = !!shown && mode === 'aendern' && !question;
    const before = snap();
    const body = isChange
      ? { prompt: text, model: shown!.model, values: shown!.values, locked: [...locked], image: image?.dataUrl }
      : question
        ? { prompt: text || 'Bitte fehlende Maße als Vorschlagswerte ergänzen.', clarification: question, allowSuggestions: opts.allowSuggestions, image: image?.dataUrl }
        : { prompt: text, allowSuggestions: opts.allowSuggestions, image: image?.dataUrl };
    setChat((c) => [...c.map((e) => (e.role === 'assistant' && e.kind === 'question' ? { ...e, answered: true } : e)), { id: nid(), role: 'user', text: text || 'Vorschlagswerte verwenden', image: image?.dataUrl }]);
    setImage(null);
    setBusy(true); setBusyStep(0);
    const t1 = window.setTimeout(() => setBusyStep(1), 600);
    const ac = new AbortController(); abortRef.current = ac;
    const t0 = Date.now();
    try {
      const { response } = await generateModel(body, ac.signal);
      setBusyStep(2);
      if (response.status === 'rueckfrage') {
        setQuestion({ originalPrompt: question?.originalPrompt ?? text, questions: response.fragen });
        setChat((c) => [...c, { id: nid(), role: 'assistant', kind: 'question', questions: response.fragen, hints: response.hinweise ?? [] }]);
        return;
      }
      let m = response.modell;
      let v = defaultValues(m);
      // Gesperrte Parameter behalten ihren Wert, auch wenn Claude ihn ändern wollte
      const keptLocked: string[] = [];
      if (isChange) for (const id of locked) if (id in v && Math.abs(v[id] - shown!.values[id]) > 1e-9) { v = { ...v, [id]: shown!.values[id] }; keptLocked.push(id); }
      if (keptLocked.length) m = { ...m, parameters: m.parameters.map((p) => (keptLocked.includes(p.id) ? { ...p, value: shown!.values[p.id] } : p)) };
      const errs = adopt(m, v, { fit: !isChange, lockedIds: isChange ? [...locked] : [] });
      if (errs) {
        setChat((c) => [...c, { id: nid(), role: 'assistant', kind: 'error', title: 'Das neue Modell lässt sich nicht berechnen. Die Vorschau zeigt weiter den letzten gültigen Stand.', details: errs }]);
        return;
      }
      const sid = Date.now();
      if (before) snapshots.current.set(sid, before);
      if (before) pushUndo(before);
      const d = isChange ? diffParams(before!.model, before!.values, m) : null;
      const r = evaluateModel(m, v);
      const hints = [...(response.hinweise ?? []), ...(keptLocked.length ? [`Gesperrt und beibehalten: ${keptLocked.map((id) => m.parameters.find((p) => p.id === id)?.label).join(', ')}`] : [])];
      setChat((c) => [...c, {
        id: nid(), role: 'assistant', kind: 'model', title: m.name, durationMs: Date.now() - t0, isNew: !isChange,
        params: m.parameters.length, suggestions: m.parameters.filter((p) => p.source === 'vorschlag').length, bodies: r.ok ? r.bodies : 0,
        hints, diff: d?.entries, unchanged: d?.unchanged, snapshot: before ? sid : undefined,
      }]);
      if (!isChange) { setTitle(m.name); setProjectPath(null); }
      setQuestion(null); setMode('aendern'); setSaveState('ungesichert');
    } catch (e) {
      const err = e as ApiError;
      setChat((c) => [...c, { id: nid(), role: 'assistant', kind: 'error', title: `${err.message}${shown ? ' Die Vorschau zeigt weiter den letzten gültigen Stand.' : ''}`, details: err.details ?? [] }]);
      if (/angemeldet|nicht gefunden/.test(err.message)) refreshCli();
    } finally { window.clearTimeout(t1); setBusy(false); abortRef.current = null; }
  };

  // ---------- Dateien ----------
  const project = () => shown && makeProject(shown.model, shown.values, [], { title, locked: [...locked], chat: chat.map((c) => ('snapshot' in c ? { ...c, snapshot: undefined } : c)) });
  const save = async (as = false) => {
    const p = project(); if (!p) return;
    const target = await saveAs(`${fileName(title)}.json`, JSON.stringify(p, null, 2), 'json', as ? undefined : projectPath ?? undefined);
    if (target) { if (isDesktop) setProjectPath(target); setSaveState('gesichert'); notify(`Gespeichert: ${baseName(target)}`); desktop?.recent().then(setRecent); }
  };
  const loadProjectText = (path: string, text: string, quiet = false) => {
    const p = parseProject(text);
    if (!p.ok) { setChat((c) => [...c, { id: nid(), role: 'assistant', kind: 'error', title: `„${baseName(path)}“ konnte nicht geöffnet werden.`, details: p.errors }]); return false; }
    const before = snap();
    const errs = adopt(p.project.model, p.project.values, { fit: true, lockedIds: p.project.locked ?? [] });
    if (errs) { setChat((c) => [...c, { id: nid(), role: 'assistant', kind: 'error', title: `„${baseName(path)}“ enthält eine nicht berechenbare Geometrie.`, details: errs }]); return false; }
    if (before) pushUndo(before);
    setTitle(p.project.title || p.project.model.name);
    setChat(Array.isArray(p.project.chat) ? (p.project.chat as ChatEntry[]) : []);
    setQuestion(null); setMode('aendern');
    setProjectPath(isDesktop && !quiet ? path : null);
    setSaveState(quiet ? 'ungesichert' : 'gesichert');
    return true;
  };
  const open = async () => { const f = await openProjectDialog(); if (f) loadProjectText(f.path, f.text); desktop?.recent().then(setRecent); };
  const openRecent = async (path: string) => {
    setShowRecent(false);
    const r = await desktop!.readFile(path);
    if ('error' in r) notify(r.error); else loadProjectText(r.path, r.text);
  };
  const exportStl = async () => {
    if (!shown) return;
    setShowExport(false);
    const target = await saveAs(`${fileName(title)}.stl`, trianglesToStl(shown.triangles, shown.model.name), 'stl');
    if (target) notify(`STL exportiert: ${baseName(target)}`);
  };
  const make3mf = () => { const b = trianglesTo3mf(shown!.triangles, shown!.model.name); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
  const export3mf = async () => {
    if (!shown) return;
    setShowExport(false);
    const target = await saveAs(`${fileName(title)}.3mf`, make3mf(), '3mf');
    if (target) notify(`3MF exportiert: ${baseName(target)}`);
  };
  const openInSlicer = async () => {
    if (!shown || !desktop) return;
    setShowExport(false);
    const file = await desktop.tempWrite(`${fileName(title)}.3mf`, make3mf());
    let slicer = settings.slicerPath || null;
    if (!slicer) slicer = await desktop.detectSlicer();
    const err = slicer ? await desktop.openWith(slicer, file) : await desktop.openPath(file);
    if (err) notify(`Slicer konnte nicht gestartet werden: ${err}`);
    else notify(slicer ? `An ${baseName(slicer).replace(/\.exe$/i, '')} übergeben` : 'Mit dem Standardprogramm für 3MF geöffnet');
  };
  const pickTemplate = (t: Template) => {
    setShowGallery(false);
    const before = snap();
    const errs = adopt(t.model, defaultValues(t.model), { fit: true, lockedIds: [] });
    if (errs) { notify('Vorlage konnte nicht berechnet werden.'); return; }
    if (before) pushUndo(before);
    setTitle(t.name); setProjectPath(null); setQuestion(null); setMode('aendern'); setSaveState('ungesichert');
    setChat([{ id: nid(), role: 'assistant', kind: 'info', text: `Vorlage „${t.name}“ geladen. Ändere die Maße rechts oder beschreibe eine konstruktive Änderung.` }]);
  };
  const startCompare = (sid: number) => {
    const s = snapshots.current.get(sid); if (!s) return;
    const r = evaluateModel(s.model, s.values);
    if (!r.ok) { notify('Der frühere Stand lässt sich nicht mehr berechnen.'); return; }
    setCompare({ triangles: triangulate(r.geom), label: s.model.name });
  };
  const newProject = () => {
    if (shown) pushUndo();
    setModel(null); setShown(null); setValues({}); setChat([]); setQuestion(null); setTitle('Neues Projekt'); setProjectPath(null); setLocked(new Set()); setSaveState('leer'); setMode('neu');
  };
  const takeImage = async (name: string, dataUrl: string) => {
    try { setImage({ name, dataUrl: await shrinkImage(dataUrl) }); }
    catch { notify('Das Bild konnte nicht gelesen werden.'); }
  };
  const pickImage = async () => {
    if (desktop) { const img = await desktop.readImage(); if (img) takeImage(img.name, img.dataUrl); return; }
    const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/png,image/jpeg,image/webp';
    input.onchange = () => { const f = input.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => takeImage(f.name, String(r.result)); r.readAsDataURL(f); };
    input.click();
  };

  // Bild per Einfügen (Strg+V) oder Ziehen in das Fenster
  useEffect(() => {
    const readFile = (f: File) => { const r = new FileReader(); r.onload = () => takeImage(f.name || 'Eingefügtes Bild', String(r.result)); r.readAsDataURL(f); };
    const onPaste = (e: ClipboardEvent) => { const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/')); if (f) { e.preventDefault(); readFile(f); } };
    const onDrop = (e: DragEvent) => {
      const f = [...(e.dataTransfer?.files ?? [])][0]; if (!f) return;
      e.preventDefault();
      if (f.type.startsWith('image/')) readFile(f);
      else if (/\.json$/i.test(f.name)) f.text().then((t) => loadProjectText(f.name, t, true));
    };
    const onOver = (e: DragEvent) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); };
    window.addEventListener('paste', onPaste); window.addEventListener('drop', onDrop); window.addEventListener('dragover', onOver);
    return () => { window.removeEventListener('paste', onPaste); window.removeEventListener('drop', onDrop); window.removeEventListener('dragover', onOver); };
  });

  // Automatisch speichern + beim Start wiederherstellen
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    loadAutosave().then((t) => {
      if (!t) return;
      try { const j = JSON.parse(t); if (loadProjectText('Automatische Sicherung', t, true)) { setProjectPath(j.path ?? null); setSaveState(j.saveState ?? 'ungesichert'); } } catch { /* ignorieren */ }
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!shown) return;
    const t = window.setTimeout(() => { const p = project(); if (p) storeAutosave(JSON.stringify({ ...p, path: projectPath, saveState })); }, 800);
    return () => window.clearTimeout(t);
  }, [shown, chat, title, locked, projectPath, saveState]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tastenkürzel
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const typing = tag === 'TEXTAREA' || (tag === 'INPUT' && (e.target as HTMLInputElement).type !== 'range');
      const k = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (k === 'z' && !e.shiftKey && tag !== 'TEXTAREA') { e.preventDefault(); undo(); }
        else if ((k === 'y' || (k === 'z' && e.shiftKey)) && tag !== 'TEXTAREA') { e.preventDefault(); redo(); }
        else if (k === 's') { e.preventDefault(); save(e.shiftKey); }
        else if (k === 'o') { e.preventDefault(); open(); }
        else if (k === 'e') { e.preventDefault(); exportStl(); }
        else if (k === 'n') { e.preventDefault(); newProject(); }
        return;
      }
      if (k === 'escape') { if (measure) setMeasure(false); else if (compare) setCompare(null); else if (clip) setClip(null); return; }
      if (typing) return;
      if (k === 'm') setMeasure((m) => !m);
      if (k === 'f') setView('iso');
      if (k === '1') setView('iso'); if (k === '2') setView('top'); if (k === '3') setView('front'); if (k === '4') setView('side');
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const setView = (v: ViewName) => { setViewName(v); viewer.current?.setView(v); };
  const toggleTheme = () => { const d = !dark; setDark(d); putSettings({ ...settings, theme: d ? 'dunkel' : 'hell' }).then(setSettings); };
  const size = shown?.result.bbox.size;
  const lichte = shown?.result.derived.find((d) => /licht/i.test(d.label));
  const examples = useMemo(() => (shown && mode === 'aendern' ? EXAMPLES_CHANGE : chat.length ? [] : EXAMPLES_NEW), [shown, mode, chat.length]);

  return (
    <div className="shell">
      {showGallery && <Gallery onPick={pickTemplate} onClose={() => setShowGallery(false)} />}
      {showSettings && <SettingsDialog onClose={() => setShowSettings(false)} onSaved={() => { refreshCli(); getSettings().then((s) => setSettings(s.settings)); }} />}
      <header className="top">
        <div className="logo"><Icon name="cube" /></div>
        <div className="title">
          <input className="title-input" value={title} onChange={(e) => { setTitle(e.target.value); setSaveState('ungesichert'); }} aria-label="Projektname" spellCheck={false} />
          <span>{projectPath ? baseName(projectPath) : 'Druckteil-Konstrukteur'}</span>
        </div>
        <div className="grow" />
        <span className="saved" data-testid="savestate">
          {saveState !== 'leer' && <><span className={`dot ${saveState === 'gesichert' ? '' : 'amber'}`} />{saveState === 'gesichert' ? 'Gespeichert' : 'Automatisch gesichert'}</>}
        </span>
        <div className="sep" />
        <button className="btn ghost icon" title="Rückgängig (Strg+Z)" onClick={undo} disabled={!undoStack.current.length}><Icon name="undo" /></button>
        <button className="btn ghost icon" title="Wiederholen (Strg+Y)" onClick={redo} disabled={!redoStack.current.length}><Icon name="redo" /></button>
        <div className="sep" />
        <button className="btn ghost" title="Neues Projekt (Strg+N)" onClick={newProject}><Icon name="plus" />Neu</button>
        <button className="btn ghost" title="Vorlagen" onClick={() => setShowGallery(true)} data-testid="templates"><Icon name="template" />Vorlagen</button>
        <div className="dropdown">
          <button className="btn ghost" title="Projekt öffnen (Strg+O)" onClick={open}><Icon name="folder" />Öffnen</button>
          {isDesktop && recent.length > 0 && <button className="btn ghost icon caret" title="Zuletzt geöffnet" onClick={() => setShowRecent((s) => !s)}><Icon name="chev" size={12} /></button>}
          {showRecent && (
            <div className="menu" onMouseLeave={() => setShowRecent(false)}>
              <div className="menu-h">Zuletzt geöffnet</div>
              {recent.map((r) => <button key={r.path} onClick={() => openRecent(r.path)} title={r.path}><Icon name="file" />{r.name}<span>{new Date(r.time).toLocaleDateString('de-DE')}</span></button>)}
            </div>
          )}
        </div>
        <button className="btn ghost" title="Speichern (Strg+S), Speichern unter (Strg+Umschalt+S)" onClick={() => save()} disabled={!shown}><Icon name="save" />Speichern</button>
        <div className="dropdown">
          <button className="btn primary" title="STL exportieren (Strg+E)" onClick={exportStl} disabled={!shown}><Icon name="down" />STL exportieren</button>
          <button className="btn primary icon caret" title="Weitere Exportformate" onClick={() => setShowExport((s) => !s)} disabled={!shown} data-testid="export-more"><Icon name="chev" size={12} /></button>
          {showExport && (
            <div className="menu export" onMouseLeave={() => setShowExport(false)} data-testid="export-menu">
              <button onClick={exportStl}><Icon name="down" />STL (mm)<span>Strg+E</span></button>
              <button onClick={export3mf}><Icon name="down" />3MF (mm)<span>mit Einheit</span></button>
              {isDesktop && <button onClick={openInSlicer}><Icon name="printer" />Im Slicer öffnen<span>3MF</span></button>}
            </div>
          )}
        </div>
        <div className="sep" />
        <button className="btn ghost icon" title={dark ? 'Helles Design' : 'Dunkles Design'} onClick={toggleTheme}><Icon name={dark ? 'sun' : 'moon'} /></button>
        <button className="btn ghost icon" title="Einstellungen" onClick={() => setShowSettings(true)} data-testid="settings"><Icon name="gear" /></button>
      </header>

      <div className="work">
        <Assistant chat={chat} busy={busy} busyStep={busyStep} hasModel={!!shown} mode={mode} pendingQuestion={!!question} cliOk={cli === undefined || cliOk}
          image={image} examples={examples} onMode={setMode} onSend={send} onCancel={() => abortRef.current?.abort()}
          onUndoTo={(id) => { const s = snapshots.current.get(id); if (s) { pushUndo(); restore(s); notify('Änderung zurückgenommen'); } }}
          onCompare={startCompare}
          onPickImage={pickImage} onClearImage={() => setImage(null)} onDismissQuestion={() => { setQuestion(null); setChat((c) => c.map((e) => (e.role === 'assistant' && e.kind === 'question' ? { ...e, answered: true } : e))); }}
          onOpenSettings={() => setShowSettings(true)} />

        <main className="view">
          <Viewer ref={viewer} triangles={shown?.triangles ?? null} bbox={shown?.result.bbox ?? null} fitKey={fitKey} stale={stale} dark={dark} showDims={showDims && !clip} showEdges={showEdges} showGrid={showGrid} ghost={compare?.triangles ?? null} clip={clip} measure={measure} onMeasure={setMeasurement} />
          <div className="float card views">
            {([['iso', 'cube', 'Iso'], ['top', 'top', 'Oben'], ['front', 'front', 'Vorne'], ['side', 'side', 'Seite']] as const).map(([v, ic, l]) => (
              <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)} title={`${l} (${['iso', 'top', 'front', 'side'].indexOf(v) + 1})`}><Icon name={ic} />{l}</button>
            ))}
            <button onClick={() => setView(view)} title="Einpassen / Ansicht zurücksetzen (F)" aria-label="Ansicht zurücksetzen"><Icon name="fit" /></button>
          </div>
          {size && (
            <div className="float card dimcard" data-testid="dims">
              <span className="lbl">Außenmaße</span>
              <span className="val">{fmt(size[0])} × {fmt(size[1])} × {fmt(size[2])} <small>mm</small></span>
              {lichte && <span className="sub">{lichte.label} {fmt(lichte.value)} mm</span>}
            </div>
          )}
          {shown && (
            <div className="float card tools">
              <button className={showDims ? 'on' : ''} onClick={() => setShowDims((s) => !s)}><Icon name="ruler" />Maße</button>
              <button className={showEdges ? 'on' : ''} onClick={() => setShowEdges((s) => !s)}><Icon name="edges" />Kanten</button>
              <button className={showGrid ? 'on' : ''} onClick={() => setShowGrid((s) => !s)}><Icon name="grid" />Druckplatte</button>
              <button className={measure ? 'on' : ''} onClick={() => setMeasure((m) => !m)} data-testid="measure-toggle" title="Zwei Punkte anklicken (Ecken rasten ein)"><Icon name="measure" />Messen</button>
              <button className={clip ? 'on' : ''} onClick={() => setClip((c) => (c ? null : { axis: 'x', pos: 0.5, flip: false }))} data-testid="clip-toggle"><Icon name="cut" />Schnitt</button>
            </div>
          )}
          {shown && clip && (
            <div className="float card clipbar" data-testid="clipbar">
              <b>Schnitt</b>
              <div className="seg">
                {(['x', 'y', 'z'] as const).map((a) => <button key={a} className={clip.axis === a ? 'on' : ''} onClick={() => setClip({ ...clip, axis: a })}>{a.toUpperCase()}</button>)}
              </div>
              <input type="range" min={0} max={1} step={0.005} value={clip.pos} onChange={(e) => setClip({ ...clip, pos: Number(e.target.value) })} aria-label="Schnittposition" />
              <span className="num-label">{(() => { const i = { x: 0, y: 1, z: 2 }[clip.axis]; const b = shown.result.bbox; return `${clip.axis.toUpperCase()} = ${fmt(b.min[i] + (b.max[i] - b.min[i]) * clip.pos)} mm`; })()}</span>
              <button className="btn ghost icon" title="Seite wechseln" onClick={() => setClip({ ...clip, flip: !clip.flip })}><Icon name="compare" /></button>
              <button className="btn ghost icon" title="Schnitt beenden" onClick={() => setClip(null)}><Icon name="x" /></button>
            </div>
          )}
          {shown && measure && (
            <div className="float card measurebar" data-testid="measurebar">
              {!measurement ? <span>Ersten Punkt anklicken</span>
                : !measurement.b ? <span>Zweiten Punkt anklicken</span>
                : <><b>{fmt(measurement.dist)} mm</b><span>ΔX {fmt(measurement.d[0])}</span><span>ΔY {fmt(measurement.d[1])}</span><span>ΔZ {fmt(measurement.d[2])}</span></>}
              <button className="btn ghost icon" title="Messen beenden (Esc)" onClick={() => setMeasure(false)}><Icon name="x" /></button>
            </div>
          )}
          {shown && compare && (
            <div className="float card comparebar" data-testid="comparebar">
              <span><span className="sw" style={{ background: '#6f9ff7' }} /> Jetzt</span>
              <span><span className="sw" style={{ background: '#f08a3c' }} /> Vorher</span>
              <button onClick={() => setCompare(null)}>Vergleich beenden</button>
            </div>
          )}
          {stale && (
            <div className="float stale" data-testid="stale">
              <Icon name="warn" />
              <div><b>Vorschau zeigt den letzten gültigen Stand.</b>{unreadable.size > 0 && <div>Eine Eingabe ist keine gültige Zahl.</div>}{paramErrors.slice(0, 3).map((e, i) => <div key={i}>{e}</div>)}</div>
              <button onClick={() => { if (shown) { setValues(shown.values); setUnreadable(new Set()); setParamErrors([]); setFieldKey((k) => k + 1); } }}>Letzten gültigen Stand</button>
            </div>
          )}
          {!shown && !busy && (
            <div className="empty">
              <Icon name="cube" size={40} />
              <p>Beschreibe links ein Bauteil – oder öffne ein gespeichertes Projekt.</p>
              <button className="btn" onClick={() => setShowGallery(true)}><Icon name="template" />Mit einer Vorlage beginnen</button>
              <p className="small">Linke Maustaste drehen · Rechte Maustaste verschieben · Mausrad zoomen</p>
            </div>
          )}
          {toast && <div className="toast">{toast}</div>}
        </main>

        {model && shown ? (
          <Inspector model={model} values={values} scope={shown.result.scope} derived={shown.result.derived} checks={checks} errors={paramErrors} stale={stale}
            fieldKey={fieldKey} locked={locked} highlight={highlight} onChange={onParam} onReset={resetParam} onAccept={acceptSuggestion} onToggleLock={toggleLock} />
        ) : (
          <aside className="panel right"><div className="ph"><h2>Parameter</h2></div><div className="empty-small">Nach der Generierung erscheinen hier die Maße des Bauteils.</div></aside>
        )}
      </div>

      <footer className="status">
        <button className={`cli ${cli === undefined ? '' : cliOk ? 'ok' : 'bad'}`} onClick={() => setShowSettings(true)} data-testid="cli-status">
          <span className={`dot ${cliOk ? '' : cli === undefined ? 'grey' : 'red'}`} />
          {cli === undefined ? 'Prüfe Claude-CLI …' : !cli ? 'Lokaler Dienst nicht erreichbar' : !cli.version ? 'Claude-CLI nicht gefunden' : cli.loggedIn === false ? `Claude Code ${cli.version.split(' ')[0]} · nicht angemeldet` : `Claude Code ${cli.version.split(' ')[0]}${cli.loggedIn ? ' · angemeldet' : ''}`}
        </button>
        {computeMs !== null && <span>Lokale Berechnung · {computeMs} ms</span>}
        <div className="r">
          {shown && <span>{(shown.triangles.length / 9).toLocaleString('de-DE')} Dreiecke</span>}
          <span>Einheit: mm</span>
        </div>
      </footer>
    </div>
  );
}
