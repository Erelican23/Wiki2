/**
 * Linke Spalte „Verlauf“: eine Zeitleiste für alles, was am Bauteil passiert ist.
 * Zustände lassen sich vergleichen und wiederherstellen; Rückfragen von Claude werden hier beantwortet.
 */
import { useEffect, useRef, useState } from 'react';
import * as H from '../core/history';
import { frageOptionen, frageText, type Frage } from '../core/model';
import type { ErrorKind } from './api';
import { errorText } from './errors';
import { Icon } from './icons';
import * as A from './state/actions';
import { get, set, useApp } from './state/store';
import { IconButton } from './ui';

const ICON: Record<H.EntryKind, string> = {
  create: 'spark', ai: 'spark', edit: 'ruler', element: 'plus', remove: 'trash', import: 'down', template: 'template', open: 'folder',
  restore: 'reset', accept: 'check', prompt: 'send', question: 'info', note: 'info', export: 'printer',
};
const time = (t: number) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

export function HistoryPanel() {
  const history = useApp((s) => s.history);
  const busy = useApp((s) => s.busy);
  const question = useApp((s) => s.question);
  const list = useRef<HTMLOListElement>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());
  useEffect(() => { list.current?.scrollTo({ top: 1e6, behavior: 'smooth' }); }, [history.entries.length, !!busy]);

  // Aufeinanderfolgende Maßänderungen zu einer Gruppe zusammenfassen
  const rows: ({ kind: 'one'; i: number } | { kind: 'edits'; from: number; to: number })[] = [];
  history.entries.forEach((e, i) => {
    const last = rows[rows.length - 1];
    if (e.kind === 'edit' && last && ((last.kind === 'edits' && last.to === i - 1) || (last.kind === 'one' && last.i === i - 1 && history.entries[last.i].kind === 'edit'))) {
      if (last.kind === 'one') rows[rows.length - 1] = { kind: 'edits', from: last.i, to: i }; else last.to = i;
    } else rows.push({ kind: 'one', i });
  });
  const expandEdits = (r: { from: number; to: number }) => r.to - r.from < 2 || open.has(history.entries[r.from].id);

  return (
    <aside className="hist" aria-label="Verlauf">
      <div className="ph">
        <h2>Verlauf</h2>
        <span className="meta">{(() => { const n = history.entries.filter((e) => e.snap).length; return `${n} ${n === 1 ? 'Stand' : 'Stände'}`; })()}</span>
        <div className="grow" />
        <IconButton icon="panel" label="Verlauf ausblenden" onClick={A.toggleHistory} side="right" />
      </div>
      <ol className="tl" ref={list} data-testid="history">
        {history.entries.length === 0 && !busy && <li className="empty-small">Hier erscheint jeder Schritt: Erzeugen, Maßänderungen, Elemente, Exporte. Jeder Stand lässt sich zurückholen.</li>}
        {rows.map((r) => {
          if (r.kind === 'one') return <Entry key={history.entries[r.i].id} h={history} i={r.i} activeQuestion={question?.entryId} />;
          const first = history.entries[r.from];
          if (expandEdits(r)) return history.entries.slice(r.from, r.to + 1).map((_, k) => <Entry key={history.entries[r.from + k].id} h={history} i={r.from + k} activeQuestion={question?.entryId} />);
          const n = r.to - r.from + 1;
          const undone = r.from > history.cursor;
          return (
            <li key={first.id} className={`e group ${undone ? 'undone' : ''}`}>
              <span className="e-ic"><Icon name="ruler" size={14} /></span>
              <div className="e-main">
                <button type="button" className="e-title linklike" onClick={() => setOpen((o) => new Set(o).add(first.id))} aria-expanded={false}>{n} Maßänderungen</button>
                <div className="e-detail">{history.entries.slice(r.from, r.to + 1).map((e) => e.title).slice(-3).join(' · ')}</div>
              </div>
              <span className="e-time">{time(history.entries[r.to].time)}</span>
            </li>
          );
        })}
        {busy && <Busy />}
      </ol>
    </aside>
  );
}

