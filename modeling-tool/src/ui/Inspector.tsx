import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { formatGermanNumber } from '../core/expr';
import type { PrintCheck } from '../core/checks';
import type { DerivedValue } from '../core/geometry';
import type { ModelDoc, Param } from '../core/model';
import { Icon } from './icons';
import { NumberField } from './NumberField';

interface Props {
  model: ModelDoc;
  values: Record<string, number>;
  scope: Record<string, number>;
  derived: DerivedValue[];
  checks: PrintCheck[] | null;
  errors: string[];
  stale: boolean;
  fieldKey: number;
  locked: Set<string>;
  highlight: Set<string>;
  onChange: (id: string, v: number | null) => void;
  onReset: (id: string) => void;
  onAccept: (id: string) => void;
  onToggleLock: (id: string) => void;
  /** Ersetzt die Überschrift (z. B. durch Reiter) */
  header?: ReactNode;
  /** Gruppe, die eingeblendet und hervorgehoben werden soll (neues Element) */
  focusGroup?: string | null;
  /** Gruppen, die sich als Element entfernen lassen */
  removable?: Set<string>;
  onRemoveGroup?: (g: string) => void;
}

export function Inspector(p: Props) {
  const [q, setQ] = useState('');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const groups = useMemo(() => {
    const g = new Map<string, Param[]>();
    const query = q.trim().toLowerCase();
    p.model.parameters.filter((x) => !query || `${x.label} ${x.id} ${x.group ?? ''}`.toLowerCase().includes(query))
      .forEach((x) => { const k = x.group || 'Maße'; (g.get(k) ?? g.set(k, []).get(k)!).push(x); });
    return [...g];
  }, [p.model, q]);
  const errorFor = (x: Param) => p.errors.find((e) => e.startsWith(`${x.label}:`))?.slice(x.label.length + 1).trim();
  const suggestions = p.model.parameters.filter((x) => x.source === 'vorschlag').length;
  const insp = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!p.focusGroup) return;
    setCollapsed((c) => { const n = new Set(c); n.delete(p.focusGroup!); return n; });
    window.setTimeout(() => insp.current?.querySelector(`[data-group="${CSS.escape(p.focusGroup!)}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50);
  }, [p.focusGroup]);

  return (
    <aside className="panel right" data-testid="params">
      <div className="ph">{p.header ?? <h2>Parameter</h2>}<div className="grow" /><span className="count">{p.model.parameters.length}</span></div>
      <div className="search"><Icon name="search" /><input placeholder="Parameter suchen …" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="legend">
        {suggestions > 0 && <span><span className="badge static">Vorschlag</span> von Claude ergänzt</span>}
        <span><span className="mod on" /> geändert</span>
        <span><Icon name="lock" size={11} /> gesperrt</span>
      </div>
      <div className="insp" ref={insp}>
        {groups.map(([g, ps]) => (
          <div className={`grp ${collapsed.has(g) ? '' : 'open'} ${p.focusGroup === g ? 'focus' : ''}`} key={g} data-group={g}>
            <div className="grp-row">
              <button className="grp-h" onClick={() => setCollapsed((c) => { const n = new Set(c); if (n.has(g)) n.delete(g); else n.add(g); return n; })}>
                <Icon name="chev" size={14} />{g}<span className="cnt">{ps.length}</span>
              </button>
              {p.removable?.has(g) && <button className="grp-x" title="Element entfernen" aria-label={`${g} entfernen`} onClick={() => p.onRemoveGroup?.(g)}><Icon name="x" size={12} /></button>}
            </div>
            {!collapsed.has(g) && ps.map((x) => (
              <div key={`${p.fieldKey}-${x.id}`} className={p.highlight.has(x.id) ? 'flash-wrap' : ''}>
                <NumberField param={x} value={p.values[x.id] ?? x.value} generated={x.value} scope={p.scope} error={errorFor(x)}
                  locked={p.locked.has(x.id)} onToggleLock={() => p.onToggleLock(x.id)}
                  onChange={(v) => p.onChange(x.id, v)} onReset={() => p.onReset(x.id)} onAccept={() => p.onAccept(x.id)} />
              </div>
            ))}
          </div>
        ))}
        {groups.length === 0 && <div className="empty-small">Kein Parameter passt zu „{q}“.</div>}
        {p.derived.length > 0 && (
          <>
            <div className="sec">Abgeleitete Maße{p.stale ? ' (letzter gültiger Stand)' : ''}</div>
            <div className="derived" data-testid="derived">
              {p.derived.map((d) => (
                <div className="d" key={d.id} data-derived={d.id}><span>{d.label}</span><b>{formatGermanNumber(d.value, 2)} {d.unit}</b></div>
              ))}
            </div>
          </>
        )}
        <div className="sec">Druckbarkeit</div>
        <div className="checks" data-testid="checks">
          {!p.checks && <div className="check pending"><span className="spin" />Wird geprüft …</div>}
          {p.checks?.map((c) => (
            <div key={c.id} className={`check ${c.level}`}><Icon name={c.level === 'ok' ? 'check' : 'warn'} />{c.text}</div>
          ))}
        </div>
      </div>
    </aside>
  );
}
