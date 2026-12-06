/** Dialoge (Radix: Esc, Fokusfalle, Beschriftung) und die Meldungsleiste. */
import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { formatGermanNumber, parseGermanNumber } from '../core/expr';
import { PRINTERS } from '../core/printers';
import { genLog, getSettings, testConnection, type AppSettings, type ConnectionTest } from './api';
import { Icon } from './icons';
import { desktop, isDesktop } from './platform';
import { TEMPLATES, useTemplateThumbs } from './PromptStrip';
import * as A from './state/actions';
import { get, set, useApp, type CliStatus } from './state/store';
import { IconButton } from './ui';
import './styles/dialogs.css';
import { getZoom, onZoom, setZoom, ZOOM_STEPS } from './zoom';

const fmt = (n: number, d = 1) => formatGermanNumber(n, d);

function Shell({ open, onClose, title, wide, children, testid, desc }: { open: boolean; onClose: () => void; title: string; wide?: boolean; children: ReactNode; testid?: string; desc?: string }) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className={`dialog ${wide ? 'wide' : ''}`} data-testid={testid}>
          {/* Kein Tooltip am Schließen-Knopf: er bekäme beim Öffnen den Fokus, und Esc schlösse dann erst den Tooltip (UX-004) */}
          <div className="dlg-h"><Dialog.Title>{title}</Dialog.Title><Dialog.Close asChild><button type="button" className="ib" aria-label="Schließen"><Icon name="x" size={16} /></button></Dialog.Close></div>
          {desc ? <Dialog.Description className="hint">{desc}</Dialog.Description> : <Dialog.Description className="sr-only">{title}</Dialog.Description>}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Dialogs() {
  const dialog = useApp((s) => s.dialog);
  const pick = useApp((s) => s.pick3mf);
  const big = useApp((s) => s.bigImport);
  const close = () => set({ dialog: null });
  return (
    <>
      {dialog === 'settings' && <SettingsDialog onClose={close} />}
      {dialog === 'templates' && <TemplatesDialog onClose={close} />}
      {dialog === 'shortcuts' && <ShortcutsDialog onClose={close} />}
      {dialog === 'trash' && <TrashDialog onClose={close} />}
      {dialog === 'quit' && (
        <Shell open onClose={() => { close(); desktop?.closeReply?.('wait'); }} title="Claude arbeitet noch" testid="quit-dialog"
          desc="Claude erstellt gerade ein Modell. Beim Beenden wird die Anfrage abgebrochen; das Bauteil selbst ist gesichert.">
          <div className="dlg-f">
            <button type="button" className="btn" onClick={close}>Weiterarbeiten</button>
            <button type="button" className="btn primary" onClick={() => void A.quitNow()} data-testid="quit-now">Trotzdem beenden</button>
          </div>
        </Shell>
      )}
      {big && (
        <Shell open onClose={() => void A.resolveBigImport(null)} title={`„${big.file}“ ist sehr fein`} testid="bigmesh"
          desc={`Das Netz hat ${big.count.toLocaleString('de-DE')} Dreiecke. Ansehen, Skalieren, Drehen und Exportieren gehen damit sofort. Für Bohrungen und Anbauten ist es zu fein; vereinfacht hat es ${big.simple.count.toLocaleString('de-DE')} Dreiecke, kein Punkt wandert weiter als ${fmt(Math.max(0.1, big.simple.deviation), 2)} mm.`}>
          <div className="dlg-f">
            <button type="button" className="btn" onClick={() => void A.resolveBigImport(null)}>Abbrechen</button>
            <button type="button" className="btn" onClick={() => void A.resolveBigImport('full')} data-testid="big-full">Unverändert importieren</button>
            <button type="button" className="btn primary" onClick={() => void A.resolveBigImport('simple')} data-testid="big-simple">Vereinfachen und importieren</button>
          </div>
        </Shell>
      )}
      {pick && (
        <Shell open onClose={() => set({ pick3mf: null })} title={`Objekt aus „${pick.file}“`} testid="pick3mf"
          desc={`Die Datei enthält ${pick.objects.length} Objekte. Eines wählen oder alle zusammen mit ihrer Lage aus dem Slicer übernehmen.`}>
          {pick.warnings.length > 0 && <div className="callout warn"><Icon name="warn" size={14} /><div>{pick.warnings.map((w, i) => <div key={i}>{w}</div>)}</div></div>}
          <div className="pick-list">
            {pick.objects.map((o, i) => (
              <button key={i} type="button" className="pick-row" onClick={() => void A.choose3mf([o], o.name)}>
                <b>{o.name}</b><span>{fmt(o.size[0])} × {fmt(o.size[1])} × {fmt(o.size[2])} mm · {(o.triangles.length / 9).toLocaleString('de-DE')} Dreiecke</span>
              </button>
            ))}
          </div>
          <div className="dlg-f"><button type="button" className="btn primary" onClick={() => void A.choose3mf(pick.objects, pick.file.replace(/\.[^.]+$/, ''))}>Alle zusammen übernehmen</button></div>
        </Shell>
      )}
    </>
  );
}

