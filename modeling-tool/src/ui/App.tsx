import { useEffect, useMemo, useRef, useState } from 'react';
import { formatGermanNumber } from '../core/expr';
import { evaluateModel, triangulate, type EvalSuccess } from '../core/geometry';
import { defaultValues, type ModelDoc, type Param } from '../core/model';
import { makeProject, parseProject } from '../core/project';
import { trianglesToStl } from '../core/stl';
import { ApiError, backendStatus, generateModel } from './api';
import { NumberField } from './NumberField';
import { Viewer, type ViewerHandle } from './Viewer';
import { SettingsDialog, type CliStatus } from './Settings';

interface Shown { model: ModelDoc; values: Record<string, number>; result: EvalSuccess; triangles: Float32Array }
interface Problem { title: string; details: string[] }

const fmt = (n: number) => formatGermanNumber(n, 2);

function download(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const fileName = (s: string) => s.toLowerCase().replace(/[äöüß]/g, (c) => ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' })[c]!).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'druckteil';

export function App() {
  const [prompt, setPrompt] = useState('');
  const [model, setModel] = useState<ModelDoc | null>(null);
  const [values, setValues] = useState<Record<string, number>>({});
  const [unreadable, setUnreadable] = useState<Set<string>>(new Set());
  const [shown, setShown] = useState<Shown | null>(null);
  const [paramErrors, setParamErrors] = useState<string[]>([]);
  const [fitKey, setFitKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [genError, setGenError] = useState<Problem | null>(null);
  const [questions, setQuestions] = useState<{ originalPrompt: string; questions: string[] } | null>(null);
  const [hints, setHints] = useState<string[]>([]);
  const [changes, setChanges] = useState<string[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [mode, setMode] = useState<'aendern' | 'neu'>('aendern');
  const [cli, setCli] = useState<CliStatus | null | undefined>(undefined);
  const [showSettings, setShowSettings] = useState(false);
  const [generationCount, setGenerationCount] = useState(0);
  const viewer = useRef<ViewerHandle>(null);
  const abortRef = useRef<AbortController | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const refreshCli = () => backendStatus().then((s) => setCli(s));
  useEffect(() => { refreshCli(); }, []);

  /** Neues Modell übernehmen (aus Generierung oder Datei). Gibt false zurück, wenn es nicht berechenbar ist. */
  const adopt = (m: ModelDoc, v: Record<string, number>, fit: boolean): string[] | null => {
    const r = evaluateModel(m, v);
    if (!r.ok) return r.errors;
    setModel(m); setValues(v); setUnreadable(new Set()); setParamErrors([]);
    setShown({ model: m, values: v, result: r, triangles: triangulate(r.geom) });
    if (fit) setFitKey((k) => k + 1);
    return null;
  };

  // Parameteränderung: nur lokal neu berechnen, kein Claude-Aufruf
  const recomputeTimer = useRef<number | undefined>(undefined);
  const onParam = (id: string, v: number | null) => {
    if (!model) return;
    const nextUnreadable = new Set(unreadable);
    if (v === null) nextUnreadable.add(id); else nextUnreadable.delete(id);
    setUnreadable(nextUnreadable);
    if (v === null) return;
    const next = { ...values, [id]: v };
    setValues(next);
    window.clearTimeout(recomputeTimer.current);
    recomputeTimer.current = window.setTimeout(() => {
      const r = evaluateModel(model, next);
      if (r.ok) { setShown({ model, values: next, result: r, triangles: triangulate(r.geom) }); setParamErrors([]); }
      else setParamErrors(r.errors);
    }, 60);
  };

  const stale = !!model && !!shown && (paramErrors.length > 0 || unreadable.size > 0);
  const errorFor = (p: Param) => paramErrors.find((e) => e.startsWith(`${p.label}:`))?.slice(p.label.length + 1).trim();

  const submit = async (opts: { allowSuggestions?: boolean } = {}) => {
    const text = prompt.trim();
    if (!text && !opts.allowSuggestions) return;
    const isChange = !!shown && mode === 'aendern' && !questions;
    const body = isChange
      ? { prompt: text, model: shown!.model, values: shown!.values }
      : questions
        ? { prompt: text || 'Bitte fehlende Maße als Vorschlagswerte ergänzen.', clarification: questions, allowSuggestions: opts.allowSuggestions }
        : { prompt: text, allowSuggestions: opts.allowSuggestions };
    setBusy(true); setGenError(null);
    const ac = new AbortController(); abortRef.current = ac;
    try {
      const { response } = await generateModel(body, ac.signal);
      setGenerationCount((c) => c + 1);
      if (response.status === 'rueckfrage') {
        setQuestions({ originalPrompt: questions?.originalPrompt ?? text, questions: response.fragen });
        setHints(response.hinweise ?? []);
        setPrompt('');
        return;
      }
      const m = response.modell;
      const v = defaultValues(m);
      const errs = adopt(m, v, !isChange);
      if (errs) { setGenError({ title: 'Das neue Modell lässt sich nicht berechnen. Die Vorschau zeigt weiter den letzten gültigen Stand.', details: errs }); return; }
      if (isChange) setChanges(diffParams(shown!.model, shown!.values, m)); else setChanges([]);
      setHints(response.hinweise ?? []);
      setHistory((h) => [...(isChange ? h : []), questions ? `${questions.originalPrompt} / ${text}` : text]);
      setQuestions(null); setPrompt(''); setMode('aendern');
    } catch (e) {
      const err = e as ApiError;
      setGenError({ title: `${err.message}${shown ? ' Die Vorschau zeigt weiter den letzten gültigen Stand.' : ''}`, details: err.details ?? [] });
    } finally { setBusy(false); abortRef.current = null; }
  };

  const saveProject = () => {
    if (!shown) return;
    download(`${fileName(shown.model.name)}.json`, JSON.stringify(makeProject(shown.model, shown.values, history), null, 2), 'application/json');
  };
  const openProject = async (f: File) => {
    const p = parseProject(await f.text());
    if (!p.ok) { setGenError({ title: `„${f.name}“ konnte nicht geöffnet werden.`, details: p.errors }); return; }
    const errs = adopt(p.project.model, p.project.values, true);
    if (errs) { setGenError({ title: `„${f.name}“ enthält eine nicht berechenbare Geometrie.`, details: errs }); return; }
    setGenError(null); setQuestions(null); setHints([]); setChanges([]); setHistory(p.project.history ?? []); setMode('aendern');
  };
  const exportStl = () => {
    if (!shown) return;
    download(`${fileName(shown.model.name)}.stl`, trianglesToStl(shown.triangles, shown.model.name), 'model/stl');
  };

  const groups = useMemo(() => {
    const g = new Map<string, Param[]>();
    model?.parameters.forEach((p) => { const k = p.group || 'Maße'; (g.get(k) ?? g.set(k, []).get(k)!).push(p); });
    return [...g];
  }, [model]);

  const isChange = !!shown && mode === 'aendern' && !questions;
  const size = shown?.result.bbox.size;

  return (
    <div className="app">
      {showSettings && <SettingsDialog onClose={() => setShowSettings(false)} onSaved={refreshCli} />}
      <aside className="panel">
        <header>
          <h1>Druckteil-Konstrukteur</h1>
          <button className={`cli ${!cli?.version || cli.loggedIn === false ? 'bad' : ''}`} onClick={() => setShowSettings(true)} title="Einstellungen">
            {cli === undefined ? 'Prüfe …' : !cli ? 'Backend nicht erreichbar' : !cli.version ? 'Claude-CLI nicht gefunden ⚙' : cli.loggedIn === false ? `Claude Code ${cli.version.split(' ')[0]} · nicht angemeldet ⚙` : `Claude Code ${cli.version.split(' ')[0]} ⚙`}
          </button>
        </header>

        <section className="prompt-box">
          {shown && !questions && (
            <div className="mode">
              <label><input type="radio" checked={mode === 'aendern'} onChange={() => setMode('aendern')} /> Aktuelles Modell ändern</label>
              <label><input type="radio" checked={mode === 'neu'} onChange={() => setMode('neu')} /> Neues Modell</label>
            </div>
          )}
          {questions && (
            <div className="questions" data-testid="questions">
              <strong>Rückfrage von Claude</strong>
              <ul>{questions.questions.map((q, i) => <li key={i}>{q}</li>)}</ul>
              <small>Beantworte die Fragen im Textfeld oder lass Claude Vorschlagswerte verwenden.</small>
            </div>
          )}
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(); }}
            placeholder={questions ? 'Antwort auf die Rückfrage …' : isChange ? 'Konstruktive Änderung beschreiben, z. B. „Ersetze die Bohrungen durch Langlöcher“ …' : 'Bauteil beschreiben, z. B. „Abstandshalter, 10 mm hoch, Außendurchmesser 12 mm, Bohrung für M5“ …'}
            rows={6}
            disabled={busy}
          />
          <div className="actions">
            <button className="primary" onClick={() => submit()} disabled={busy || !prompt.trim()}>
              {busy ? 'Claude arbeitet …' : questions ? 'Antwort senden' : isChange ? 'Änderung anwenden' : 'Modell erstellen'}
            </button>
            {questions && <button onClick={() => submit({ allowSuggestions: true })} disabled={busy}>Mit Vorschlagswerten fortfahren</button>}
            {questions && <button onClick={() => setQuestions(null)} disabled={busy}>Verwerfen</button>}
            {busy && <button onClick={() => abortRef.current?.abort()}>Abbrechen</button>}
          </div>
          {busy && <div className="busy-note">Die lokale Claude-Code-CLI erzeugt die Modellbeschreibung. Das dauert meist 20–90 Sekunden.</div>}
          {genError && (
            <div className="alert error" data-testid="gen-error">
              <strong>{genError.title}</strong>
              {genError.details.length > 0 && <ul>{genError.details.slice(0, 8).map((d, i) => <li key={i}>{d}</li>)}</ul>}
            </div>
          )}
        </section>

        {model && shown && (
          <section className="params" data-testid="params">
            <div className="model-title">
              <h2>{model.name}</h2>
              {model.description && <p>{model.description}</p>}
            </div>
            {hints.length > 0 && <div className="alert info">{hints.map((h, i) => <div key={i}>{h}</div>)}</div>}
            {changes.length > 0 && <div className="alert info" data-testid="changes"><strong>Geändert:</strong><ul>{changes.map((c, i) => <li key={i}>{c}</li>)}</ul></div>}
            {groups.map(([g, ps]) => (
              <fieldset key={g}>
                <legend>{g}</legend>
                {ps.map((p) => <NumberField key={`${generationCount}-${p.id}`} param={p} value={values[p.id] ?? p.value} error={errorFor(p)} onChange={(v) => onParam(p.id, v)} />)}
              </fieldset>
            ))}
            {shown.result.derived.length > 0 && (
              <fieldset className="derived" data-testid="derived">
                <legend>Abgeleitete Maße</legend>
                {shown.result.derived.map((d) => (
                  <div className="derived-row" key={d.id} data-derived={d.id}><span>{d.label}</span><b>{fmt(d.value)} {d.unit}</b></div>
                ))}
                {stale && <div className="field-hint">Werte des zuletzt gültigen Stands</div>}
              </fieldset>
            )}
          </section>
        )}

        <footer>
          <button onClick={saveProject} disabled={!shown}>Projekt speichern</button>
          <button onClick={() => fileInput.current?.click()}>Projekt öffnen</button>
          <button onClick={exportStl} disabled={!shown}>STL exportieren</button>
          <input ref={fileInput} type="file" accept=".json,application/json" hidden data-testid="open-file"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) openProject(f); e.target.value = ''; }} />
        </footer>
      </aside>

      <main className="viewer">
        <Viewer ref={viewer} triangles={shown?.triangles ?? null} fitKey={fitKey} stale={stale} />
        <div className="toolbar">
          <button onClick={() => viewer.current?.setView('iso')}>Ansicht zurücksetzen</button>
          <button onClick={() => viewer.current?.setView('top')}>Draufsicht</button>
          <button onClick={() => viewer.current?.setView('front')}>Vorne</button>
          <button onClick={() => viewer.current?.setView('side')}>Seite</button>
        </div>
        {size && (
          <div className="dims" data-testid="dims">
            Außenmaße <b>{fmt(size[0])} × {fmt(size[1])} × {fmt(size[2])} mm</b>
            <span>(X × Y × Z)</span>
          </div>
        )}
        {shown && shown.result.warnings.length > 0 && !stale && <div className="overlay-alert warn">{shown.result.warnings.join(' ')}</div>}
        {stale && (
          <div className="overlay-alert stale" data-testid="stale">
            <strong>Vorschau zeigt den letzten gültigen Stand.</strong>
            {unreadable.size > 0 && <div>Eine Eingabe ist keine gültige Zahl.</div>}
            {paramErrors.map((e, i) => <div key={i}>{e}</div>)}
          </div>
        )}
        {!shown && (
          <div className="empty">
            <p>Beschreibe links ein Bauteil und klicke auf „Modell erstellen“ – oder öffne ein gespeichertes Projekt.</p>
            <p className="small">Linke Maustaste: drehen · Rechte Maustaste: verschieben · Mausrad: zoomen</p>
          </div>
        )}
      </main>
    </div>
  );
}

function diffParams(oldM: ModelDoc, oldV: Record<string, number>, newM: ModelDoc): string[] {
  const out: string[] = [];
  const old = new Map(oldM.parameters.map((p) => [p.id, p]));
  for (const p of newM.parameters) {
    const o = old.get(p.id);
    if (!o) out.push(`Neu: ${p.label} = ${fmt(p.value)} ${p.unit}`.trim());
    else if (Math.abs((oldV[p.id] ?? o.value) - p.value) > 1e-9) out.push(`${p.label}: ${fmt(oldV[p.id] ?? o.value)} → ${fmt(p.value)} ${p.unit}`.trim());
    old.delete(p.id);
  }
  for (const o of old.values()) out.push(`Entfernt: ${o.label}`);
  return out;
}
