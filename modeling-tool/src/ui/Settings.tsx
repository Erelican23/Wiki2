import { useEffect, useState } from 'react';

export interface CliStatus { cli: string; source: string; version: string | null; loggedIn: boolean | null }

const SOURCE: Record<string, string> = { einstellung: 'eigene Einstellung', umgebung: 'Umgebungsvariable CLAUDE_CLI', path: 'Systempfad (PATH)', 'desktop-app': 'Claude-Desktop-App' };

export function SettingsDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [cliPath, setCliPath] = useState('');
  const [model, setModel] = useState('');
  const [status, setStatus] = useState<CliStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const load = async () => {
    const [s, st] = await Promise.all([fetch('/api/settings').then((r) => r.json()), fetch('/api/status').then((r) => r.json())]);
    setCliPath(s.settings.cliPath ?? ''); setModel(s.settings.model ?? ''); setStatus(st);
  };
  useEffect(() => { load(); }, []);
  const save = async (path = cliPath) => {
    setBusy(true);
    await fetch('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cliPath: path, model }) });
    await load(); setBusy(false); onSaved();
  };
  return (
    <div className="modal-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-label="Einstellungen">
        <h2>Einstellungen</h2>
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
        <input className="txt mono" value={cliPath} onChange={(e) => setCliPath(e.target.value)} placeholder="z. B. C:\Users\…\claude.exe" />
        <label className="lbl">Modell (optional, z. B. „opus“ oder „sonnet“; leer = Standard der CLI)</label>
        <input className="txt" value={model} onChange={(e) => setModel(e.target.value)} />
        <p className="hint">Ohne CLI funktionieren Öffnen, Bearbeiten der Maße und STL-Export weiterhin – nur das Erzeugen und konstruktive Ändern per Text braucht Claude.</p>
        <div className="actions">
          <button onClick={() => { setCliPath(''); save(''); }} disabled={busy}>Automatisch erkennen</button>
          <span style={{ flex: 1 }} />
          <button onClick={onClose}>Schließen</button>
          <button className="primary" onClick={() => save()} disabled={busy}>Speichern</button>
        </div>
      </div>
    </div>
  );
}
