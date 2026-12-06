import { contextBridge, ipcRenderer, webFrame, webUtils } from 'electron';

contextBridge.exposeInMainWorld('desktop', {
  saveFile: (o: unknown) => ipcRenderer.invoke('saveFile', o),
  openProject: () => ipcRenderer.invoke('openProject'),
  readFile: (p: string) => ipcRenderer.invoke('readFile', p),
  recent: () => ipcRenderer.invoke('recent'),
  addRecent: (p: string) => ipcRenderer.invoke('addRecent', p),
  openPath: (p: string) => ipcRenderer.invoke('openPath', p),
  isRunning: (exe: string) => ipcRenderer.invoke('isRunning', exe),
  showInFolder: (p: string) => ipcRenderer.send('showInFolder', p),
  openWith: (app: string, p: string) => ipcRenderer.invoke('openWith', app, p),
  pickFile: (o: unknown) => ipcRenderer.invoke('pickFile', o),
  tempWrite: (name: string, data: ArrayBuffer) => ipcRenderer.invoke('tempWrite', name, data),
  readImage: () => ipcRenderer.invoke('readImage'),
  detectSlicer: () => ipcRenderer.invoke('detectSlicer'),
  /** Voller Pfad einer ins Fenster gezogenen Datei */
  pathForFile: (f: File) => { try { return webUtils.getPathForFile(f) || null; } catch { return null; } },
  /** Schließen: Hauptprozess fragt an, Oberfläche sichert und antwortet mit 'ok' (schließen) oder 'wait' (Rückfrage läuft) */
  onCloseRequest: (cb: () => void) => { ipcRenderer.on('close-request', () => cb()); },
  closeReply: (r: 'ok' | 'wait') => ipcRenderer.send('close-reply', r),
  setZoom: (f: number) => webFrame.setZoomFactor(f),
  genProgress: (state: 'running' | 'done' | 'idle') => ipcRenderer.send('gen-progress', state),
  onOpenFile: (cb: (p: string) => void) => { ipcRenderer.on('open-file', (_e, p: string) => cb(p)); ipcRenderer.send('renderer-ready'); },
});
