/**
 * Dateizugriff: in der Desktop-App über echte Dialoge (Electron-Preload `window.desktop`),
 * im Browser über Download/Datei-Auswahl.
 */
export interface RecentFile { path: string; name: string; time: number }
interface DesktopApi {
  saveFile(o: { defaultName: string; data: string | ArrayBuffer; filters: { name: string; extensions: string[] }[]; path?: string }): Promise<string | null | { error: string }>;
  openProject(): Promise<{ path: string; bytes: Uint8Array } | null>;
  readFile(path: string): Promise<{ path: string; bytes: Uint8Array } | { error: string }>;
  recent(): Promise<RecentFile[]>;
  addRecent(path: string): Promise<void>;
  openPath(path: string): Promise<string>;
  openWith(app: string, path: string): Promise<string | null>;
  pickFile(o: { filters: { name: string; extensions: string[] }[] }): Promise<string | null>;
  tempWrite(name: string, data: ArrayBuffer): Promise<string | { error: string }>;
  readImage(): Promise<{ name: string; dataUrl: string } | null>;
  detectSlicer(): Promise<string | null>;
  pathForFile?(f: File): string | null;
  onCloseRequest?(cb: () => void): void;
  /** Datei per Doppelklick oder „Öffnen mit“ (auch bei schon laufender App) */
  onOpenFile?(cb: (path: string) => void): void;
  closeReply?(r: 'ok' | 'wait'): void;
  /** Taskleiste: Fortschritt während der Generierung, Blinken bei Ende im Hintergrund (UX-037) */
  genProgress?(state: 'running' | 'done' | 'idle'): void;
  /** Läuft das Programm schon? (Prozessliste) */
  isRunning?(exe: string): Promise<boolean>;
  showInFolder?(path: string): void;
  /** Größe der Oberfläche (Electron-Zoomfaktor) */
  setZoom?(factor: number): void;
}

/** Schreibfehler mit verständlicher Ursache (vom Hauptprozess) */
export class SaveError extends Error {}

export const desktop: DesktopApi | undefined = (window as unknown as { desktop?: DesktopApi }).desktop;
export const isDesktop = !!desktop;

/** Taskleisten-Signal; im Browser ohne Wirkung */
export const taskbar = (state: 'running' | 'done' | 'idle') => desktop?.genProgress?.(state);

export async function saveAs(defaultName: string, data: string | ArrayBuffer | Uint8Array, kind: 'morph' | 'json' | 'stl' | '3mf', path?: string): Promise<string | null> {
  const filters = { morph: [{ name: 'MorphSmith-Bauteil', extensions: ['morph'] }], json: [{ name: 'MorphSmith-Bauteil (alt)', extensions: ['json'] }], stl: [{ name: 'STL', extensions: ['stl'] }], '3mf': [{ name: '3MF', extensions: ['3mf'] }] }[kind];
  if (data instanceof Uint8Array) data = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
  if (desktop) {
    const r = await desktop.saveFile({ defaultName, data, filters, path });
    if (r && typeof r === 'object') throw new SaveError(r.error);
    return r;
  }
  const type = kind === 'json' ? 'application/json' : kind === 'stl' ? 'model/stl' : kind === 'morph' ? 'application/octet-stream' : 'model/3mf';
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = defaultName; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return defaultName;
}

/** Öffnet einen Dateiauswahldialog (Browser-Fallback über <input type=file>). */
export function pickProjectInBrowser(): Promise<{ path: string; bytes: Uint8Array } | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.morph,.json,application/json';
    input.onchange = async () => { const f = input.files?.[0]; resolve(f ? { path: f.name, bytes: new Uint8Array(await f.arrayBuffer()) } : null); };
    input.click();
  });
}

export async function openProjectDialog(): Promise<{ path: string; bytes: Uint8Array } | null> {
  return desktop ? desktop.openProject() : pickProjectInBrowser();
}

export const fileName = (s: string) =>
  s.toLowerCase().replace(/[äöüß]/g, (c) => ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' })[c]!).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'bauteil';
export const baseName = (p: string) => p.split(/[\\/]/).pop() || p;
