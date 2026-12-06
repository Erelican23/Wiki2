/**
 * Rechte Spalte „Bauteil“: Maße, Elemente, abgeleitete Maße, Druckbarkeit. Keine Reiter.
 * Maße sind kompakte Zeilen; der Regler erscheint nur am aktiven Feld.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { evalValue, formatGermanNumber, isExpression, parseGermanNumber, parseInputNumber } from '../core/expr';
import * as H from '../core/history';
import type { Param } from '../core/model';
import { meshSizeParams } from '../core/importers';
import { elementGroups } from '../core/place';
import { Icon } from './icons';
import * as A from './state/actions';
import { set, useApp } from './state/store';
import { IconButton, Tip } from './ui';
import { CheckItem } from './Stage';
import './styles/inspector.css';

const fmt = (n: number, d = 2) => formatGermanNumber(n, d);
const numOr = (v: Param['min'], scope: Record<string, number>, fallback: number) => {
  if (v === undefined) return fallback;
  try { return evalValue(v, scope); } catch { return fallback; }
};

export function Inspector() {
  // Nur im Entwicklungsmodus: künstlicher Renderfehler für den Test der Fehlerseite
  if (import.meta.env.DEV && (window as unknown as { __msCrash?: boolean }).__msCrash) throw new Error('Test-Absturz');
  const history = useApp((s) => s.history);
  const draft = useApp((s) => s.draft);
  const shown = useApp((s) => s.shown);
  const paramErrors = useApp((s) => s.paramErrors);
  const unreadable = useApp((s) => s.unreadable);
  const checks = useApp((s) => s.checks);
  const highlight = useApp((s) => s.highlight);
  const focusGroup = useApp((s) => s.focusGroup);
  const ratioLock = useApp((s) => s.ratioLock);
  const snap = H.current(history);
  const [q, setQ] = useState('');
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const root = useRef<HTMLDivElement>(null);

  const model = snap?.model ?? null;
  const values = draft ?? snap?.values ?? {};
  const groups = useMemo(() => {
    const g = new Map<string, Param[]>();
    const query = q.trim().toLowerCase();
    (model?.parameters ?? []).filter((x) => !query || `${x.label} ${x.id} ${x.group ?? ''}`.toLowerCase().includes(query))
      .forEach((x) => { const k = x.group || 'Maße'; (g.get(k) ?? g.set(k, []).get(k)!).push(x); });
    return [...g];
  }, [model, q]);
  const elements = useMemo(() => (model ? [...elementGroups(model)] : []), [model]);
  const sizeIds = useMemo(() => (model ? meshSizeParams(model) : null), [model]);

  useEffect(() => {
    if (!focusGroup) return;
    setClosed((c) => { const n = new Set(c); n.delete(focusGroup); return n; });
    window.setTimeout(() => root.current?.querySelector(`[data-group="${CSS.escape(focusGroup)}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50);
    const t = window.setTimeout(() => set({ focusGroup: null }), 2500);
    return () => window.clearTimeout(t);
  }, [focusGroup]);

  if (!model || !snap || !shown) {
    return (
      <aside className="insp" aria-label="Bauteil" data-testid="params">
        <div className="ph"><h2>Bauteil</h2></div>
        <p className="empty-small">Sobald ein Bauteil da ist, stehen hier seine Maße.</p>
      </aside>
    );
  }
  const stale = paramErrors.length > 0 || unreadable.length > 0;
  const suggestions = model.parameters.filter((x) => x.source === 'vorschlag');
  const errorFor = (x: Param) => paramErrors.find((e) => e.startsWith(`${x.label}:`))?.slice(x.label.length + 1).trim();
  const scope = shown.result.scope;
  const warn = checks?.filter((c) => c.level !== 'ok').length ?? 0;
  const toggle = (g: string) => setClosed((c) => { const n = new Set(c); if (n.has(g)) n.delete(g); else n.add(g); return n; });

  return (
    <aside className="insp" aria-label="Bauteil" data-testid="params" ref={root}>
      <div className="ph"><h2>Bauteil</h2><span className="meta">{model.parameters.length} Maße</span><div className="grow" /><IconButton icon="panelR" label="Bauteil-Spalte ausblenden" onClick={() => set({ inspectorOpen: false })} side="left" /></div>
      <div className="insp-body">
        {suggestions.length > 0 && (
          <p className="sugg-bar" data-testid="suggestions">
            <b>{suggestions.length}</b> {suggestions.length === 1 ? 'Wert hat' : 'Werte haben'} Claude ergänzt (<span className="sugg-mark">so markiert</span>). Ändern oder mit Enter bestätigen.
          </p>
        )}

        {elements.length > 0 && (
          <section className="sec" aria-labelledby="sec-el">
            <h3 id="sec-el" className="sec-h">Elemente <span className="cnt">{elements.length}</span></h3>
            <ul className="el-list" data-testid="elements">
              {elements.map((g) => (
                <li key={g} className={focusGroup === g ? 'focus' : ''}>
                  <button type="button" className="el-name" onClick={() => set({ focusGroup: g })}>{g}</button>
                  <IconButton icon="trash" label={`„${g}“ entfernen`} size={14} onClick={() => void A.removeGroup(g)} side="left" />
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="sec" aria-labelledby="sec-m">
          <h3 id="sec-m" className="sec-h">Maße</h3>
          {model.parameters.length > 12 && (
            <label className="search"><Icon name="search" size={14} /><input placeholder="Maß suchen" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Maß suchen" /></label>
          )}
          {groups.map(([g, ps]) => (
            <div key={g} className={`grp ${focusGroup === g ? 'focus' : ''}`} data-group={g}>
              {(groups.length > 1 || g !== 'Maße') && (
                <div className="grp-row">
                  <button type="button" className="grp-h" aria-expanded={!closed.has(g)} onClick={() => toggle(g)}>
                    <Icon name="chev" size={12} className={closed.has(g) ? '' : 'rot90'} />{g}<span className="cnt">{ps.length}</span>
                  </button>
                  {sizeIds && ps.some((x) => sizeIds.includes(x.id)) && (
                    <button type="button" className={`ratio ${ratioLock ? 'on' : ''}`} aria-pressed={ratioLock} onClick={A.toggleRatioLock} data-testid="ratio-lock"
                      title={ratioLock ? 'Proportional: ein Maß ändern, die anderen gehen mit' : 'Achsen einzeln: jedes Maß für sich'}>
                      <Icon name={ratioLock ? 'link' : 'unlink'} size={14} />{ratioLock ? 'proportional' : 'einzeln'}
                    </button>
                  )}
                </div>
              )}
              {!closed.has(g) && ps.map((x) => (
                <ParamRow key={x.id} param={x} value={values[x.id] ?? x.value} scope={scope} error={errorFor(x)} locked={snap.locked.includes(x.id)} flash={highlight.includes(x.id)} />
              ))}
            </div>
          ))}
          {groups.length === 0 && <p className="empty-small">Kein Maß passt zu „{q}“.</p>}
        </section>

        {shown.result.derived.length > 0 && (
          <section className="sec" aria-labelledby="sec-d">
            <h3 id="sec-d" className="sec-h">Abgeleitet{stale && <span className="meta"> letzter gültiger Stand</span>}</h3>
            <dl className="derived" data-testid="derived">
              {shown.result.derived.map((d) => (
                <div key={d.id} className={`d ${highlight.includes(d.id) ? 'flash' : ''}`} data-derived={d.id}><dt>{d.label}</dt><dd>{fmt(d.value)} {d.unit}</dd></div>
              ))}
            </dl>
          </section>
        )}

        <section className="sec" aria-labelledby="sec-c" id="sec-checks">
          <h3 id="sec-c" className="sec-h">Druckbarkeit{checks && <span className={`meta ${warn ? 'warn' : 'ok'}`}>{warn ? `${warn} ${warn === 1 ? 'Hinweis' : 'Hinweise'}` : 'alles in Ordnung'}</span>}</h3>
          <ul className="checks" data-testid="checks">
            {!checks && <li className="check pending"><span className="spin" />Wird geprüft</li>}
            {checks?.map((c) => <CheckItem key={c.id} c={c} />)}
          </ul>
        </section>
      </div>
    </aside>
  );
}

/** Einheit für Screenreader ausgeschrieben */
const unitWord = (u: string) => ({ mm: 'Millimeter', '°': 'Grad', '%': 'Prozent', cm: 'Zentimeter' } as Record<string, string>)[u] ?? u;

