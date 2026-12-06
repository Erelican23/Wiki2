/**
 * Eingabezeile unter dem Modell und Startansicht. Beide teilen sich den Text im Store.
 * Klingt eine Eingabe nach einem neuen Bauteil, fragt ein Hinweis nach (ersetzt den früheren Modusschalter).
 */
import { useEffect, useRef, useState } from 'react';
import templates from '../templates/templates.json';
import { evaluateModel, resultTriangles } from '../core/geometry';
import { defaultValues, type ModelDoc } from '../core/model';
import { Busy, ErrorActions, TechDetails } from './HistoryPanel';
import { Capabilities, QuestionForm } from './Question';
import { LibraryGrid } from './Library';
import { Icon } from './icons';
import { baseName, isDesktop } from './platform';
import * as A from './state/actions';
import { get, set, useApp, type CliStatus } from './state/store';
import { renderThumb } from './thumbs';
import { IconButton } from './ui';
import './styles/prompt.css';

export interface Template { id: string; name: string; description: string; model: ModelDoc }
export const TEMPLATES = templates as unknown as Template[];
const thumbCache = new Map<string, string>();
/** Vorschaubilder der Vorlagen, nacheinander erzeugt, damit die Oberfläche nicht hängt */
export function useTemplateThumbs() {
  const [thumbs, setThumbs] = useState<Record<string, string>>(() => Object.fromEntries(thumbCache));
  useEffect(() => {
    let i = 0; let alive = true;
    const next = () => {
      if (!alive) return;
      const t = TEMPLATES[i++]; if (!t) return;
      if (!thumbCache.has(t.id)) {
        const r = evaluateModel(t.model, defaultValues(t.model));
        if (r.ok) { thumbCache.set(t.id, renderThumb(resultTriangles(r))); setThumbs(Object.fromEntries(thumbCache)); }
      }
      window.setTimeout(next, 0);
    };
    next();
    return () => { alive = false; };
  }, []);
  return thumbs;
}

export const cliReady = (c: CliStatus | null | undefined, online = true) => online && (c === undefined || (!!c?.version && c.loggedIn !== false));
export function cliLabel(c: CliStatus | null | undefined, online = true) {
  if (!online) return 'Keine Internetverbindung';
  if (c === undefined) return 'Prüfe Claude …';
  if (!c) return 'MorphSmith-Dienst antwortet nicht';
  if (!c.version) return 'Claude-CLI nicht gefunden';
  if (c.loggedIn === false) return 'Claude nicht angemeldet';
  return 'Claude bereit';
}

function CliStatusButton() {
  const cli = useApp((s) => s.cli);
  const online = useApp((s) => s.online);
  const running = useApp((s) => s.gen.phase === 'running');
  const ok = cliReady(cli, online) && cli !== undefined;
  const label = ok && running ? 'Claude arbeitet' : cliLabel(cli, online);
  return (
    <button type="button" className={`cli ${cli === undefined && online ? '' : ok ? 'ok' : 'bad'}`} onClick={() => set({ dialog: 'settings' })} data-testid="cli-status"
      title={cli?.version ? `Claude Code ${cli.version}` : undefined}>
      <span className="dot" aria-hidden="true" />{label}
    </button>
  );
}

/** Zeichenzähler ab 3500 Zeichen; über der Grenze ist Senden gesperrt (UX-063) */
function LengthHint({ text }: { text: string }) {
  const n = text.trim().length;
  if (n < 3500) return null;
  return <span className={`len ${n > A.MAX_PROMPT ? 'over' : ''}`} role={n > A.MAX_PROMPT ? 'alert' : undefined} data-testid="prompt-length">{n.toLocaleString('de-DE')} / {A.MAX_PROMPT.toLocaleString('de-DE')}{n > A.MAX_PROMPT ? ' Zeichen, bitte kürzen' : ''}</span>;
}
const tooLong = (t: string) => t.trim().length > A.MAX_PROMPT;
export const notReadyReason = (c: CliStatus | null | undefined, online: boolean) => (cliReady(c, online) ? undefined : `${cliLabel(c, online)}. Maße ändern, Einfügen und Export gehen weiter.`);

function useAutoGrow(value: string, maxRows: number) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    el.style.height = 'auto';
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 20;
    el.style.height = `${Math.min(el.scrollHeight, lh * maxRows + 16)}px`;
  }, [value, maxRows]);
  return ref;
}

function ImageChip() {
  const image = useApp((s) => s.image);
  if (!image) return null;
  return (
    <span className="img-chip"><img src={image.dataUrl} alt="" /><span className="nm">{image.name}</span>
      <IconButton icon="x" size={12} label="Bild entfernen" onClick={A.clearImage} /></span>
  );
}

