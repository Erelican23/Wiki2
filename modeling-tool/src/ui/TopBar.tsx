import * as Menu from '@radix-ui/react-dropdown-menu';
import { useEffect, useState } from 'react';
import { canRedo, canUndo, redoTitle, undoTitle } from '../core/history';
import * as A from './state/actions';
import { set, useApp } from './state/store';
import { Icon } from './icons';
import { baseName, isDesktop } from './platform';
import { IconButton } from './ui';
import './styles/topbar.css';

const clock = (t: number) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
/** Speicherstand ohne Widerspruch: Bibliothek (immer) und, falls verknüpft, die Datei (UX-044) */
const savedLabel = (s: 'leer' | 'gesichert' | 'ungesichert', savedAt: number | null) =>
  s === 'gesichert' ? `Gespeichert${savedAt ? ` · ${clock(savedAt)}` : ''}` : s === 'ungesichert' ? 'Speichert …' : '';

export function TopBar() {
  const title = useApp((s) => s.title);
  const saveState = useApp((s) => s.saveState);
  const path = useApp((s) => s.projectPath);
  const history = useApp((s) => s.history);
  const hasModel = useApp((s) => !!s.shown);
  const savedAt = useApp((s) => s.savedAt);
  const fileStale = useApp((s) => !!s.projectPath && s.fileSnapshot !== s.history);
  const draft = useApp((s) => s.draft);
  const autosaveError = useApp((s) => s.autosaveError);
  const slicerPath = useApp((s) => s.settings.slicerPath);
  const [slicer, setSlicer] = useState<string | null>(null);
  useEffect(() => { void A.slicerName().then(setSlicer); }, [slicerPath]);
  // Feste Primäraktion (UX-043): mit Slicer „An <Slicer>“, sonst „3MF speichern“ (enthält die Einheit). Strg+E löst sie aus.
  const primary: 'slicer' | '3mf' = isDesktop && slicer ? 'slicer' : '3mf';
  const primaryLabel = primary === 'slicer' ? `An ${A.prettySlicer(slicer!)}` : '3MF speichern';
  const runPrimary = A.runPrimaryExport;

  return (
    <header className="topbar">
      {hasModel && <h1 className="sr-only">MorphSmith: {title}</h1>}
      <Menu.Root>
        <Menu.Trigger asChild>
          <button className="projmenu" type="button" data-testid="project-menu"><img className="mark" src="/favicon-64.png" alt="" width={18} height={18} />Datei<Icon name="chev" size={12} className="rot90" /></button>
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content className="menu" align="start" sideOffset={4}>
            <Menu.Item className="mi" onSelect={A.newProject}><Icon name="plus" />Neues Bauteil<kbd>Strg+N</kbd></Menu.Item>
            <Menu.Item className="mi" onSelect={() => set({ dialog: 'templates' })} data-testid="menu-templates"><Icon name="template" />Vorlage …</Menu.Item>
            <Menu.Item className="mi" onSelect={A.goHome} data-testid="menu-library"><Icon name="clock" />Bibliothek</Menu.Item>
            <Menu.Separator className="msep" />
            <Menu.Item className="mi" onSelect={() => void A.open()}><Icon name="folder" />Datei öffnen …<kbd>Strg+O</kbd></Menu.Item>
            <Menu.Item className="mi" onSelect={A.pickImport} data-testid="menu-import"><Icon name="down" />STL, 3MF, STEP, OBJ importieren …</Menu.Item>
            {hasModel && <Menu.Separator className="msep" />}
            {hasModel && path && <Menu.Item className="mi" onSelect={() => void A.save()}><Icon name="save" />In „{baseName(path)}“ speichern<kbd>Strg+S</kbd></Menu.Item>}
            {hasModel && <Menu.Item className="mi" onSelect={() => void A.save(true)} data-testid="menu-export-file"><Icon name="save" />Als Datei exportieren …<kbd>{path ? 'Strg+Umschalt+S' : 'Strg+S'}</kbd></Menu.Item>}
            <Menu.Item className="mi" onSelect={() => set({ dialog: 'trash' })}><Icon name="trash" />Papierkorb …</Menu.Item>
            <Menu.Separator className="msep" />
            <Menu.Item className="mi" onSelect={() => set({ dialog: 'shortcuts' })}><Icon name="keyboard" />Tastenkürzel<kbd>?</kbd></Menu.Item>
            <Menu.Item className="mi" onSelect={() => set({ dialog: 'settings' })} data-testid="menu-settings"><Icon name="gear" />Einstellungen …</Menu.Item>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>

      {hasModel && <div className="ttl">
        <input className="ttl-in" value={title} onChange={(e) => A.setTitle(e.target.value)} aria-label="Name des Bauteils" spellCheck={false} size={Math.max(8, Math.min(40, title.length + 1))} />
        {autosaveError
          ? <button type="button" className="ttl-st warn linklike" data-testid="savestate" title={autosaveError} onClick={() => void A.save(true)}>Speichern in der Bibliothek fehlgeschlagen – als Datei exportieren</button>
          : <span className="ttl-st" data-testid="savestate" title={path ?? undefined}>{savedLabel(saveState, savedAt)}{path && hasModel ? ` · ${baseName(path)}${fileStale ? ' nicht aktuell (Strg+S)' : ''}` : ''}</span>}
      </div>}
      <div className="grow" />
      {/* Startansicht: nur Projektmenü und Einstellungen, keine deaktivierten Knöpfe (UX-056) */}
      {!hasModel && <IconButton icon="gear" label="Einstellungen" onClick={() => set({ dialog: 'settings' })} />}
      {hasModel && <>
      {/* Tooltip nennt den betroffenen Schritt (UX-054) */}
      <IconButton icon="undo" label={draft ? 'Rückgängig: Eingabe verwerfen' : undoTitle(history) ? `Rückgängig: ${undoTitle(history)}` : 'Rückgängig'} kbd="Strg+Z" onClick={A.undo} disabled={!canUndo(history) && !draft} data-testid="undo" />
      <IconButton icon="redo" label={redoTitle(history) ? `Wiederholen: ${redoTitle(history)}` : 'Wiederholen'} kbd="Strg+Y" onClick={A.redo} disabled={!canRedo(history)} data-testid="redo" />
      <div className="split" data-testid="export">
        <button type="button" className="btn primary" onClick={() => void runPrimary()} disabled={!hasModel} data-testid="export-primary"><Icon name={primary === 'slicer' ? 'printer' : 'down'} />{primaryLabel}</button>
        <Menu.Root>
          <Menu.Trigger asChild>
            <button type="button" className="btn primary caret" disabled={!hasModel} aria-label="Weitere Exportwege" data-testid="export-more"><Icon name="chev" size={12} className="rot90" /></button>
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Content className="menu" align="end" sideOffset={4} data-testid="export-menu">
              {isDesktop && <Menu.Item className="mi" onSelect={() => void A.sendToSlicer()}><Icon name="printer" />{slicer ? `An ${A.prettySlicer(slicer)} senden` : 'Mit Standardprogramm öffnen (3MF)'}{primary === 'slicer' && <kbd>Strg+E</kbd>}</Menu.Item>}
              <Menu.Item className="mi" onSelect={() => void A.export3mf()} data-testid="menu-3mf"><Icon name="down" />3MF speichern<span className="mmeta">mit Einheit mm</span>{primary === '3mf' && <kbd>Strg+E</kbd>}</Menu.Item>
              <Menu.Item className="mi" onSelect={() => void A.exportStl()} data-testid="menu-stl"><Icon name="down" />STL speichern<kbd>Strg+Umschalt+E</kbd></Menu.Item>
            </Menu.Content>
          </Menu.Portal>
        </Menu.Root>
      </div>
      </>}
    </header>
  );
}
