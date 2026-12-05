/**
 * Findet die Claude-Code-CLI: Einstellung > Umgebungsvariable CLAUDE_CLI > PATH > CLI der Claude-Desktop-App (neueste Version).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';

const isWin = process.platform === 'win32';

export interface CliCandidate { path: string; source: 'einstellung' | 'umgebung' | 'path' | 'desktop-app' }

function onPath(): string | null {
  const names = isWin ? ['claude.exe', 'claude.cmd', 'claude.bat', 'claude'] : ['claude'];
  for (const dir of (process.env.PATH || '').split(delimiter)) {
    if (!dir) continue;
    for (const n of names) {
      const p = join(dir.replace(/^"|"$/g, ''), n);
      try { if (statSync(p).isFile()) return p; } catch { /* weiter */ }
    }
  }
  if (isWin) {
    try { return execFileSync('where', ['claude'], { encoding: 'utf8', windowsHide: true }).split(/\r?\n/).find(Boolean) ?? null; } catch { return null; }
  }
  return null;
}

/** Vergleicht Versionsordner wie "2.1.335" numerisch. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(/[.-]/).map((x) => parseInt(x, 10) || 0), pb = b.split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const d = (pa[i] ?? 0) - (pb[i] ?? 0); if (d) return d; }
  return 0;
}

/** CLI der Claude-Desktop-App: %APPDATA%\Claude\claude-code\<version>\<hash>\claude.exe */
export function desktopAppCli(appData = process.env.APPDATA || join(homedir(), 'AppData', 'Roaming')): string | null {
  const root = join(appData, 'Claude', 'claude-code');
  if (!existsSync(root)) return null;
  const exe = isWin ? 'claude.exe' : 'claude';
  const versions = readdirSync(root).filter((v) => /^\d+(\.\d+)*/.test(v)).sort(compareVersions).reverse();
  for (const v of versions) {
    const vdir = join(root, v);
    const direct = join(vdir, exe);
    if (existsSync(direct)) return direct;
    try {
      const subs = readdirSync(vdir).map((s) => join(vdir, s, exe)).filter((p) => existsSync(p));
      if (subs.length) return subs.sort((x, y) => statSync(y).mtimeMs - statSync(x).mtimeMs)[0];
    } catch { /* weiter */ }
  }
  return null;
}

export function detectCli(configured?: string | null): CliCandidate | null {
  if (configured && configured.trim()) return { path: configured.trim(), source: 'einstellung' };
  if (process.env.CLAUDE_CLI) return { path: process.env.CLAUDE_CLI, source: 'umgebung' };
  const p = onPath();
  if (p) return { path: p, source: 'path' };
  const d = desktopAppCli();
  if (d) return { path: d, source: 'desktop-app' };
  return null;
}
