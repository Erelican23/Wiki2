/**
 * Desktop-Hülle: startet das Backend im Hauptprozess auf einem freien Port (nur 127.0.0.1)
 * und zeigt die gebaute Oberfläche in einem eigenen Fenster.
 */
import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import { join } from 'node:path';
import { migrateLegacyData } from './migrate';

// Bis 0.6.x hieß die App „Druckteil-Konstrukteur“; deren Daten einmalig übernehmen.
// Nur im Standard-Benutzerordner: Mit --user-data-dir (Tests, Zweitprofile) bleibt das Profil leer.
if (app.getPath('userData') === join(app.getPath('appData'), app.getName())) {
  migrateLegacyData(join(app.getPath('appData'), 'Druckteil-Konstrukteur'), app.getPath('userData'));
}

// Einstellungen (z. B. CLI-Pfad) im Benutzerordner der App ablegen
process.env.DRUCKTEIL_SETTINGS ??= join(app.getPath('userData'), 'settings.json');

import { startServer } from '../server/app';

/** Fester lokaler Port der Desktop-App (Ausweichen auf einen freien Port, falls belegt). */
const APP_PORT = 47823;
import { registerIpc } from './ipc';
import { initialWindowState, MIN_H, MIN_W, trackWindowState } from './windowState';

let win: BrowserWindow | null = null;

/** Projektdatei aus der Befehlszeile (Doppelklick, „Öffnen mit“) */
const fileArg = (argv: string[]) => argv.slice(1).find((a) => /\.(morph|json)$/i.test(a) && !a.startsWith('-')) ?? null;
let pendingFile = fileArg(process.argv);
let rendererReady = false;
const sendFile = (p: string | null) => { if (!p) return; if (win && rendererReady) win.webContents.send('open-file', p); else pendingFile = p; };

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', (_e, argv) => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } sendFile(fileArg(argv)); });
  // Taskleiste (UX-037): unbestimmter Fortschritt während der Generierung, Blinken bei Ende im Hintergrund
  ipcMain.on('gen-progress', (_e, state: 'running' | 'done' | 'idle') => {
    if (!win || win.isDestroyed()) return;
    win.setProgressBar(state === 'running' ? 2 : -1, state === 'running' ? { mode: 'indeterminate' } : undefined);
    if (state === 'done' && !win.isFocused()) {
      win.flashFrame(true);
      win.once('focus', () => win?.flashFrame(false));
    }
  });
  ipcMain.on('renderer-ready', () => { rendererReady = true; const p = pendingFile; pendingFile = null; sendFile(p); });
  app.whenReady().then(async () => {
    let port: number;
    try {
      registerIpc();
      // Fester Port: localStorage hängt am Ursprung (http://127.0.0.1:<port>). Mit einem Zufallsport wären
      // Zoom, Spaltenbreiten, zuletzt offenes Bauteil und Absturzschutz bei jedem Start leer.
      const dist = join(app.getAppPath(), 'dist');
      port = await startServer(APP_PORT, dist).catch(() => startServer(0, dist));
    } catch (e) {
      dialog.showErrorBox('MorphSmith', `Der lokale Dienst konnte nicht starten:\n${(e as Error).message}`);
      app.quit();
      return;
    }
    const ws = initialWindowState();
    win = new BrowserWindow({
      ...ws.bounds, minWidth: MIN_W, minHeight: MIN_H,
      title: 'MorphSmith',
      backgroundColor: '#eceef0',
      autoHideMenuBar: true,
      show: false,
      icon: join(app.getAppPath(), 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
      webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, preload: join(__dirname, 'preload.cjs') },
    });
    win.removeMenu();
    trackWindowState(win);
    // Schließen: erst die Oberfläche sichern lassen; antwortet sie nicht binnen 4 s, trotzdem schließen
    let closing = false;
    let closeTimer: NodeJS.Timeout | undefined;
    win.on('close', (e) => {
      if (closing) return;
      e.preventDefault();
      win?.webContents.send('close-request');
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => { closing = true; win?.close(); }, 4000);
    });
    ipcMain.on('close-reply', (_e, r: 'ok' | 'wait') => {
      clearTimeout(closeTimer);
      if (r === 'ok') { closing = true; win?.close(); }
    });
    // Absturz der Oberfläche: neu laden (die automatische Sicherung stellt das Bauteil wieder her)
    win.webContents.on('did-start-navigation', (_e, _url, _inPlace, isMain) => { if (isMain) rendererReady = false; });
    win.webContents.on('render-process-gone', (_e, d) => { if (d.reason !== 'clean-exit') setTimeout(() => win?.webContents.reload(), 300); });
    win.once('ready-to-show', () => { if (ws.maximized) win?.maximize(); win?.show(); });
    // Externe Links im Standardbrowser öffnen, nie im App-Fenster
    win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
    win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(`http://127.0.0.1:${port}`)) { e.preventDefault(); shell.openExternal(url); } });
    // F12 / Strg+Umschalt+I: Entwicklertools (zur Fehlersuche)
    win.webContents.on('before-input-event', (_e, input) => {
      if (input.type === 'keyDown' && (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i'))) win?.webContents.toggleDevTools();
    });
    await win.loadURL(`http://127.0.0.1:${port}/`);
  });
  app.on('window-all-closed', () => app.quit());
}