function NewPartHint() {
  const hint = useApp((s) => s.newPartHint);
  if (!hint) return null;
  return (
    <div className="np-hint" role="alert" data-testid="newpart-hint">
      <Icon name="info" size={14} />
      <span>Das klingt nach einem neuen Bauteil. Das jetzige bleibt in der Bibliothek.</span>
      <button type="button" className="btn small primary" onClick={() => void A.send(hint, { mode: 'new' })} data-testid="newpart-yes">Neues Bauteil anlegen</button>
      <button type="button" className="btn small" onClick={() => void A.send(hint, { mode: 'change' })} data-testid="newpart-no">Als Änderung senden</button>
      <IconButton icon="x" size={12} label="Hinweis schließen" onClick={() => set({ newPartHint: null })} />
    </div>
  );
}

/** Ergebnis, das nicht mehr zum offenen Bauteil oder Stand passt: anbieten statt überschreiben (UX-066) */
export function OfferCard() {
  const offer = useApp((s) => s.offer);
  const docId = useApp((s) => s.docId);
  if (!offer) return null;
  const same = offer.ctx.docId === docId;
  return (
    <div className="np-hint offer" role="status" data-testid="offer">
      <Icon name="spark" size={14} />
      <span>{same ? 'Ergebnis von Claude liegt bereit. Der Stand hat sich in der Wartezeit geändert, deshalb wurde nichts überschrieben.' : `Ergebnis für „${offer.ctx.docTitle}“ liegt bereit. Inzwischen ist ein anderes Bauteil offen.`}</span>
      <button type="button" className="btn small primary" onClick={() => void A.offerAsNew()} data-testid="offer-new">Als neues Bauteil öffnen</button>
      {same && <button type="button" className="btn small" onClick={() => void A.offerApply()} data-testid="offer-apply">Trotzdem anwenden</button>}
      <IconButton icon="x" size={12} label="Ergebnis verwerfen" onClick={A.offerDismiss} />
    </div>
  );
}

/** Gewählte Fläche als Kontext für den nächsten Wunsch, entfernbar (UX-040) */
function SelectionChip() {
  const sel = useApp((s) => s.selection);
  if (!sel) return null;
  return (
    <div className="sel-chip" data-testid="selection">
      <Icon name="target" size={13} /><span>Fläche: {sel.text}</span>
      <span className="small">„hier“ im Text meint diese Fläche</span>
      <IconButton icon="x" size={12} label="Auswahl aufheben" onClick={() => set({ selection: null })} />
    </div>
  );
}

export function PromptStrip() {
  const text = useApp((s) => s.prompt);
  const busy = useApp((s) => !!s.busy);
  const historyOpen = useApp((s) => s.historyOpen);
  const cli = useApp((s) => s.cli);
  const online = useApp((s) => s.online);
  const ta = useAutoGrow(text, 4);
  const blocked = busy || !text.trim() || tooLong(text) || !cliReady(cli, online);
  const go = (mode?: 'new' | 'change') => { if (!blocked) void A.send(text, mode ? { mode } : {}); };
  const placeholder = 'Änderung beschreiben, z. B. „Bohrungen durch Langlöcher ersetzen“';
  // Höhe der Eingabezeile für die Verlauf-Überlagerung, die nie über ihr liegen darf (UX-035)
  const strip = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = strip.current; if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty('--strip-h', `${el.offsetHeight}px`));
    ro.observe(el);
    return () => { ro.disconnect(); document.documentElement.style.removeProperty('--strip-h'); };
  }, []);
  return (
    <section className="prompt" data-testid="prompt" aria-label="Eingabe an Claude" ref={strip}>
      <QuestionForm />
      {/* Bei geschlossenem Verlauf zeigt die Eingabezeile den Fortschritt; der Verlauf öffnet sich nicht von selbst (UX-034) */}
      {busy && !historyOpen && <div className="strip-busy"><Busy compact /></div>}
      <OfferCard />
      <NewPartHint />
      <SelectionChip />
      <div className="prompt-row">
        {!historyOpen && <IconButton icon="history" label="Verlauf einblenden" onClick={A.toggleHistory} side="top" data-testid="history-toggle" />}
        <IconButton icon="image" label="Skizze oder Foto anhängen (auch Einfügen mit Strg+V)" onClick={() => void A.pickImage()} disabled={busy} side="top" />
        <ImageChip />
        <textarea id="prompt-input" ref={ta} rows={1} value={text} disabled={busy} placeholder={placeholder} aria-label="Änderung an Claude"
          onChange={(e) => set({ prompt: e.target.value, newPartHint: null })}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); go(); } }} />
        <LengthHint text={text} />
        <button type="button" className="btn ghost" disabled={blocked} onClick={() => go('new')} title={notReadyReason(cli, online) ?? 'Text als neues Bauteil an Claude schicken'} data-testid="send-new">Neues Bauteil</button>
        <button type="button" className="btn primary" disabled={blocked} onClick={() => go()} title={notReadyReason(cli, online)} data-testid="send"><Icon name="send" />Ändern</button>
        <CliStatusButton />
      </div>
    </section>
  );
}

