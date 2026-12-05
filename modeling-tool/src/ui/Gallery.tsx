import { useEffect, useState } from 'react';
import { evaluateModel, triangulate } from '../core/geometry';
import { defaultValues, type ModelDoc } from '../core/model';
import templates from '../templates/templates.json';
import { Icon } from './icons';
import { renderThumb } from './thumbs';

export interface Template { id: string; name: string; description: string; model: ModelDoc }
const ALL = templates as unknown as Template[];
const cache = new Map<string, string>();

export function Gallery({ onPick, onClose }: { onPick: (t: Template) => void; onClose: () => void }) {
  const [thumbs, setThumbs] = useState<Record<string, string>>(() => Object.fromEntries(cache));
  useEffect(() => {
    let i = 0;
    const next = () => {
      const t = ALL[i++]; if (!t) return;
      if (!cache.has(t.id)) {
        const r = evaluateModel(t.model, defaultValues(t.model));
        if (r.ok) { cache.set(t.id, renderThumb(triangulate(r.geom))); setThumbs(Object.fromEntries(cache)); }
      }
      window.setTimeout(next, 0);
    };
    next();
  }, []);
  return (
    <div className="modal-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal wide" role="dialog" aria-label="Vorlagen" data-testid="gallery">
        <div className="modal-head"><h2>Vorlagen</h2><button className="btn ghost icon" onClick={onClose} aria-label="Schließen"><Icon name="x" /></button></div>
        <p className="hint">Sofort bearbeitbare Startpunkte – ohne Wartezeit. Danach kannst du Maße ändern oder Claude um konstruktive Änderungen bitten.</p>
        <div className="tgrid">
          {ALL.map((t) => (
            <button key={t.id} className="tcard" onClick={() => onPick(t)} data-template={t.id}>
              <div className="thumb">{thumbs[t.id] ? <img src={thumbs[t.id]} alt="" /> : <span className="spin" />}</div>
              <b>{t.name}</b>
              <span>{t.description}</span>
              <small>{t.model.parameters.length} Parameter</small>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
