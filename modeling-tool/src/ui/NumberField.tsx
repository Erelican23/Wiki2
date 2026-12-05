import { useEffect, useState } from 'react';
import { formatGermanNumber, parseGermanNumber } from '../core/expr';
import type { Param } from '../core/model';

interface Props {
  param: Param;
  value: number;
  error?: string;
  onChange: (v: number | null) => void; // null = Eingabe nicht lesbar
}

export function NumberField({ param, value, error, onChange }: Props) {
  const [text, setText] = useState(formatGermanNumber(value, 3));
  const [unreadable, setUnreadable] = useState(false);
  useEffect(() => {
    // externe Änderungen (neues Modell, Projekt geladen) übernehmen, ohne Tippen zu stören
    if (parseGermanNumber(text) !== value) { setText(formatGermanNumber(value, 3)); setUnreadable(false); }
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  const step = param.step ?? (param.unit === 'mm' ? 0.5 : 1);
  const commit = (t: string) => {
    setText(t);
    const n = parseGermanNumber(t);
    setUnreadable(Number.isNaN(n));
    onChange(Number.isNaN(n) ? null : n);
  };
  const bump = (dir: 1 | -1) => {
    const n = parseGermanNumber(text);
    const base = Number.isNaN(n) ? value : n;
    const next = Math.round((base + dir * step) / step) * step;
    commit(formatGermanNumber(Number(next.toFixed(6)), 3));
  };
  const range = [typeof param.min === 'number' ? `min. ${formatGermanNumber(param.min)}` : null, typeof param.max === 'number' ? `max. ${formatGermanNumber(param.max)}` : null].filter(Boolean).join(', ');

  return (
    <div className={`field ${unreadable || error ? 'invalid' : ''}`} title={param.hint || undefined}>
      <label htmlFor={`p-${param.id}`}>
        {param.label}
        {param.source === 'vorschlag' && <span className="badge" title="Von Claude ergänzter Vorschlagswert">Vorschlag</span>}
      </label>
      <div className="input-row">
        <button type="button" className="step" onClick={() => bump(-1)} aria-label={`${param.label} verringern`}>−</button>
        <input
          id={`p-${param.id}`}
          data-param={param.id}
          inputMode="decimal"
          value={text}
          onChange={(e) => commit(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'ArrowUp') { e.preventDefault(); bump(1); } if (e.key === 'ArrowDown') { e.preventDefault(); bump(-1); } }}
        />
        <span className="unit">{param.unit}</span>
        <button type="button" className="step" onClick={() => bump(1)} aria-label={`${param.label} erhöhen`}>+</button>
      </div>
      {(unreadable || error) && <div className="field-error">{unreadable ? 'Bitte eine Zahl eingeben, z. B. 0,5' : error}</div>}
      {!unreadable && !error && range && <div className="field-hint">{range}{param.hint ? ` · ${param.hint}` : ''}</div>}
    </div>
  );
}
