import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('desktop', {
  saveFile: (o: unknown) => ipcRenderer.invoke('saveFile', o),
  openProject: () => ipcRenderer.invoke('openProject'),
  readFile: (p: string) => ipcRenderer.invoke('readFile', p),
  recent: () => ipcRenderer.invoke('recent'),
  addRecent: (p: string) => ipcRenderer.invoke('addRecent', p),
  openPath: (p: string) => ipcRenderer.invoke('openPath', p),
  openWith: (app: string, p: string) => ipcRenderer.invoke('openWith', app, p),
  pickFile: (o: unknown) => ipcRenderer.invoke('pickFile', o),
  tempWrite: (name: string, data: ArrayBuffer) => ipcRenderer.invoke('tempWrite', name, data),
  readImage: () => ipcRenderer.invoke('readImage'),
  detectSlicer: () => ipcRenderer.invoke('detectSlicer'),
});
