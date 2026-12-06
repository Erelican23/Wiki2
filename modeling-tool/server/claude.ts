/**
 * Startet die lokal installierte Claude-Code-CLI im Print-Modus.
 * Der Prompt geht über stdin (keine Längen- oder Quoting-Probleme, auch unter Windows).
 */
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { detectCli } from './cli-detect';
import { loadSettings } from './settings';

const TIMEOUT = Number(process.env.CLAUDE_TIMEOUT_MS || 300_000);

/** Aktueller CLI-Pfad: Einstellung > CLAUDE_CLI > PATH > Desktop-App; sonst "claude". */
export function currentCli() { return detectCli(loadSettings().cliPath) ?? { path: 'claude', source: 'path' as const }; }
const currentModel = () => loadSettings().model || process.env.CLAUDE_MODEL; // optional, z. B. "opus" oder "sonnet"
const isWin = process.platform === 'win32';

// Leeres Arbeitsverzeichnis, damit die CLI keine Projektdateien oder CLAUDE.md einliest
const workDir = mkdtempSync(join(tmpdir(), 'morphsmith-cli-'));

export type CliErrorKind = 'missing' | 'auth' | 'timeout' | 'failed' | 'limit' | 'aborted' | 'model';
export class CliError extends Error {
  /** raw: Rohausgabe der CLI (nur für „Technische Details“); resetAt: Freigabezeit bei Nutzungslimit (ms) */
  constructor(message: string, public kind: CliErrorKind, public raw?: string, public resetAt?: number) { super(message); }
}

/** Beendet einen Prozess samt Unterprozessen (unter Windows startet die CLI oft über cmd.exe). */
function killTree(child: ReturnType<typeof spawn>) {
  if (child.exitCode !== null || child.killed) return;
  if (isWin && child.pid) { try { spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true }); return; } catch { /* unten */ } }
  child.kill();
}

function run(args: string[], stdin: string, timeout = TIMEOUT, signal?: AbortSignal): Promise<{ code: number | null; stdout: string; stderr: string }> {
  const CLI = currentCli().path;
  return new Promise((resolve, reject) => {
    const env = { ...process.env };
    delete env.CLAUDECODE; // erlaubt den Start auch aus einer Claude-Code-Sitzung heraus
    // Unter Windows ist "claude" oft eine .cmd-Datei, die nur über die Shell startet; leere Argumente müssen dann quotiert werden.
    const finalArgs = isWin ? args.map((a) => (a === '' ? '""' : a)) : args;
    // Ein Node-Skript (z. B. die Test-Attrappe) wird direkt mit Node gestartet, das funktioniert auch unter Windows
    const viaNode = /\.(mjs|cjs|js)$/i.test(CLI);
    const useShell = isWin && !/\.exe$/i.test(CLI);
    const cmd = useShell && /\s/.test(CLI) && !CLI.startsWith('"') ? `"${CLI}"` : CLI; // cmd.exe trennt Pfade mit Leerzeichen sonst auf
    const child = viaNode
      ? spawn(process.execPath, [CLI, ...args], { cwd: workDir, env: { ...env, ELECTRON_RUN_AS_NODE: '1' }, windowsHide: true })
      : spawn(cmd, finalArgs, { cwd: workDir, env, shell: useShell, windowsHide: true });
    let stdout = '', stderr = '';
    const onAbort = () => { clearTimeout(timer); killTree(child); reject(new CliError('Abgebrochen.', 'aborted')); };
    if (signal?.aborted) { queueMicrotask(onAbort); }
    signal?.addEventListener('abort', onAbort, { once: true });
    const timer = setTimeout(() => { killTree(child); reject(new CliError(`Claude Code hat nicht innerhalb von ${Math.round(timeout / 1000)} s geantwortet.`, 'timeout')); }, timeout);
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.on('error', (e: NodeJS.ErrnoException) => {
      clearTimeout(timer);
      reject(new CliError(`Claude-Code-CLI wurde nicht gefunden.`, 'missing', e.code === 'ENOENT' ? `Nicht startbar: ${CLI}` : `${CLI}: ${e.message}`));
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      if (isWin && code !== 0 && /is not recognized|nicht als interner|Pfad nicht finden|cannot find the path|Datei nicht finden|cannot find the file/i.test(stderr)) reject(new CliError('Claude-Code-CLI wurde nicht gefunden.', 'missing', `${CLI}: ${stderr.trim().slice(0, 500)}`));
      else resolve({ code, stdout, stderr });
    });
    child.stdin.on('error', () => {});
    child.stdin.end(stdin);
  });
}

export async function cliVersion(): Promise<string | null> {
  try {
    const r = await run(['--version'], '', 15_000);
    return r.code === 0 ? r.stdout.trim() : null;
  } catch { return null; }
}

/** Fragt `claude auth status` ab (neuere CLI-Versionen); null = unbekannt. */
export async function cliLoggedIn(): Promise<boolean | null> {
  try {
    const r = await run(['auth', 'status'], '', 15_000);
    const m = /"loggedIn"\s*:\s*(true|false)/.exec(r.stdout);
    return m ? m[1] === 'true' : null;
  } catch { return null; }
}

