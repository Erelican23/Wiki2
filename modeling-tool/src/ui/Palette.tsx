import type { ReactNode } from 'react';
import { HOLE_STANDARDS, type HoleStandard } from '../core/model';
import { PALETTE } from '../core/place';
import { DRAG_MIME } from './Viewer';

/** Kleine Schnittbilder der Elemente (Draufsicht/Schnitt), bewusst schlicht */
const G: Record<string, ReactNode> = {
  hole: <><rect x="4" y="8" width="24" height="16" rx="2" /><rect className="cut" x="13" y="8" width="6" height="16" /></>,
  countersink: <><rect x="4" y="8" width="24" height="16" rx="2" /><path className="cut" d="M9 8h14l-4 5v11h-6V13z" /></>,
  counterbore: <><rect x="4" y="8" width="24" height="16" rx="2" /><path className="cut" d="M10 8h12v6h-3v10h-6V14h-3z" /></>,
  nut: <><rect x="4" y="8" width="24" height="16" rx="2" /><path className="cut" d="M9.5 8h13v5h-3.5v11h-6V13H9.5z" /></>,
  insert: <><rect x="4" y="8" width="24" height="16" rx="2" /><rect className="cut" x="12" y="8" width="8" height="10" /><path d="M12 10.5h8M12 13h8M12 15.5h8" className="thread" /></>,
  tap: <><rect x="4" y="8" width="24" height="16" rx="2" /><rect className="cut" x="14" y="8" width="4" height="12" /></>,
  circle: <><rect x="4" y="4" width="24" height="24" rx="3" /><circle className="cut" cx="16" cy="16" r="6" /></>,
  slot: <><rect x="4" y="4" width="24" height="24" rx="3" /><rect className="cut" x="8" y="12.5" width="16" height="7" rx="3.5" /></>,
  pocket: <><rect x="4" y="4" width="24" height="24" rx="3" /><rect className="cut" x="9" y="10" width="14" height="12" rx="2" /></>,
  boss: <><rect x="4" y="18" width="24" height="8" rx="2" /><rect className="add" x="11" y="7" width="10" height="11.5" rx="1" /></>,
};

export function Palette(p: { header: ReactNode; standard: HoleStandard; onStandard: (s: HoleStandard) => void; armed: string | null; onArm: (id: string | null) => void; disabled: boolean }) {
  return (
    <aside className="panel right" data-testid="palette">
      <div className="ph">{p.header}</div>
      <div className="pal">
        <p className="hint">Ziehe ein Element auf eine ebene Fläche des Bauteils – oder klicke es an und dann auf die Fläche. Position und Maße erscheinen danach als Parameter.</p>
        <div className="pal-l">Schraubengröße</div>
        <div className="seg std" role="radiogroup" aria-label="Schraubengröße">
          {HOLE_STANDARDS.map((s) => <button key={s} className={p.standard === s ? 'on' : ''} onClick={() => p.onStandard(s)} role="radio" aria-checked={p.standard === s}>{s}</button>)}
        </div>
        <div className="pal-l">Bohrungen</div>
        <div className="pal-grid">{PALETTE.slice(0, 6).map((it) => <Item key={it.id} it={it} {...p} />)}</div>
        <div className="pal-l">Formen</div>
        <div className="pal-grid">{PALETTE.slice(6).map((it) => <Item key={it.id} it={it} {...p} />)}</div>
        {p.disabled && <div className="empty-small">Erst ein Bauteil erzeugen, eine Vorlage wählen oder etwas importieren.</div>}
      </div>
    </aside>
  );
}

function Item({ it, armed, onArm, disabled }: { it: (typeof PALETTE)[number]; armed: string | null; onArm: (id: string | null) => void; disabled: boolean }) {
  return (
    <button className={`pal-item ${armed === it.id ? 'on' : ''}`} draggable={!disabled} disabled={disabled} data-element={it.id} title={it.hint}
      onDragStart={(e) => { e.dataTransfer.setData(DRAG_MIME, it.id); e.dataTransfer.effectAllowed = 'copy'; onArm(null); }}
      onClick={() => onArm(armed === it.id ? null : it.id)}>
      <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">{G[it.icon]}</svg>
      <b>{it.label}</b>
      <span>{it.hint}</span>
    </button>
  );
}