function TemplatesDialog({ onClose }: { onClose: () => void }) {
  const thumbs = useTemplateThumbs();
  return (
    <Shell open onClose={onClose} title="Vorlagen" wide testid="gallery" desc="Sofort bearbeitbare Startpunkte. Jede Vorlage wird ein neues Bauteil; das aktuelle bleibt in der Bibliothek.">
      <div className="tgrid big">
        {TEMPLATES.map((t) => (
          <button key={t.id} type="button" className="tcard" onClick={() => void A.loadTemplate(t)} data-template={t.id}>
            <span className="thumb">{thumbs[t.id] ? <img src={thumbs[t.id]} alt="" /> : <span className="spin" />}</span>
            <b>{t.name}</b><span className="small">{t.description}</span>
          </button>
        ))}
      </div>
    </Shell>
  );
}

function TrashDialog({ onClose }: { onClose: () => void }) {
  const trash = useApp((s) => s.trash);
  useEffect(() => { void A.refreshTrash(); }, []);
  const when = (t: number) => new Date(t).toLocaleString('de-DE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <Shell open onClose={onClose} title="Papierkorb" testid="trash-dialog" desc="Gelöschte Bauteile bleiben 30 Tage hier und lassen sich wiederherstellen.">
      {trash === null ? <p className="hint"><span className="spin" /> Lade …</p> : trash.length === 0 ? <p className="hint">Der Papierkorb ist leer.</p> : (
        <div className="pick-list">
          {trash.map((c) => (
            <div key={c.id} className="pick-row trash-row">
              <b>{c.title}</b><span>gelöscht {when(c.deletedAt ?? c.time)}</span>
              <button type="button" className="btn small" onClick={() => void A.restoreFromTrash(c.id)} data-testid="trash-restore">Wiederherstellen</button>
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}

// Gruppiert, Beschreibung links, Taste rechts (UX-057)
const KEYS: [string, [string, string][]][] = [
  ['Datei', [['Neues Bauteil', 'Strg+N'], ['Datei öffnen', 'Strg+O'], ['Verknüpfte Datei aktualisieren bzw. als Datei exportieren', 'Strg+S'], ['Als Datei exportieren', 'Strg+Umschalt+S'], ['An den Slicer bzw. 3MF speichern', 'Strg+E'], ['STL speichern', 'Strg+Umschalt+E']]],
  ['Bearbeiten', [['Rückgängig / Wiederholen', 'Strg+Z / Strg+Y'], ['Maß um einen Schritt ändern', '↑ / ↓'], ['× 10 Schritte', 'Umschalt+↑ / Bild auf'], ['× 0,1 Schritt', 'Strg+↑ / ↓'], ['Kleinster / größter Wert', 'Pos1 / Ende'], ['Eingabe verwerfen', 'Esc']]],
  ['Werkzeuge', [['Drehen', 'V'], ['Einfügen', 'I'], ['Messen', 'M'], ['Schnitt', 'S'], ['Werkzeug beenden', 'Esc']]],
  ['Ansicht', [['Iso, Oben, Vorne, Seite', '1 bis 4'], ['Einpassen', 'F'], ['Drehen um 15° (fokussierte Ansicht)', 'Pfeiltasten'], ['Verschieben', 'Umschalt+Pfeil'], ['Zoomen', '+ / −'], ['Oberfläche größer / kleiner / 100 %', 'Strg + Plus / Minus / 0']]],
  ['Eingabe', [['Senden', 'Enter'], ['Neue Zeile', 'Umschalt+Enter'], ['Bild einfügen', 'Strg+V'], ['Diese Übersicht', '?']]],
];
function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  return (
    <Shell open onClose={onClose} title="Tastenkürzel" testid="shortcuts">
      <div className="keys">
        {KEYS.map(([g, list]) => (
          <section key={g}><h3>{g}</h3>
            <dl>{list.map(([l, k]) => <div key={l}><dt>{l}</dt><dd><kbd>{k}</kbd></dd></div>)}</dl>
          </section>
        ))}
      </div>
    </Shell>
  );
}

const SOURCE: Record<string, string> = { einstellung: 'eigene Einstellung', umgebung: 'Umgebungsvariable CLAUDE_CLI', path: 'Systempfad (PATH)', 'desktop-app': 'Claude-Desktop-App' };
const DEF_TOL = { fit: 0.2, loose: 0.4, screw: 0.3, nozzle: 0.4 };
type TolKey = keyof typeof DEF_TOL;

function SettingsDialog({ onClose }: { onClose: () => void }) {
  // Sofort mit den bekannten Werten aus dem Store füllen; der Abruf danach überschreibt nichts, was schon geändert wurde
  const known = get().settings;
  const tolOf = (t: NonNullable<AppSettings['tolerances']> | null | undefined) => { const x = t ?? DEF_TOL; return { fit: fmt(x.fit, 2), loose: fmt(x.loose, 2), screw: fmt(x.screw, 2), nozzle: fmt(x.nozzle, 2) }; };
  const [s, setS] = useState<AppSettings>(known);
  const [tol, setTol] = useState<Record<TolKey, string>>(() => tolOf(known.tolerances));
  const [useTol, setUseTol] = useState(!!known.tolerances);
  const cliKnown = get().cli;
  const [status, setStatus] = useState<CliStatus | null | 'loading'>(cliKnown === undefined ? 'loading' : cliKnown);
  const [busy, setBusy] = useState(false);
  const [slicerMsg, setSlicerMsg] = useState<string | null>(null);
  const touched = useRef(false);
  const loadStatus = async () => { setStatus(await fetch('/api/status').then((r) => (r.ok ? r.json() : null)).catch(() => null)); };
  useEffect(() => {
    void loadStatus();
    void getSettings().then((cfg) => {
      if (touched.current) return;
      setS(cfg.settings); setUseTol(!!cfg.settings.tolerances); setTol(tolOf(cfg.settings.tolerances));
    }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const tolValues = Object.fromEntries(Object.entries(tol).map(([k, v]) => [k, parseGermanNumber(v)])) as Record<TolKey, number>;
  const tolOk = Object.values(tolValues).every((v) => Number.isFinite(v) && v >= 0 && v < 10);
  const save = async (patch: AppSettings = {}) => {
    setBusy(true);
    try {
      const tv = s.printer ? { ...tolValues, nozzle: s.printer.nozzle } : tolValues; // eine Quelle für die Düse
      const next = { ...s, tolerances: useTol && tolOk ? tv : null, ...patch }; setS(next); await A.saveSettings(next);
    } finally { setBusy(false); }
  };
  const field = (k: TolKey, label: string) => (
    <label className="tolf"><span>{label}</span><span className="num"><input value={tol[k]} disabled={!useTol} onChange={(e) => { touched.current = true; setTol({ ...tol, [k]: e.target.value }); }} inputMode="decimal" /><span className="unit">mm</span></span></label>
  );
  const ok = typeof status === 'object' && !!status?.version && status.loggedIn !== false;
  const cancel = () => { A.applyTheme(); onClose(); };
  return (
    <Shell open onClose={cancel} title="Einstellungen" testid="settings-dialog">
      <div className="dlg-body">
        <h3>Darstellung</h3>
        <div className="seg" role="radiogroup" aria-label="Farbschema">
          {([[null, 'Wie System'], ['hell', 'Hell'], ['dunkel', 'Dunkel']] as const).map(([v, l]) => (
            <button key={l} type="button" role="radio" aria-checked={(s.theme ?? null) === v} className={(s.theme ?? null) === v ? 'on' : ''} onClick={() => { touched.current = true; setS({ ...s, theme: v }); A.applyTheme({ ...s, theme: v }); }}>{l}</button>
          ))}
        </div>
        <UiZoomSetting />

        <h3>Claude</h3>
        {status === 'loading' ? <p className="hint"><span className="spin" /> Prüfe Claude …</p> : status === null ? <p className="hint">Lokaler Dienst nicht erreichbar.</p> : (
          <div className={`callout ${ok ? 'ok' : 'warn'}`}>
            <Icon name={ok ? 'check' : 'warn'} size={14} />
            <div>
              <b>{status.version ? (status.loggedIn === false ? 'Gefunden, aber nicht angemeldet' : 'Bereit') : 'Claude-CLI nicht gefunden oder nicht startbar'}</b>
              {status.loggedIn === false && <div>Claude-Desktop-App öffnen und anmelden, dann „Verbindung testen“.</div>}
              <details><summary>Details</summary><div className="mono">{status.cli}</div><div>{status.version ?? 'keine Version'} · Quelle: {SOURCE[status.source] ?? status.source}</div></details>
            </div>
          </div>
        )}
        <label className="lbl" htmlFor="set-cli">Eigener Pfad zur CLI <span className="small">leer = automatisch suchen</span></label>
        <div className="inrow">
          <input id="set-cli" className="txt mono" value={s.cliPath ?? ''} onChange={(e) => { touched.current = true; setS({ ...s, cliPath: e.target.value }); }} placeholder="z. B. C:\Users\…\claude.exe" />
          {isDesktop && <button type="button" className="btn" onClick={async () => { const p = await desktop!.pickFile({ filters: [{ name: 'Programm', extensions: ['exe', 'cmd', 'bat'] }] }); if (p) { touched.current = true; setS({ ...s, cliPath: p }); } }}>Durchsuchen</button>}
          <button type="button" className="btn" onClick={async () => { touched.current = true; await save({ cliPath: null }); void loadStatus(); }} disabled={busy}>Automatisch</button>
        </div>
        <ModelSetting value={s.model ?? ''} onChange={(m) => { touched.current = true; setS({ ...s, model: m }); }} />

        <h3>Protokoll</h3>
        <GenLogSetting logPrompts={!!s.logPrompts} onChange={(v) => { touched.current = true; setS({ ...s, logPrompts: v }); }} />

        <h3>Drucker</h3>
        <PrinterSetting value={s.printer ?? null} onChange={(p) => { touched.current = true; setS({ ...s, printer: p }); }} />

        <h3>Toleranzen</h3>
        <label className="check-row"><input type="checkbox" checked={useTol} onChange={(e) => { touched.current = true; setUseTol(e.target.checked); }} />Claude nutzt diese Werte, wenn ich kein Spiel angebe</label>
        <div className="tolgrid">{field('fit', 'Passung pro Seite')}{field('loose', 'Lose Passung pro Seite')}{field('screw', 'Zugabe Schraubenloch')}{!s.printer && field('nozzle', 'Düsendurchmesser')}</div>
        {useTol && !tolOk && <p className="hint err" role="alert">Bitte Zahlen zwischen 0 und 10 eingeben.</p>}
        <p className="hint">{s.printer ? 'Die Düse kommt aus dem Drucker. ' : ''}Die Zugabe gilt für Bohrungen von Claude und beim Einfügen gleich. Die Düse bestimmt die Warnschwelle für dünne Wände (2 × Düse).</p>

        {isDesktop && (
          <>
            <h3>Slicer</h3>
            <label className="lbl" htmlFor="set-slicer">Programm für „An Slicer“ <span className="small">leer = Standardprogramm für .3mf</span></label>
            <div className="inrow">
              <input id="set-slicer" className="txt mono" value={s.slicerPath ?? ''} onChange={(e) => { touched.current = true; setS({ ...s, slicerPath: e.target.value }); }} placeholder="z. B. C:\Program Files\Bambu Studio\bambu-studio.exe" />
              <button type="button" className="btn" onClick={async () => { const p = await desktop!.detectSlicer(); if (p) { touched.current = true; setS({ ...s, slicerPath: p }); setSlicerMsg(null); } else setSlicerMsg('Kein Slicer gefunden (Bambu Studio, OrcaSlicer, PrusaSlicer, Cura).'); }}>Suchen</button>
              <button type="button" className="btn" onClick={async () => { const p = await desktop!.pickFile({ filters: [{ name: 'Programm', extensions: ['exe'] }] }); if (p) { touched.current = true; setS({ ...s, slicerPath: p }); } }}>Durchsuchen</button>
            </div>
            {slicerMsg && <p className="hint">{slicerMsg}</p>}
          </>
        )}
        <p className="hint">Ohne Claude funktionieren Öffnen, Maße ändern, Einfügen und Export weiterhin.</p>
      </div>
      <div className="dlg-f">
        <button type="button" className="btn" onClick={cancel}>Abbrechen</button>
        <button type="button" className="btn primary" onClick={async () => { await save(); onClose(); A.notify('Einstellungen gespeichert.', 'ok', { kind: 'settings' }); }} disabled={busy || (useTol && !tolOk)}>Speichern</button>
      </div>
    </Shell>
  );
}

/** Drucker mit Druckraum und Düse (UX-008) */
function PrinterSetting({ value, onChange }: { value: AppSettings['printer'] | null; onChange: (p: AppSettings['printer'] | null) => void }) {
  const sel = value ? (PRINTERS.some((p) => p.id === value.id) ? value.id : 'eigen') : '';
  const nozzle = value?.nozzle ?? 0.4;
  const setBed = (i: number, t: string) => { if (!value) return; const n = parseGermanNumber(t); if (!(n > 0)) return; const bed = [...value.bed] as [number, number, number]; bed[i] = n; onChange({ ...value, bed }); };
  return (
    <>
      <div className="inrow">
        <select className="txt" aria-label="Drucker" value={sel} data-testid="printer-select" onChange={(e) => {
          const v = e.target.value;
          if (!v) onChange(null);
          else if (v === 'eigen') onChange({ id: 'eigen', bed: value?.bed ?? [220, 220, 250], nozzle });
          else onChange({ id: v, bed: PRINTERS.find((p) => p.id === v)!.bed, nozzle });
        }}>
          <option value="">Kein Drucker gewählt</option>
          {PRINTERS.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.bed.join(' × ')} mm</option>)}
          <option value="eigen">Eigener Drucker …</option>
        </select>
        {value && (
          <select className="txt" aria-label="Düse" value={String(nozzle)} onChange={(e) => onChange({ ...value, nozzle: Number(e.target.value) })} data-testid="printer-nozzle">
            {[0.2, 0.4, 0.6, 0.8].map((n) => <option key={n} value={n}>Düse {n.toLocaleString('de-DE')} mm</option>)}
          </select>
        )}
      </div>
      {value?.id === 'eigen' && (
        <div className="tolgrid">{(['Breite X', 'Tiefe Y', 'Höhe Z'] as const).map((l, i) => (
          <label key={l} className="tolf"><span>{l}</span><span className="num"><input defaultValue={fmt(value.bed[i], 0)} inputMode="decimal" onChange={(e) => setBed(i, e.target.value)} /><span className="unit">mm</span></span></label>
        ))}</div>
      )}
      <p className="hint">{value ? 'Die Modellansicht zeigt die Druckplatte in echter Größe; die Prüfung meldet, wenn ein Bauteil nicht in den Druckraum passt.' : 'Mit einem Drucker zeigt die Modellansicht die echte Plattengröße und prüft, ob das Bauteil hineinpasst.'}</p>
    </>
  );
}

const MODELS: [string, string][] = [['', 'Standard der CLI'], ['opus', 'Opus'], ['sonnet', 'Sonnet'], ['haiku', 'Haiku']];

/** Modellauswahl mit „Verbindung testen“ (UX-049): ein ungültiger Name fällt hier auf, nicht erst beim Erzeugen */
function ModelSetting({ value, onChange }: { value: string; onChange: (m: string) => void }) {
  const preset = MODELS.some(([v]) => v === value);
  const [custom, setCustom] = useState(!preset);
  const [test, setTest] = useState<ConnectionTest | 'running' | null>(null);
  const run = async () => { setTest('running'); setTest(await testConnection(value.trim() || null)); };
  return (
    <>
      <label className="lbl" htmlFor="set-model-sel">KI-Modell</label>
      <div className="inrow">
        <select id="set-model-sel" className="txt" value={custom ? '*' : value} data-testid="model-select"
          onChange={(e) => { setTest(null); if (e.target.value === '*') { setCustom(true); } else { setCustom(false); onChange(e.target.value); } }}>
          {MODELS.map(([v, l]) => <option key={l} value={v}>{l}</option>)}
          <option value="*">Eigener Wert …</option>
        </select>
        {custom && <input id="set-model" className="txt mono" aria-label="Eigener Modellname" placeholder="z. B. claude-sonnet-5-5" value={value} onChange={(e) => { setTest(null); onChange(e.target.value); }} data-testid="model-custom" />}
      </div>
      <div className="set-test">
        <button type="button" className="btn small" onClick={() => void run()} disabled={test === 'running'} data-testid="cli-test">{test === 'running' ? <><span className="spin" /> Teste …</> : 'Verbindung testen'}</button>
        {test && test !== 'running' && (
          <span className={`res ${test.ok ? 'ok' : 'bad'}`} role="status" data-testid="cli-test-result">
            {test.ok
              ? `Verbunden: ${test.model ?? 'Standardmodell'} antwortet in ${((test.ms ?? 0) / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} s · CLI ${test.version?.split(' ')[0] ?? '?'}${test.loggedIn === false ? ' · nicht angemeldet' : ''}`
              : `${test.error ?? 'Fehlgeschlagen.'}${test.kind === 'model' ? ' Anderes Modell wählen.' : ''}`}
          </span>
        )}
      </div>
      <p className="hint">Der Test startet einen kurzen Aufruf mit dem gewählten Modell (wenige Sekunden). Gespeichert wird erst mit „Speichern“.</p>
    </>
  );
}

/** Generierungsprotokoll (UX-050): letzte Einträge und Ablageort */
function GenLogSetting({ logPrompts, onChange }: { logPrompts: boolean; onChange: (v: boolean) => void }) {
  const [log, setLog] = useState<Awaited<ReturnType<typeof genLog>> | 'closed'>('closed');
  const STATUS: Record<string, string> = { ok: 'erstellt', rueckfrage: 'Rückfrage', fehler: 'Fehler', abgebrochen: 'abgebrochen' };
  return (
    <>
      <p className="hint">Jede Anfrage an Claude wird mit Zeit, Dauer, Versuchen und Ergebnis lokal protokolliert, ohne den Text.</p>
      <label className="check-row"><input type="checkbox" checked={logPrompts} onChange={(e) => onChange(e.target.checked)} />Auch den Text meiner Anfragen protokollieren</label>
      <div className="set-test">
        <button type="button" className="btn small" data-testid="genlog-open" onClick={async () => {
          const l = await genLog();
          if (l && isDesktop) { const err = await desktop!.openPath(l.path); if (!err) return; }
          setLog(l);
        }}>Protokoll öffnen</button>
      </div>
      {log !== 'closed' && (
        log === null ? <p className="hint">Protokoll nicht lesbar.</p> : (
          <div className="genlog" data-testid="genlog">
            <div className="small mono">{log.path}</div>
            {!log.lines.length ? <p className="hint">Noch keine Anfragen.</p> : (
              <table><thead><tr><th>Zeit</th><th>Art</th><th>Ergebnis</th><th>Dauer</th><th>Versuche</th></tr></thead>
                <tbody>{log.lines.slice(-12).reverse().map((l, i) => (
                  <tr key={i}><td>{new Date(l.time).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}</td><td>{({ neu: 'Neu', aenderung: 'Änderung', antwort: 'Antwort' } as Record<string, string>)[l.mode] ?? l.mode}</td>
                    <td>{STATUS[l.status] ?? l.status}{l.kind ? ` (${l.kind})` : ''}</td><td>{(l.durationMs / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} s</td><td>{l.attempts}</td></tr>
                ))}</tbody></table>
            )}
          </div>
        )
      )}
    </>
  );
}

/** Meldungsstapel unten links im Modellbereich, über der Eingabezeile (UX-027) */
export function NoticeBar() {
  const list = useApp((s) => s.notices);
  if (!list.length) return null;
  return (
    <div className="notices">
      {list.map((n) => (
        <div key={n.id} className={`notice ${n.level}`} role={n.level === 'error' ? 'alert' : 'status'} data-testid="notice"
          onMouseEnter={() => A.pauseNotice(n.id)} onMouseLeave={() => A.resumeNotice(n.id)} onFocus={() => A.pauseNotice(n.id)} onBlur={() => A.resumeNotice(n.id)}>
          <Icon name={n.level === 'error' ? 'warn' : n.level === 'ok' ? 'check' : 'info'} size={14} />
          <div className="n-main">
            <span>{n.text}</span>
            {!!n.details?.length && <details><summary>Details</summary><ul>{n.details.slice(0, 8).map((d, i) => <li key={i}>{d}</li>)}</ul></details>}
          </div>
          {n.action && <button type="button" className="btn small" onClick={() => { n.action!.run(); A.dismissNotice(n.id); }}>{n.action.label}</button>}
          <IconButton icon="x" size={12} label="Meldung schließen" onClick={() => A.dismissNotice(n.id)} side="top" />
        </div>
      ))}
    </div>
  );
}

/** Größe der Oberfläche (UX-009): wirkt sofort, wie Strg+Plus/Minus */
function UiZoomSetting() {
  const [z, setZ] = useState(getZoom());
  useEffect(() => onZoom(setZ), []);
  return (
    <div className="inrow" style={{ marginTop: 8 }}>
      <label className="lbl" htmlFor="ui-zoom">Größe der Oberfläche</label>
      <select id="ui-zoom" className="txt" data-testid="ui-zoom" value={String(z)} onChange={(e) => setZoom(Number(e.target.value))} style={{ width: 'auto' }}>
        {ZOOM_STEPS.map((v) => <option key={v} value={String(v)}>{Math.round(v * 100)} %</option>)}
      </select>
      <span className="small">Auch per Strg + Plus / Minus, Strg + 0 setzt zurück. Mausrad und Touchpad zoomen nur das Modell.</span>
    </div>
  );
}

