/**
 * Desktop-Hülle: startet das Backend im Hauptprozess auf einem freien Port (nur 127.0.0.1)
 * und zeigt die gebaute Oberfläche in einem eigenen Fenster.
 */
import { app, BrowserWindow, dialog, shell } from 'electron';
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
import { registerIpc } from './ipc';

let win: BrowserWindow | null = null;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(async () => {
    let port: number;
    try {
      registerIpc();
      port = await startServer(0, join(app.getAppPath(), 'dist'));
    } catch (e) {
      dialog.showErrorBox('MorphSmith', `Der lokale Dienst konnte nicht starten:\n${(e as Error).message}`);
      app.quit();
      return;
    }
    win = new BrowserWindow({
      width: 1440, height: 900, minWidth: 1000, minHeight: 640,
      title: 'MorphSmith',
      backgroundColor: '#eceef0',
      autoHideMenuBar: true,
      show: false,
      icon: join(app.getAppPath(), 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
      webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, preload: join(__dirname, 'preload.cjs') },
    });
    win.removeMenu();
    win.once('ready-to-show', () => win?.show());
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
