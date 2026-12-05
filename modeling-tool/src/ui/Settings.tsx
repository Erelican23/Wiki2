import { useEffect, useState } from 'react';
import { formatGermanNumber, parseGermanNumber } from '../core/expr';
import { getSettings, putSettings, type AppSettings } from './api';
import { Icon } from './icons';
import { desktop, isDesktop } from './platform';

export interface CliStatus { cli: string; source: string; version: string | null; loggedIn: boolean | null }

const SOURCE: Record<string, string> = { einstellung: 'eigene Einstellung', umgebung: 'Umgebungsvariable CLAUDE_CLI', path: 'Systempfad (PATH)', 'desktop-app': 'Claude-Desktop-App' };
const DEF_TOL = { fit: 0.2, loose: 0.4, screw: 0.3, nozzle: 0.4 };

export function SettingsDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [s, setS] = useState<AppSettings>({});
  const [tol, setTol] = useState<Record<keyof typeof DEF_TOL, string>>({ fit: '', loose: '', screw: '', nozzle: '' });
  const [useTol, setUseTol] = useState(false);
  const [status, setStatus] = useState<CliStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const load = async () => {
    const [cfg, st] = await Promise.all([getSettings(), fetch('/api/status').then((r) => r.json())]);
    setS(cfg.settings); setStatus(st);
    const t = cfg.settings.tolerances ?? DEF_TOL;
    setUseTol(!!cfg.settings.tolerances);
    setTol({ fit: formatGermanNumber(t.fit, 2), loose: formatGermanNumber(t.loose, 2), screw: formatGermanNumber(t.screw, 2), nozzle: formatGermanNumber(t.nozzle, 2) });
  };
  useEffect(() => { load(); }, []);
  const tolValues = Object.fromEntries(Object.entries(tol).map(([k, v]) => [k, parseGermanNumber(v)])) as Record<keyof typeof DEF_TOL, number>;
  const tolOk = Object.values(tolValues).every((v) => Number.isFinite(v) && v >= 0 && v < 10);
  const save = async (patch: AppSettings = {}) => {
    setBusy(true);
    await putSettings({ ...s, tolerances: useTol && tolOk ? tolValues : null, ...patch });
    await load(); setBusy(false); onSaved();
  };
  const field = (k: keyof typeof DEF_TOL, label: string) => (
    <label className="tolf"><span>{label}</span><span className="num"><input value={tol[k]} disabled={!useTol} onChange={(e) => setTol({ ...tol, [k]: e.target.value })} inputMode="decimal" /><span>mm</span></span></label>
  );
  return (
    <div className="modal-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-label="Einstellungen" data-testid="settings-dialog">
        <div className="modal-head"><h2>Einstellungen</h2><button className="btn ghost icon" onClick={onClose} aria-label="Schließen"><Icon name="x" /></button></div>
        <h3>Claude-Code-CLI</h3>
        {status && (
          <div className={`cli-box ${status.version && status.loggedIn !== false ? 'ok' : 'bad'}`}>
            <div><b>{status.version ? `Gefunden: ${status.version}` : 'Nicht gefunden oder nicht startbar'}</b></div>
            <div className="mono">{status.cli}</div>
            <div>Quelle: {SOURCE[status.source] ?? status.source}{status.loggedIn === true ? ' · angemeldet' : status.loggedIn === false ? ' · NICHT angemeldet' : ''}</div>
            {status.loggedIn === false && <div className="hint">Zum Anmelden die CLI einmal im Terminal starten und <code>/login</code> ausführen.</div>}
          </div>
        )}
        <label className="lbl">Eigener Pfad zur CLI (leer = automatisch suchen)</label>
        <div className="inrow">
          <input className="txt mono" value={s.cliPath ?? ''} onChange={(e) => setS({ ...s, cliPath: e.target.value })} placeholder="z. B. C:\Users\…\claude.exe" />
          {isDesktop && <button onClick={async () => { const p = await desktop!.pickFile({ filters: [{ name: 'Programm', extensions: ['exe', 'cmd', 'bat'] }] }); if (p) setS({ ...s, cliPath: p }); }}>Durchsuchen …</button>}
          <button onClick={() => save({ cliPath: null })} disabled={busy}>Automatisch</button>
        </div>
        <label className="lbl">Modell (optional, z. B. „opus“ oder „sonnet“; leer = Standard der CLI)</label>
        <input className="txt" value={s.model ?? ''} onChange={(e) => setS({ ...s, model: e.target.value })} />

        <h3>Toleranz-Profil</h3>
        <label className="check-row"><input type="checkbox" checked={useTol} onChange={(e) => setUseTol(e.target.checked)} /> Claude soll diese Werte verwenden, wenn ich kein Spiel angebe</label>
        <div className="tolgrid">
          {field('fit', 'Passung (pro Seite)')}{field('loose', 'Lose Passung (pro Seite)')}{field('screw', 'Schraubenloch-Zugabe')}{field('nozzle', 'Düsendurchmesser')}
        </div>
        {useTol && !tolOk && <div className="hint err">Bitte gültige Zahlen zwischen 0 und 10 eingeben.</div>}
        <p className="hint">Die Düse bestimmt auch die Warnschwelle für dünne Wände im Druckbarkeits-Check (2 × Düse).</p>

        <h3>Slicer</h3>
        <label className="lbl">Programm für „Im Slicer öffnen“ (leer = Standardprogramm für .3mf)</label>
        <div className="inrow">
          <input className="txt mono" value={s.slicerPath ?? ''} onChange={(e) => setS({ ...s, slicerPath: e.target.value })} placeholder="z. B. C:\Program Files\Bambu Studio\bambu-studio.exe" />
          {isDesktop && <button onClick={async () => { const p = await desktop!.detectSlicer(); if (p) setS({ ...s, slicerPath: p }); else alertNone(); }}>Suchen</button>}
          {isDesktop && <button onClick={async () => { const p = await desktop!.pickFile({ filters: [{ name: 'Programm', extensions: ['exe'] }] }); if (p) setS({ ...s, slicerPath: p }); }}>Durchsuchen …</button>}
        </div>
        <p className="hint">Ohne CLI funktionieren Öffnen, Bearbeiten der Maße und Export weiterhin – nur das Erzeugen und Ändern per Text braucht Claude.</p>
        <div className="actions">
          <span style={{ flex: 1 }} />
          <button onClick={onClose}>Abbrechen</button>
          <button className="primary" onClick={async () => { await save(); onClose(); }} disabled={busy || (useTol && !tolOk)}>Speichern</button>
        </div>
      </div>
    </div>
  );
}
function alertNone() { window.dispatchEvent(new CustomEvent('druckteil-toast', { detail: 'Kein Slicer gefunden (Bambu Studio, OrcaSlicer, PrusaSlicer, Cura).' })); }
