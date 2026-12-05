/**
 * Gerüst der Oberfläche „Werkbank“: Kopfzeile, Verlauf links, Modell mit Eingabezeile in der Mitte, Bauteil rechts.
 * Zustand und Befehle liegen in state/; hier nur Layout, Tastenkürzel, Einfügen/Ziehen von Dateien und Start.
 */
import * as Tooltip from '@radix-ui/react-tooltip';
import { useEffect } from 'react';
import { detectFormat } from '../core/importers';
import { Dialogs, NoticeBar } from './Dialogs';
import { HistoryPanel } from './HistoryPanel';
import { Inspector } from './Inspector';
import { PromptStrip, StartScreen } from './PromptStrip';
import { Stage } from './Stage';
import * as A from './state/actions';
import { get, set, useApp } from './state/store';
import { TopBar } from './TopBar';

export function App() {
  const hasModel = useApp((s) => !!s.shown);
  const historyOpen = useApp((s) => s.historyOpen);
  const inspectorOpen = useApp((s) => s.inspectorOpen);
  const hasHistory = useApp((s) => s.history.entries.length > 0 || !!s.busy);
  const history = useApp((s) => s.history);
  const title = useApp((s) => s.title);
  const saveState = useApp((s) => s.saveState);
  const projectPath = useApp((s) => s.projectPath);

  // Start: CLI prüfen, Einstellungen und Farbschema, zuletzt geöffnete Dateien, automatische Sicherung
  useEffect(() => {
    void A.refreshCli();
    void A.loadSettings();
    A.refreshRecent();
    void A.restoreAutosave();
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onScheme = () => A.applyTheme();
    mq?.addEventListener?.('change', onScheme);
    return () => mq?.removeEventListener?.('change', onScheme);
  }, []);

  // Automatisch sichern, sobald sich Verlauf, Titel oder Speicherstand ändern
  useEffect(() => { if (history.entries.length) A.scheduleAutosave(); }, [history, title, saveState, projectPath]);

  // Bilder einfügen, Dateien ins Fenster ziehen
  useEffect(() => {
    const readImage = (f: File) => { const r = new FileReader(); r.onload = () => void A.takeImage(f.name || 'Eingefügtes Bild', String(r.result)); r.readAsDataURL(f); };
    const onPaste = (e: ClipboardEvent) => { const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/')); if (f) { e.preventDefault(); readImage(f); } };
    const onDrop = (e: DragEvent) => {
      const f = [...(e.dataTransfer?.files ?? [])][0]; if (!f) return;
      e.preventDefault();
      if (f.type.startsWith('image/')) readImage(f);
      else if (/\.json$/i.test(f.name)) void f.text().then((t) => A.loadProjectText(f.name, t));
      else if (detectFormat(f.name)) void A.importFile(f);
      else A.notify('Unterstützt werden Projekte (.json), STL, OBJ, 3MF, STEP und Bilder.', 'error');
    };
    const onOver = (e: DragEvent) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); };
    window.addEventListener('paste', onPaste); window.addEventListener('drop', onDrop); window.addEventListener('dragover', onOver);
    return () => { window.removeEventListener('paste', onPaste); window.removeEventListener('drop', onDrop); window.removeEventListener('dragover', onOver); };
  }, []);

  // Tastenkürzel
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const tag = t?.tagName;
      const textField = tag === 'TEXTAREA' || (tag === 'INPUT' && !['range', 'checkbox', 'radio'].includes((t as HTMLInputElement).type));
      // Text im Eingabefeld: dessen eigenes Rückgängig; leeres Eingabefeld: Rückgängig fürs Bauteil
      const nativeUndo = (tag === 'TEXTAREA' && (t as HTMLTextAreaElement).value !== '') || t?.getAttribute?.('aria-label') === 'Name des Bauteils' || t?.classList?.contains('txt');
      const inDialog = !!t?.closest?.('[role="dialog"]:not(.flyout), [role="menu"]');
      const k = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (inDialog) return;
        if (k === 'z' && !e.shiftKey && !nativeUndo) { e.preventDefault(); A.undo(); }
        else if ((k === 'y' || (k === 'z' && e.shiftKey)) && !nativeUndo) { e.preventDefault(); A.redo(); }
        else if (k === 's') { e.preventDefault(); void A.save(e.shiftKey); }
        else if (k === 'o') { e.preventDefault(); void A.open(); }
        else if (k === 'e') { e.preventDefault(); void A.exportStl(); }
        else if (k === 'n') { e.preventDefault(); A.newProject(); }
        return;
      }
      if (e.altKey || inDialog) return;
      const s = get();
      if (k === 'escape') {
        if (s.newPartHint) set({ newPartHint: null });
        else if (s.tool !== 'orbit') A.setTool('orbit');
        else if (s.compare) A.endCompare();
        else return;
        e.preventDefault();
        return;
      }
      if (textField) return;
      if (k === '?') { set({ dialog: 'shortcuts' }); return; }
      if (k === 'v') A.setTool('orbit');
      else if (k === 'i') A.setTool('insert');
      else if (k === 'm') A.setTool('measure');
      else if (k === 's') A.setTool('cut');
      else if (k === 'f') A.setView(s.view);
      else if (k >= '1' && k <= '4') A.setView((['iso', 'top', 'front', 'side'] as const)[Number(k) - 1]);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const showHistory = historyOpen && hasModel;
  return (
    <Tooltip.Provider delayDuration={350} skipDelayDuration={150}>
      <div className={`app ${showHistory ? 'h-open' : ''} ${hasModel && inspectorOpen ? 'i-open' : ''}`}>
        {hasModel && <a className="skip" href="#sec-m" onClick={(e) => { e.preventDefault(); (document.querySelector('input[data-param]') as HTMLInputElement | null)?.focus(); }}>Zu den Maßen springen</a>}
        <TopBar />
        <div className="work">
          {showHistory && <HistoryPanel />}
          <div className="center">
            <Stage>{!hasModel && <StartScreen />}</Stage>
            {hasModel && <PromptStrip />}
          </div>
          {hasModel && inspectorOpen && <Inspector />}
        </div>
        <NoticeBar />
        <Dialogs />
      </div>
    </Tooltip.Provider>
  );
}
