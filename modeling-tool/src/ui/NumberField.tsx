import { useEffect, useState } from 'react';
import { evalValue, formatGermanNumber, parseGermanNumber } from '../core/expr';
import type { Param } from '../core/model';
import { Icon } from './icons';

interface Props {
  param: Param;
  value: number;
  generated: number;
  scope: Record<string, number>;
  error?: string;
  locked?: boolean;
  onChange: (v: number | null) => void;
  onReset: () => void;
  onAccept: () => void;
  onToggleLock?: () => void;
}

const numOr = (v: Param['min'], scope: Record<string, number>, fallback: number) => {
  if (v === undefined) return fallback;
  try { return evalValue(v, scope); } catch { return fallback; }
};

export function NumberField({ param, value, generated, scope, error, locked, onChange, onReset, onAccept, onToggleLock }: Props) {
  const [text, setText] = useState(formatGermanNumber(value, 3));
  const [unreadable, setUnreadable] = useState(false);
  useEffect(() => {
    if (parseGermanNumber(text) !== value) { setText(formatGermanNumber(value, 3)); setUnreadable(false); }
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  const step = param.step ?? (param.unit === 'mm' ? 0.5 : 1);
  const min = numOr(param.min, scope, 0);
  const max = numOr(param.max, scope, Math.max(generated * 3, generated + 20, 10));
  const commit = (t: string) => {
    setText(t);
    const n = parseGermanNumber(t);
    setUnreadable(Number.isNaN(n));
    onChange(Number.isNaN(n) ? null : n);
  };
  const bump = (dir: 1 | -1, factor = 1) => {
    const n = parseGermanNumber(text);
    const base = Number.isNaN(n) ? value : n;
    const next = Math.round((base + dir * step * factor) / step) * step;
    commit(formatGermanNumber(Number(next.toFixed(6)), 3));
  };
  const changed = Math.abs(value - generated) > 1e-9;
  const invalid = unreadable || !!error;

  return (
    <div className={`p ${changed ? 'changed' : ''} ${invalid ? 'err' : ''}`} title={param.hint || undefined} data-field={param.id}>
      <div className="row">
        <label htmlFor={`p-${param.id}`}>
          <span className="mod" title="Geändert gegenüber dem generierten Wert" />
          <span className="name">{param.label}</span>
          {param.source === 'vorschlag' && (
            <button type="button" className="badge" title="Von Claude vorgeschlagen. Klicken, um den Wert als eigenen zu übernehmen." onClick={(e) => { e.preventDefault(); onAccept(); }}>Vorschlag</button>
          )}
        </label>
        {onToggleLock && (
          <button type="button" className={`lockbtn ${locked ? 'on' : ''}`} title={locked ? 'Gesperrt: Claude darf diesen Wert nicht ändern' : 'Sperren: Claude darf diesen Wert bei Änderungen nicht anfassen'} onClick={onToggleLock}>
            <Icon name={locked ? 'lock' : 'unlock'} size={13} />
          </button>
        )}
        <button type="button" className="reset" title={`Auf generierten Wert ${formatGermanNumber(generated, 3)} zurücksetzen`} onClick={onReset}><Icon name="reset" size={13} /></button>
        <div className="num">
          <input
            id={`p-${param.id}`}
            data-param={param.id}
            inputMode="decimal"
            value={text}
            onChange={(e) => commit(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp') { e.preventDefault(); bump(1, e.shiftKey ? 10 : 1); }
              if (e.key === 'ArrowDown') { e.preventDefault(); bump(-1, e.shiftKey ? 10 : 1); }
            }}
          />
          <span>{param.unit}</span>
        </div>
      </div>
      <div className="rng">
        <span className="lim">{formatGermanNumber(min, 2)}</span>
        <input type="range" min={min} max={max} step={step} value={Number.isFinite(value) ? Math.min(Math.max(value, min), max) : min}
          aria-label={`${param.label} Regler`}
          onChange={(e) => commit(formatGermanNumber(Number(e.target.value), 3))} />
        <span className="lim">{formatGermanNumber(max, 2)}</span>
      </div>
      {invalid && <div className="msg">{unreadable ? 'Bitte eine Zahl eingeben, z. B. 0,5' : error}</div>}
    </div>
  );
}