function ParamRow({ param, value, scope, error, locked, flash }: { param: Param; value: number; scope: Record<string, number>; error?: string; locked: boolean; flash: boolean }) {
  const [text, setText] = useState(fmt(value, 3));
  const [bad, setBad] = useState(false);
  const [active, setActive] = useState(false);
  useEffect(() => {
    if (parseGermanNumber(text) !== value) { setText(fmt(value, 3)); setBad(false); }
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  const step = param.step ?? (param.unit === 'mm' ? 0.5 : 1);
  const min = numOr(param.min, scope, 0);
  const max = numOr(param.max, scope, Math.max(param.value * 3, param.value + 20, 10));
  const commit = (t: string) => {
    window.clearTimeout(typing.current); A.pendingTyping.delete(param.id);
    setText(t);
    const n = parseInputNumber(t);
    setBad(Number.isNaN(n));
    A.editParam(param.id, Number.isNaN(n) ? null : n);
  };
  // Tippen: erst nach 300 ms Pause rechnen und Fehler zeigen (UX-039); Pfeiltasten und Regler wirken sofort
  const typing = useRef<number | undefined>(undefined);
  const type = (t: string) => {
    setText(t); setBad(false);
    window.clearTimeout(typing.current);
    typing.current = window.setTimeout(() => commit(t), 300);
    A.pendingTyping.set(param.id, () => commit(t));
  };
  // Enter oder Fokusverlust: sofort übernehmen; ein Rechenausdruck wird als Zahl eingesetzt (UX-060)
  const flush = () => {
    window.clearTimeout(typing.current);
    const n = parseInputNumber(text);
    if (isExpression(text)) commit(fmt(Number(n.toFixed(6)), 3));
    else if (parseGermanNumber(text) !== value || bad) commit(text);
  };
  useEffect(() => () => { window.clearTimeout(typing.current); A.pendingTyping.delete(param.id); }, [param.id]);
  const bump = (dir: 1 | -1, factor = 1) => {
    const n = parseGermanNumber(text);
    const base = Number.isNaN(n) ? value : n;
    const q = step * Math.min(1, factor); // Strg: Zehntelschritte, sonst auf das Raster runden
    commit(fmt(Number((Math.round((base + dir * step * factor) / q) * q).toFixed(6)), 3));
  };
  const toEdge = (n: number) => commit(fmt(n, 3));
  const changed = Math.abs(value - param.value) > 1e-9;
  const invalid = bad || !!error;
  const sugg = param.source === 'vorschlag';
  const id = `p-${param.id}`;
  const msgId = `${id}-msg`;

  return (
    <div className={`p ${changed ? 'changed' : ''} ${invalid ? 'err' : ''} ${active ? 'active' : ''} ${flash ? 'flash' : ''}`} data-field={param.id}
      onFocus={() => setActive(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setActive(false); }}>
      <div className="row">
        <label htmlFor={id} className={sugg ? 'sugg' : ''}>
          {sugg ? <Tip label="Von Claude vorgeschlagen. Ändern oder mit Enter bestätigen." side="left"><span className="name">{param.label}</span></Tip> : <span className="name" title={param.label.length > 40 ? param.label : undefined}>{param.label}</span>}
          {changed && !locked && <Tip label="Von Hand geändert: Claude behält diesen Wert bei Änderungen bei, außer du nennst das Maß oder änderst das ganze Bauteil." side="left"><span className="mod" role="img" aria-label="von Hand geändert, geschützt" data-testid="manual"><Icon name="pin" size={11} /></span></Tip>}
          {changed && locked && <span className="mod dot" aria-label="geändert" />}
        </label>
        {changed && <IconButton icon="reset" size={13} className="reset" label={`Zurück auf ${fmt(param.value, 3)} ${param.unit}`} onClick={() => A.resetParam(param.id)} side="left" />}
        <IconButton icon={locked ? 'lock' : 'unlock'} size={13} className={`lock ${locked ? 'on' : ''}`} pressed={locked}
          label={locked ? `${param.label} gesperrt: Claude ändert diesen Wert nicht` : `${param.label} sperren, damit Claude ihn nicht ändert`} onClick={() => A.toggleLock(param.id)} side="left" />
        {/* Klick auf Rahmen oder Einheit setzt den Fokus ins Feld (UX-018) */}
        <div className="num" onMouseDown={(e) => { const inp = e.currentTarget.querySelector('input'); if (inp && e.target !== inp) { e.preventDefault(); inp.focus(); inp.select(); } }}>
          <input id={id} data-param={param.id} inputMode="decimal" value={text} aria-invalid={invalid} aria-describedby={invalid ? msgId : undefined}
            role="spinbutton" aria-valuenow={Number.isFinite(value) ? value : undefined} aria-valuemin={min} aria-valuemax={max}
            aria-valuetext={`${fmt(value, 3)} ${unitWord(param.unit)}`}
            onChange={(e) => type(e.target.value)} onBlur={flush}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { flush(); if (param.source === 'vorschlag') void A.acceptSuggestions([param.id]); }
              // Spinbutton-Tasten (UX-064): Umschalt oder Bild auf/ab × 10, Strg × 0,1, Pos1/Ende = Grenzen
              const f = e.shiftKey ? 10 : e.ctrlKey || e.metaKey ? 0.1 : 1;
              if (e.key === 'ArrowUp') { e.preventDefault(); bump(1, f); }
              if (e.key === 'ArrowDown') { e.preventDefault(); bump(-1, f); }
              if (e.key === 'PageUp') { e.preventDefault(); bump(1, 10); }
              if (e.key === 'PageDown') { e.preventDefault(); bump(-1, 10); }
              if (e.key === 'Home') { e.preventDefault(); toEdge(min); }
              if (e.key === 'End') { e.preventDefault(); toEdge(max); }
              if (e.key === 'Escape' && bad) { e.preventDefault(); setText(fmt(value, 3)); setBad(false); A.revertDraft(); }
            }} />
          <span className="unit">{param.unit}</span>
        </div>
      </div>
      {active && (
        <div className="rng">
          <span className="lim">{fmt(min)}</span>
          <input type="range" min={min} max={max} step={step} value={Number.isFinite(value) ? Math.min(Math.max(value, min), max) : min}
            aria-label={`${param.label}, Regler`} onChange={(e) => commit(fmt(Number(e.target.value), 3))} />
          <span className="lim">{fmt(max)}</span>
        </div>
      )}
      {active && param.hint && !invalid && <div className="phint">{param.hint}</div>}
      {invalid && <div className="msg" id={msgId} role="alert">{bad ? 'Bitte eine Zahl eingeben, zum Beispiel 0,5' : error}</div>}
    </div>
  );
}
