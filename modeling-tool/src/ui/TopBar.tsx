import * as Menu from '@radix-ui/react-dropdown-menu';
import { useEffect, useState } from 'react';
import { canRedo, canUndo } from '../core/history';
import * as A from './state/actions';
import { set, useApp } from './state/store';
import { Icon } from './icons';
import { isDesktop } from './platform';
import { IconButton } from './ui';

const savedLabel = (s: 'leer' | 'gesichert' | 'ungesichert', path: string | null) =>
  s === 'gesichert' ? 'gespeichert' : s === 'ungesichert' ? (path ? 'geändert' : 'nicht gespeichert, automatisch gesichert') : '';

export function TopBar() {
  const title = useApp((s) => s.title);
  const saveState = useApp((s) => s.saveState);
  const path = useApp((s) => s.projectPath);
  const history = useApp((s) => s.history);
  const previous = useApp((s) => s.previous);
  const hasModel = useApp((s) => !!s.shown);
  const recent = useApp((s) => s.recent);
  const draft = useApp((s) => s.draft);
  const autosaveError = useApp((s) => s.autosaveError);
  const slicerPath = useApp((s) => s.settings.slicerPath);
  const [slicer, setSlicer] = useState<string | null>(null);
  useEffect(() => { void A.slicerName().then(setSlicer); }, [slicerPath]);
  const last = (() => { try { return localStorage.getItem('dk.lastExport'); } catch { return null; } })();
  // Primäraktion: Slicer, wenn vorhanden und nicht zuletzt bewusst STL/3MF gewählt
  const primary: 'slicer' | 'stl' | '3mf' = isDesktop && slicer && last !== 'stl' && last !== '3mf' ? 'slicer' : last === '3mf' ? '3mf' : 'stl';
  const primaryLabel = primary === 'slicer' ? `An ${A.prettySlicer(slicer!)}` : primary === '3mf' ? '3MF exportieren' : 'STL exportieren';
  const runPrimary = () => (primary === 'slicer' ? A.sendToSlicer() : primary === '3mf' ? A.export3mf() : A.exportStl());

  return (
    <header className="topbar">
      {hasModel && <h1 className="sr-only">MorphSmith: {title}</h1>}
      <Menu.Root>
        <Menu.Trigger asChild>
          <button className="projmenu" type="button" data-testid="project-menu"><img className="mark" src="/favicon-64.png" alt="" width={18} height={18} />Projekt<Icon name="chev" size={12} className="rot90" /></button>
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content className="menu" align="start" sideOffset={4}>
            <Menu.Item className="mi" onSelect={A.newProject}><Icon name="plus" />Neues Bauteil<kbd>Strg+N</kbd></Menu.Item>
            <Menu.Item className="mi" onSelect={() => set({ dialog: 'templates' })} data-testid="menu-templates"><Icon name="template" />Vorlage …</Menu.Item>
            <Menu.Separator className="msep" />
            <Menu.Item className="mi" onSelect={() => void A.open()}><Icon name="folder" />Öffnen …<kbd>Strg+O</kbd></Menu.Item>
            {isDesktop && recent.length > 0 && (
              <Menu.Sub>
                <Menu.SubTrigger className="mi"><Icon name="clock" />Zuletzt geöffnet<Icon name="chev" size={12} className="end" /></Menu.SubTrigger>
                <Menu.Portal>
                  <Menu.SubContent className="menu" sideOffset={4}>
                    {recent.map((r) => <Menu.Item key={r.path} className="mi" title={r.path} onSelect={() => void A.openRecent(r.path)}><Icon name="file" />{r.name}<span className="mmeta">{new Date(r.time).toLocaleDateString('de-DE')}</span></Menu.Item>)}
                  </Menu.SubContent>
                </Menu.Portal>
              </Menu.Sub>
            )}
            <Menu.Item className="mi" onSelect={A.pickImport} data-testid="menu-import"><Icon name="down" />STL, 3MF, STEP, OBJ importieren …</Menu.Item>
            <Menu.Item className="mi" onSelect={() => set({ dialog: 'closed' })} data-testid="menu-closed"><Icon name="clock" />Geschlossene Bauteile …</Menu.Item>
            <Menu.Separator className="msep" />
            <Menu.Item className="mi" disabled={!hasModel} onSelect={() => void A.save()}><Icon name="save" />Speichern<kbd>Strg+S</kbd></Menu.Item>
            <Menu.Item className="mi" disabled={!hasModel} onSelect={() => void A.save(true)}><Icon name="save" />Speichern unter …<kbd>Strg+Umschalt+S</kbd></Menu.Item>
            <Menu.Separator className="msep" />
            <Menu.Item className="mi" onSelect={() => set({ dialog: 'shortcuts' })}><Icon name="keyboard" />Tastenkürzel<kbd>?</kbd></Menu.Item>
            <Menu.Item className="mi" onSelect={() => set({ dialog: 'settings' })} data-testid="menu-settings"><Icon name="gear" />Einstellungen …</Menu.Item>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>

      <div className="ttl">
        <input className="ttl-in" value={title} onChange={(e) => A.setTitle(e.target.value)} aria-label="Name des Bauteils" spellCheck={false} size={Math.max(8, Math.min(40, title.length + 1))} />
        {autosaveError
          ? <button type="button" className="ttl-st warn linklike" data-testid="savestate" title={autosaveError} onClick={() => void A.save(true)}>Automatische Sicherung fehlgeschlagen – Speichern</button>
          : <span className="ttl-st" data-testid="savestate">{savedLabel(saveState, path)}</span>}
      </div>
      <div className="grow" />
      <IconButton icon="undo" label="Rückgängig" kbd="Strg+Z" onClick={A.undo} disabled={!canUndo(history) && !previous && !draft} data-testid="undo" />
      <IconButton icon="redo" label="Wiederholen" kbd="Strg+Y" onClick={A.redo} disabled={!canRedo(history)} data-testid="redo" />
      <div className="split" data-testid="export">
        <button type="button" className="btn primary" onClick={() => void runPrimary()} disabled={!hasModel} data-testid="export-primary"><Icon name={primary === 'slicer' ? 'printer' : 'down'} />{primaryLabel}</button>
        <Menu.Root>
          <Menu.Trigger asChild>
            <button type="button" className="btn primary caret" disabled={!hasModel} aria-label="Weitere Exportwege" data-testid="export-more"><Icon name="chev" size={12} className="rot90" /></button>
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Content className="menu" align="end" sideOffset={4} data-testid="export-menu">
              {isDesktop && <Menu.Item className="mi" onSelect={() => { try { localStorage.setItem('dk.lastExport', 'slicer'); } catch { /* */ } void A.sendToSlicer(); }}><Icon name="printer" />{slicer ? `An ${A.prettySlicer(slicer)} senden` : 'Mit Standardprogramm öffnen (3MF)'}</Menu.Item>}
              <Menu.Item className="mi" onSelect={() => void A.exportStl()}><Icon name="down" />STL speichern<kbd>Strg+E</kbd></Menu.Item>
              <Menu.Item className="mi" onSelect={() => void A.export3mf()}><Icon name="down" />3MF speichern<span className="mmeta">mit Einheit mm</span></Menu.Item>
            </Menu.Content>
          </Menu.Portal>
        </Menu.Root>
      </div>
    </header>
  );
}