const EXAMPLES = ['Abstandshalter, 10 mm hoch, Ø 12 mm, Bohrung für M5', 'Winkel 40 × 40 mm, 20 mm breit, 3 mm stark, je zwei Bohrungen M4', 'Kabelhalter für 3 Kabel mit Ø 6 mm zum Anschrauben'];

export function StartScreen() {
  const text = useApp((s) => s.prompt);
  const busy = useApp((s) => !!s.busy);
  const question = useApp((s) => s.question);
  const libraryEmpty = useApp((s) => !s.library?.length);
  const restoring = useApp((s) => s.restoring);
  const cli = useApp((s) => s.cli);
  const online = useApp((s) => s.online);
  const notes = useApp((s) => s.history.entries);
  const thumbs = useTemplateThumbs();
  const ta = useAutoGrow(text, 6);
  useEffect(() => { if (!busy) ta.current?.focus(); }, [busy, ta]);
  const go = () => { if (text.trim() && !tooLong(text) && cliReady(cli, online)) void A.send(text); };
  const lastError = [...notes].reverse().find((e) => e.kind === 'note' && e.level === 'error' && Date.now() - e.time < 10 * 60_000);

  return (
    <div className="start" data-testid="start">
      <div className="start-in">
        <h1>Was soll gedruckt werden?</h1>
        <p className="lead">Bauteil mit den wichtigen Maßen beschreiben. Fehlende Maße fragt Claude nach oder schlägt sie vor.</p>
        <OfferCard />
        {question && <div className="start-q"><QuestionForm variant="start" />{busy && <div className="start-box is-busy"><Busy compact /></div>}</div>}
        {!question && <div className={`start-box ${busy ? 'is-busy' : ''}`}>
          <textarea id="prompt-input" ref={ta} rows={2} value={text} disabled={busy} aria-label="Bauteil beschreiben"
            placeholder="z. B. „U-Halter für ein Netzteil 60 × 30 mm, 3 mm Wand, zum Anschrauben“"
            onChange={(e) => set({ prompt: e.target.value })}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); go(); } }} />
          <div className="start-bar">
            <button type="button" className="btn ghost" onClick={() => void A.pickImage()} disabled={busy}><Icon name="image" />Skizze oder Foto</button>
            <ImageChip />
            <div className="grow" />
            <LengthHint text={text} />
            <CliStatusButton />
            <button type="button" className="btn primary" disabled={busy || !text.trim() || tooLong(text) || !cliReady(cli, online)} title={notReadyReason(cli, online)} onClick={go} data-testid="send"><Icon name="send" />Erstellen</button>
          </div>
          {busy && <Busy compact />}
        </div>}
        {!question && <Capabilities />}
        {lastError && !busy && (
          <div className="start-err" role="alert" data-testid="gen-error"><Icon name="warn" size={14} /><div><b>{lastError.title}</b>
            {lastError.detail && <div>{lastError.detail}</div>}
            <ErrorActions entry={lastError} />
            <TechDetails details={lastError.details} /></div></div>
        )}
        {restoring && <p className="hint" role="status" data-testid="restoring"><span className="spin" /> Letztes Bauteil wird geöffnet …</p>}
        <LibraryGrid />
        {!question && !busy && libraryEmpty && <div className="examples">{EXAMPLES.map((x) => <button key={x} type="button" className="chip" onClick={() => { set({ prompt: x }); ta.current?.focus(); }}>{x}</button>)}</div>}

        <h2 className="start-h">Vorlagen, sofort bearbeitbar</h2>
        <div className="tgrid">
          {TEMPLATES.map((t) => (
            <button key={t.id} type="button" className="tcard" onClick={() => void A.loadTemplate(t)} data-template={t.id}>
              <span className="thumb">{thumbs[t.id] ? <img src={thumbs[t.id]} alt="" /> : <span className="spin" />}</span>
              <b>{t.name}</b>
            </button>
          ))}
        </div>

        <div className="start-cols">
          <div>
            <h2 className="start-h">Datei öffnen oder importieren</h2>
            <div className="start-acts">
              <button type="button" className="btn" onClick={() => void A.open()}><Icon name="folder" />Datei öffnen</button>
              <button type="button" className="btn" onClick={A.pickImport} data-testid="import"><Icon name="down" />STL, 3MF, STEP importieren</button>
            </div>
            <p className="small">Dateien lassen sich auch ins Fenster ziehen. Geöffnete Bauteile kommen in die Bibliothek.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
