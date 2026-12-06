/**
 * Bibliothek auf der Startansicht: zuletzt bearbeitete Bauteile mit Vorschaubild (UX-011, UX-026),
 * Suche ab 20 Einträgen, Löschen in den Papierkorb.
 */
import { useEffect, useState } from 'react';
import { readThumb, type LibEntry } from './api';
import { Icon } from './icons';
import { baseName } from './platform';
import * as A from './state/actions';
import { set, useApp } from './state/store';
import { IconButton } from './ui';
import './styles/library.css';

const thumbCache = new Map<string, string | null>();
function Thumb({ e }: { e: LibEntry }) {
  const key = `${e.id}@${e.time}`;
  const [url, setUrl] = useState<string | null | undefined>(thumbCache.get(key));
  useEffect(() => {
    if (thumbCache.has(key)) { setUrl(thumbCache.get(key)); return; }
    let alive = true;
    void readThumb(e.id).then((u) => { thumbCache.set(key, u); if (alive) setUrl(u); });
    return () => { alive = false; };
  }, [key, e.id]);
  return <span className="thumb">{url ? <img src={url} alt="" /> : url === undefined ? <span className="spin" /> : <Icon name="cube" size={28} />}</span>;
}

const when = (t: number) => {
  const d = new Date(t), now = new Date();
  return d.toDateString() === now.toDateString() ? `heute, ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}` : d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
};

export function LibraryGrid() {
  const library = useApp((s) => s.library);
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  if (!library) return null;
  if (!library.length) return null;
  const hit = q.trim() ? library.filter((e) => e.title.toLowerCase().includes(q.trim().toLowerCase())) : library;
  const shown = all || q ? hit : hit.slice(0, 8);
  return (
    <section className="lib" aria-labelledby="lib-h" data-testid="library">
      <div className="lib-h">
        <h2 id="lib-h" className="start-h">Zuletzt bearbeitet</h2>
        <span className="small">{library.length} {library.length === 1 ? 'Bauteil' : 'Bauteile'}, automatisch gespeichert</span>
        <div className="grow" />
        {library.length >= 20 && <input className="txt lib-q" type="search" placeholder="Bauteile durchsuchen" aria-label="Bauteile durchsuchen" value={q} onChange={(e) => setQ(e.target.value)} />}
      </div>
      <ul className="tgrid lib-grid">
        {shown.map((e) => (
          <li key={e.id} className="lib-item">
            <button type="button" className="tcard" onClick={() => void A.openFromLibrary(e.id)} data-testid="lib-card" title={e.origin ? `Verknüpft mit ${e.origin}` : undefined}>
              <Thumb e={e} />
              <b>{e.title}</b>
              <span className="small">{when(e.time)}{e.origin ? ` · ${baseName(e.origin)}` : ''}</span>
            </button>
            <IconButton icon="trash" size={13} className="lib-del" label={`„${e.title}“ in den Papierkorb`} onClick={() => void A.deleteFromLibrary(e.id)} side="top" />
          </li>
        ))}
      </ul>
      <div className="lib-f">
        {!q && !all && hit.length > shown.length && <button type="button" className="linklike" onClick={() => setAll(true)}>Alle {hit.length} anzeigen</button>}
        {q && !hit.length && <span className="small">Kein Bauteil mit „{q}“.</span>}
        <button type="button" className="linklike" onClick={() => set({ dialog: 'trash' })} data-testid="open-trash">Papierkorb</button>
      </div>
    </section>
  );
}
