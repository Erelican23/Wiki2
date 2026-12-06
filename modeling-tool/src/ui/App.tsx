/**
 * Gerüst der Oberfläche „Werkbank“: Kopfzeile, Verlauf links, Modell mit Eingabezeile in der Mitte, Bauteil rechts.
 * Zustand und Befehle liegen in state/; hier nur Layout, Tastenkürzel, Einfügen/Ziehen von Dateien und Start.
 */
import * as Tooltip from '@radix-ui/react-tooltip';
import { Component, useEffect, useState, type ReactNode } from 'react';
import { detectFormat } from '../core/importers';
import { Dialogs, NoticeBar } from './Dialogs';
import { HistoryPanel } from './HistoryPanel';
import { Inspector } from './Inspector';
import { PromptStrip, StartScreen } from './PromptStrip';
import { Stage } from './Stage';
import * as A from './state/actions';
import { get, set, useApp } from './state/store';
import { TopBar } from './TopBar';
import { desktop } from './platform';
import { ColumnSplitter } from './ui';
import './styles/app.css';

export function App() {
  const hasModel = useApp((s) => !!s.shown);
  const historyOpen = useApp((s) => s.historyOpen);
  const inspectorOpen = useApp((s) => s.inspectorOpen);
  const hasHistory = useApp((s) => s.history.entries.length > 0 || !!s.busy);
  const history = useApp((s) => s.history);
  const title = useApp((s) => s.title);
  const projectPath = useApp((s) => s.projectPath);

  // Start: CLI prüfen, Einstellungen und Farbschema, zuletzt geöffnete Dateien, automatische Sicherung
  useEffect(() => {
    void A.refreshCli();
    void A.loadSettings();
    void A.restoreSession();
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onScheme = () => A.applyTheme();
    mq?.addEventListener?.('change', onScheme);
    // Claude-Status live halten: bei Fensterfokus billig prüfen, Internetverbindung beobachten (UX-036)
    const onFocus = () => void A.checkLive();
    const onOnline = () => A.setOnline(true);
    const onOffline = () => A.setOnline(false);
    window.addEventListener('focus', onFocus); window.addEventListener('online', onOnline); window.addEventListener('offline', onOffline);
    // Schließen: Sicherung sofort schreiben; im Browser zusätzlich bei laufender Generierung nachfragen (UX-013)
    const onUnload = (e: BeforeUnloadEvent) => { A.beaconFlush(); if (get().busy) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', onUnload);
    desktop?.onCloseRequest?.(() => { void A.requestClose().then((r) => desktop?.closeReply?.(r)); });
    desktop?.onOpenFile?.((p) => void A.openPath(p));
    return () => {
      mq?.removeEventListener?.('change', onScheme);
      window.removeEventListener('focus', onFocus); window.removeEventListener('online', onOnline); window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, []);

  // Automatisch sichern, sobald sich Verlauf, Titel oder Speicherstand ändern
  useEffect(() => { if (history.entries.length) A.scheduleAutosave(); }, [history, title, projectPath]);
  // Fenstertitel nennt das Bauteil (UX-033)
  useEffect(() => { document.title = hasModel ? `${title} – MorphSmith` : 'MorphSmith'; }, [title, hasModel]);

  // Bilder einfügen, Dateien ins Fenster ziehen
  useEffect(() => {
    const readImage = (f: File) => { const r = new FileReader(); r.onload = () => void A.takeImage(f.name || 'Eingefügtes Bild', String(r.result)); r.readAsDataURL(f); };
    const onPaste = (e: ClipboardEvent) => { const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/')); if (f) { e.preventDefault(); readImage(f); } };
    const onDrop = (e: DragEvent) => {
      const f = [...(e.dataTransfer?.files ?? [])][0]; if (!f) return;
      e.preventDefault();
      if (f.type.startsWith('image/')) readImage(f);
      // Voller Pfad der gezogenen Datei (Desktop), damit Strg+S genau diese Datei überschreibt (UX-067)
      else if (/\.(morph|json)$/i.test(f.name)) void f.arrayBuffer().then((b) => A.loadProjectBytes(desktop?.pathForFile?.(f) || f.name, new Uint8Array(b)));
      else if (detectFormat(f.name)) void A.importFile(f);
      else A.notify('Unterstützt werden Bauteile (.morph, .json), STL, OBJ, 3MF, STEP und Bilder.', 'error');
    };
    const onOver = (e: DragEvent) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); };
    window.addEventListener('paste', onPaste); window.addEventListener('drop', onDrop); window.addEventListener('dragover', onOver);
    return () => { window.removeEventListener('paste', onPaste); window.removeEventListener('drop', onDrop); window.removeEventListener('dragover', onOver); };
  }, []);

  // Verlauf als Überlagerung: Klick ins Modell oder Fokus in der Eingabezeile schließt ihn (UX-035)
  useEffect(() => {
    const down = (e: PointerEvent) => { if ((e.target as HTMLElement)?.closest?.('.stage')) A.closeHistoryOverlay(); };
    const focus = (e: FocusEvent) => { if ((e.target as HTMLElement)?.id === 'prompt-input') A.closeHistoryOverlay(); };
    window.addEventListener('pointerdown', down, true); window.addEventListener('focusin', focus);
    return () => { window.removeEventListener('pointerdown', down, true); window.removeEventListener('focusin', focus); };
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
        else if (k === 'e') { e.preventDefault(); void (e.shiftKey ? A.exportStl() : A.runPrimaryExport()); }
        else if (k === 'n') { e.preventDefault(); A.newProject(); }
        return;
      }
      if (e.altKey || inDialog) return;
      const s = get();
      if (k === 'escape') {
        if (A.closeHistoryOverlay()) { e.preventDefault(); return; }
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
        <CrashGuard>
          <div className="work">
            {showHistory && <HistoryPanel />}
            {showHistory && <ColumnSplitter col="hist" label="Breite des Verlaufs" />}
            <div className="center">
              <Stage>{!hasModel && <StartScreen />}</Stage>
              {hasModel && <PromptStrip />}
            </div>
            {hasModel && inspectorOpen && <ColumnSplitter col="insp" label="Breite der Bauteil-Spalte" />}
            {hasModel && inspectorOpen && <Inspector />}
          </div>
        </CrashGuard>
        <NoticeBar />
        <Dialogs />
      </div>
    </Tooltip.Provider>
  );
}

/** Fehlerseite statt weißer Seite: fängt Renderfehler der Werkbank ab (UX-070). */
class CrashGuard extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error('Renderfehler', error); void A.flushAutosave(); }
  render() { return this.state.error ? <CrashPage error={this.state.error} /> : this.props.children; }
}

function CrashPage({ error }: { error: Error }) {
  const [copied, setCopied] = useState(false);
  const wasBusy = !!get().busy;
  const report = `MorphSmith-Fehler\n${error.message}\n${error.stack ?? ''}`.slice(0, 4000);
  const startClean = async () => {
    try { localStorage.setItem('ms.restoreCrashes', '2'); } catch { /* egal */ }
    location.reload();
  };
  return (
    <div className="crash" role="alert" data-testid="crash">
      <h1>Etwas ist schiefgelaufen</h1>
      <p>Dein Bauteil ist automatisch gesichert. „Neu laden“ öffnet es wieder.{wasBusy ? ' Die laufende Anfrage an Claude wurde dabei abgebrochen.' : ''}</p>
      <div className="dlg-f">
        <button type="button" className="btn primary" onClick={() => location.reload()}>Neu laden</button>
        <button type="button" className="btn" onClick={() => void startClean()}>Ohne Wiederherstellung starten</button>
        <button type="button" className="btn ghost" onClick={async () => { try { await navigator.clipboard.writeText(report); setCopied(true); } catch { /* gesperrt */ } }}>{copied ? 'Kopiert' : 'Fehlerbericht kopieren'}</button>
      </div>
      <details><summary>Technische Details</summary><pre>{report}</pre></details>
    </div>
  );
}