function Entry({ h, i, activeQuestion }: { h: H.History; i: number; activeQuestion?: string }) {
  const e = h.entries[i];
  const [more, setMore] = useState(false);
  const isState = !!e.snap;
  const current = i === h.cursor;
  const undone = isState && i > h.cursor;
  const cls = ['e', `k-${e.kind}`, current ? 'current' : '', undone ? 'undone' : '', e.level === 'error' ? 'error' : ''].join(' ');
  const hasPrev = isState && h.entries.slice(0, i).some((x) => x.snap);
  const comparable = e.kind === 'ai' || e.kind === 'element' || e.kind === 'remove';

  return (
    <li className={cls} data-entry={e.kind}>
      {e.prompt && <div className="e-prompt"><span className="who">Du</span>{e.prompt}{e.hadImage && <span className="tag"><Icon name="image" size={12} />Bild</span>}</div>}
      <div className="e-row">
        <span className="e-ic"><Icon name={e.level === 'error' ? 'warn' : ICON[e.kind]} size={14} /></span>
        <div className="e-main">
          <div className="e-title">{e.title}{current && <span className="cur">aktuell</span>}{undone && <span className="cur off">rückgängig gemacht</span>}</div>
          {e.detail && <div className="e-detail">{e.detail}</div>}
          {e.durationMs !== undefined && e.durationMs >= 1000 && <div className="e-detail">{Math.round(e.durationMs / 1000)} s</div>}
        </div>
        <span className="e-time">{time(e.time)}</span>
      </div>
      {e.kind === 'question' && e.questions && <QuestionCard questions={e.questions} hints={e.hints} active={activeQuestion === e.id && !e.answered} />}
      {e.kind !== 'question' && !!e.hints?.length && <ul className="e-hints">{e.hints.map((x, k) => <li key={k}>{x}</li>)}</ul>}
      {!!e.diff?.length && (
        <ul className="diff" data-testid="changes">
          {(more ? e.diff : e.diff.slice(0, 4)).map((d, k) => (
            <li key={k}><span className={`k ${d.kind}`} aria-hidden="true">{{ neu: '+', geaendert: '~', umbenannt: '→', entfernt: '−' }[d.kind]}</span>{d.kind === 'neu' ? 'Neu: ' : d.kind === 'entfernt' ? 'Entfernt: ' : ''}{d.text}</li>
          ))}
          {e.diff.length > 4 && !more && <li><button type="button" className="linklike" onClick={() => setMore(true)}>{e.diff.length - 4} weitere</button></li>}
          {!!e.unchanged && <li className="keep"><span className="k keep" aria-hidden="true">=</span>{e.unchanged} Werte unverändert</li>}
        </ul>
      )}
      {e.kind === 'note' && <ErrorActions entry={e} />}
      <TechDetails details={e.details} />
      {isState && (!current || (hasPrev && comparable)) && (
        <div className="e-acts">
          {!current && <button type="button" className="btn small ghost" onClick={() => void A.restoreEntry(e.id)}><Icon name="reset" size={13} />Zurück zu hier</button>}
          {hasPrev && comparable && !undone && <button type="button" className="btn small ghost" onClick={() => void A.compareEntry(e.id)} data-testid="compare"
            title="Zeigt den Stand vor diesem Schritt halbtransparent über dem jetzigen"><Icon name="compare" size={13} />Vorher zeigen</button>}
        </div>
      )}
    </li>
  );
}

/** Aktionen an einem Fehler- oder Abbruch-Eintrag: erneut senden, Text übernehmen, Einstellungen */
export function ErrorActions({ entry }: { entry: H.HistoryEntry }) {
  const busy = useApp((s) => !!s.busy);
  const isLast = useApp((s) => s.history.entries[s.history.entries.length - 1]?.id === entry.id);
  if (!entry.prompt || !entry.errorKind || !isLast) return null;
  const t = errorText(entry.errorKind as ErrorKind);
  return (
    <div className="e-acts">
      {t.actions.includes('retry') && <button type="button" className="btn small" disabled={busy} onClick={() => A.retryEntry(entry.id)} data-testid="retry"><Icon name="reset" size={13} />Erneut versuchen</button>}
      <button type="button" className="btn small ghost" disabled={busy} onClick={() => A.editEntry(entry.id)}>Text bearbeiten</button>
      {t.actions.includes('settings') && <button type="button" className="btn small ghost" onClick={() => set({ dialog: 'settings' })}><Icon name="gear" size={13} />Einstellungen</button>}
    </div>
  );
}