/** Zerlegt eine data:-URL in Medientyp und Base64-Daten (nur PNG, JPEG, WebP, GIF). */
export function parseImage(dataUrl: string): { media_type: string; data: string } | null {
  const m = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  return m ? { media_type: m[1], data: m[2].replace(/\s/g, '') } : null;
}

type CliResult = { result?: string; is_error?: boolean; duration_ms?: number; total_cost_usd?: number; type?: string };

/**
 * Ruft die CLI auf und liefert den Antworttext des Modells.
 * Mit Bild läuft die Eingabe als stream-json (eine Nutzernachricht mit Bild- und Textblock).
 */
export async function askClaude(prompt: string, image?: string, signal?: AbortSignal, opts: { model?: string | null; timeout?: number } = {}): Promise<{ text: string; durationMs?: number; costUsd?: number }> {
  const img = image ? parseImage(image) : null;
  if (image && !img) throw new CliError('Das Bild hat kein unterstütztes Format (PNG, JPEG, WebP, GIF).', 'failed');
  const base = img ? ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose'] : ['-p', '--output-format', 'json'];
  const stdin = img
    ? JSON.stringify({ type: 'user', message: { role: 'user', content: [{ type: 'image', source: { type: 'base64', ...img } }, { type: 'text', text: prompt }] } }) + '\n'
    : prompt;
  const MODEL = opts.model === undefined ? currentModel() : opts.model || undefined;
  const T = opts.timeout ?? TIMEOUT;
  const extra = ['--tools', '', '--no-session-persistence', ...(MODEL ? ['--model', MODEL] : [])];
  let r = await run([...base, ...extra], stdin, T, signal);
  if (r.code !== 0 && /unknown option|unbekannte option/i.test(r.stderr)) r = await run([...base, ...(MODEL ? ['--model', MODEL] : [])], stdin, T, signal); // ältere CLI-Versionen
  let out: CliResult | undefined;
  if (img) {
    // stream-json: eine JSON-Zeile pro Ereignis, das Ergebnis steht in der Zeile mit type "result"
    for (const line of r.stdout.split(/\r?\n/).reverse()) {
      if (!line.trim()) continue;
      try { const j = JSON.parse(line) as CliResult; if (j.type === 'result') { out = j; break; } } catch { /* nächste Zeile */ }
    }
  } else {
    try { out = JSON.parse(r.stdout); } catch { /* unten behandelt */ }
  }
  const msg = out?.result || r.stderr.trim() || r.stdout.trim();
  if (!out || out.is_error || r.code !== 0) {
    const raw = msg.slice(0, 2000) || `Exit-Code ${r.code}`;
    if (/usage limit|rate limit|limit reached|limit will reset|nutzungslimit/i.test(msg)) {
      const t = /\|(\d{10})\b/.exec(msg);
      throw new CliError('Das Nutzungslimit von Claude ist erreicht.', 'limit', raw, t ? Number(t[1]) * 1000 : undefined);
    }
    // Ungültiger oder nicht freigeschalteter Modellname (UX-049), vor „auth“ prüfen: der Text nennt „access“
    if (/selected model|not_found_error|model[^.]{0,40}(not exist|not found|invalid|unknown)|invalid model|unknown model/i.test(msg)) throw new CliError('Das eingestellte Modell ist ungültig oder nicht verfügbar.', 'model', raw);
    if (/auth|log ?in|sign(ed)? in|api key|anmeld/i.test(msg)) throw new CliError('Claude Code ist nicht angemeldet.', 'auth', raw);
    throw new CliError('Claude Code meldet einen Fehler.', 'failed', raw);
  }
  return { text: out.result ?? '', durationMs: out.duration_ms, costUsd: out.total_cost_usd };
}

/** Holt das JSON-Objekt aus dem Antworttext (toleriert Code-Fences und Text drumherum). */
export function extractJson(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf('{'), end = body.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('Die Antwort enthält kein JSON-Objekt.');
  try { return JSON.parse(body.slice(start, end + 1)); }
  catch (e) { throw new Error(`Die Antwort ist kein gültiges JSON: ${(e as Error).message}`); }
}

export interface ConnectionTest { ok: boolean; version: string | null; loggedIn: boolean | null; ms: number | null; model: string | null; error?: string; kind?: CliErrorKind; raw?: string }

/** „Verbindung testen“ (UX-049): Version, Anmeldung und ein kurzer echter Aufruf mit dem gewählten Modell. */
export async function testConnection(model?: string | null): Promise<ConnectionTest> {
  const m = model === undefined ? currentModel() ?? null : model?.trim() || null;
  const version = await cliVersion();
  if (!version) return { ok: false, version: null, loggedIn: null, ms: null, model: m, error: 'Claude-Code-CLI wurde nicht gefunden.', kind: 'missing' };
  const loggedIn = await cliLoggedIn();
  const t = Date.now();
  try {
    const r = await askClaude('Antworte nur mit dem Wort OK.', undefined, undefined, { model: m, timeout: 90_000 });
    return { ok: true, version, loggedIn: loggedIn ?? true, ms: Date.now() - t, model: m, raw: r.text.slice(0, 200) };
  } catch (e) {
    const err = e as CliError;
    return { ok: false, version, loggedIn: err.kind === 'auth' ? false : loggedIn, ms: Date.now() - t, model: m, error: err.message, kind: err.kind, raw: err.raw };
  }
}
