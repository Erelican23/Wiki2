import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { usableSavePath, writeAtomic, writeErrorText } from './files';

interface RecentFile { path: string; name: string; time: number }
const recentFile = () => join(app.getPath('userData'), 'recent.json');
function loadRecent(): RecentFile[] { try { return JSON.parse(readFileSync(recentFile(), 'utf8')); } catch { return []; } }
function addRecent(p: string) {
  if (!p.toLowerCase().endsWith('.json')) return;
  const list = [{ path: p, name: basename(p, '.json'), time: Date.now() }, ...loadRecent().filter((r) => r.path !== p)].slice(0, 12);
  writeFileSync(recentFile(), JSON.stringify(list, null, 2));
}

export function registerIpc() {
  const win = () => BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
  ipcMain.handle('saveFile', async (_e, o: { defaultName: string; data: string | ArrayBuffer; filters: Electron.FileFilter[]; path?: string }) => {
    let target = usableSavePath(o.path) ? o.path : undefined;
    if (!target) {
      const r = await dialog.showSaveDialog(win(), { defaultPath: join(app.getPath('documents'), o.defaultName), filters: o.filters });
      if (r.canceled || !r.filePath) return null;
      target = r.filePath;
    }
    try { writeAtomic(target, typeof o.data === 'string' ? o.data : Buffer.from(o.data)); }
    catch (e) { return { error: writeErrorText(e as NodeJS.ErrnoException, target) }; }
    try { addRecent(target); } catch { /* Liste ist Nebensache */ }
    return target;
  });
  ipcMain.handle('openProject', async () => {
    const r = await dialog.showOpenDialog(win(), { filters: [{ name: 'MorphSmith-Projekt', extensions: ['json'] }], properties: ['openFile'] });
    if (r.canceled || !r.filePaths[0]) return null;
    addRecent(r.filePaths[0]);
    return { path: r.filePaths[0], text: readFileSync(r.filePaths[0], 'utf8') };
  });
  ipcMain.handle('readFile', async (_e, p: string) => {
    if (!existsSync(p)) return { error: `Datei nicht gefunden: ${p}` };
    try { const text = readFileSync(p, 'utf8'); try { addRecent(p); } catch { /* egal */ } return { path: p, text }; }
    catch (e) { return { error: `„${basename(p)}“ ließ sich nicht lesen: ${(e as Error).message}` }; }
  });
  // Automatische Sicherung direkt in die Datei (kein HTTP, keine Größengrenze), atomar
  ipcMain.handle('autosave', (_e, text: string) => {
    const target = join(dirname(process.env.DRUCKTEIL_SETTINGS || join(app.getPath('userData'), 'settings.json')), 'autosave.json');
    try { writeAtomic(target, text); return null; } catch (e) { return writeErrorText(e as NodeJS.ErrnoException, target); }
  });
  ipcMain.handle('recent', () => loadRecent().filter((r) => existsSync(r.path)));
  ipcMain.handle('addRecent', (_e, p: string) => addRecent(p));
  ipcMain.handle('openPath', (_e, p: string) => shell.openPath(p));
  ipcMain.handle('openWith', async (_e, exe: string, p: string) => {
    if (!existsSync(exe)) return `Programm nicht gefunden: ${exe}`;
    try { spawn(exe, [p], { detached: true, stdio: 'ignore' }).unref(); return null; } catch (e) { return (e as Error).message; }
  });
  ipcMain.handle('pickFile', async (_e, o: { filters: Electron.FileFilter[] }) => {
    const r = await dialog.showOpenDialog(win(), { filters: o.filters, properties: ['openFile'] });
    return r.canceled ? null : r.filePaths[0] ?? null;
  });
  ipcMain.handle('tempWrite', (_e, name: string, data: ArrayBuffer) => {
    const dir = join(app.getPath('temp'), 'morphsmith');
    mkdirSync(dir, { recursive: true });
    const p = join(dir, basename(name));
    try { writeFileSync(p, Buffer.from(data)); return p; } catch (e) { return { error: writeErrorText(e as NodeJS.ErrnoException, p) }; }
  });
  ipcMain.handle('detectSlicer', () => {
    const pf = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Programs')].filter(Boolean) as string[];
    const cands = pf.flatMap((d) => [join(d, 'Bambu Studio', 'bambu-studio.exe'), join(d, 'OrcaSlicer', 'orca-slicer.exe'), join(d, 'Prusa3D', 'PrusaSlicer', 'prusa-slicer.exe'), join(d, 'UltiMaker Cura', 'UltiMaker-Cura.exe')]);
    return cands.find((c) => existsSync(c)) ?? null;
  });
  ipcMain.handle('readImage', async () => {
    const r = await dialog.showOpenDialog(win(), { filters: [{ name: 'Bilder', extensions: ['png', 'jpg', 'jpeg', 'webp'] }], properties: ['openFile'] });
    if (r.canceled || !r.filePaths[0]) return null;
    const p = r.filePaths[0];
    const ext = extname(p).slice(1).toLowerCase().replace('jpg', 'jpeg');
    return { name: basename(p), dataUrl: `data:image/${ext};base64,${readFileSync(p).toString('base64')}` };
  });
}