/** Rohausgaben nur aufklappbar, mit „Kopieren“ für Fehlerberichte */
export function TechDetails({ details }: { details?: string[] }) {
  const [copied, setCopied] = useState(false);
  if (!details?.length) return null;
  const copy = async () => { try { await navigator.clipboard.writeText(details.join('\n')); setCopied(true); window.setTimeout(() => setCopied(false), 1500); } catch { /* Zwischenablage gesperrt */ } };
  return (
    <details className="e-more"><summary>Technische Details</summary>
      <ul>{details.slice(0, 12).map((d, k) => <li key={k}>{d}</li>)}</ul>
      <button type="button" className="btn small ghost" onClick={() => void copy()}>{copied ? 'Kopiert' : 'Kopieren'}</button>
    </details>
  );
}

/** Rückfrage von Claude mit anklickbaren Antworten. Wird im Verlauf und auf der Startansicht gezeigt. */
export function QuestionCard({ questions, hints, active }: { questions: Frage[]; hints?: string[]; active: boolean }) {
  const busy = useApp((s) => !!s.busy);
  const pick = (q: Frage, o: string) => {
    if (questions.length === 1) { void A.send(o); return; }
    const t = get().prompt;
    set({ prompt: `${t}${t ? '; ' : ''}${frageText(q).replace(/\?\s*$/, '')}: ${o}` });
    document.getElementById('prompt-input')?.focus();
  };
  return (
    <div className={`ask ${active ? '' : 'done'}`} data-testid="questions">
      {questions.map((q, k) => (
        <div key={k} className="q">
          <div>{frageText(q)}</div>
          {active && frageOptionen(q).length > 0 && (
            <div className="opts">{frageOptionen(q).map((o) => <button key={o} type="button" className="chip" disabled={busy} onClick={() => pick(q, o)}>{o}</button>)}</div>
          )}
        </div>
      ))}
      {!!hints?.length && <ul className="e-hints">{hints.map((x, k) => <li key={k}>{x}</li>)}</ul>}
      {active && (
        <div className="e-acts">
          <button type="button" className="btn small" disabled={busy} onClick={() => void A.send(get().prompt, { allowSuggestions: true })}>Vorschlagswerte verwenden</button>
          <button type="button" className="btn small ghost" disabled={busy} onClick={A.dismissQuestion}>Verwerfen</button>
        </div>
      )}
      {active && <p className="ask-hint">Oder unten in eigenen Worten antworten.</p>}
    </div>
  );
}

/** Fortschritt einer laufenden Anfrage mit verstrichener Zeit */
export function Busy({ compact = false }: { compact?: boolean }) {
  const busy = useApp((s) => s.busy);
  const [, tick] = useState(0);
  useEffect(() => { const t = window.setInterval(() => tick((x) => x + 1), 1000); return () => window.clearInterval(t); }, []);
  if (!busy) return null;
  const s = Math.max(0, Math.round((Date.now() - busy.startedAt) / 1000));
  const Tag = compact ? 'div' : 'li';
  return (
    <Tag className="e busy" data-testid="progress" aria-live="polite">
      {!compact && <div className="e-prompt"><span className="who">Du</span>{busy.prompt}</div>}
      <div className="e-row">
        <span className="spin" aria-hidden="true" />
        <div className="e-main">
          <div className="e-title">{busy.isChange ? 'Claude ändert das Modell' : 'Claude erstellt das Modell'}</div>
          <div className="e-detail">{s} s{s < 90 ? ', meist 20 bis 90 s' : ', dauert länger als üblich'}</div>
        </div>
        <button type="button" className="btn small ghost" onClick={A.cancelGeneration}><Icon name="stop" size={12} />Abbrechen</button>
      </div>
    </Tag>
  );
}
