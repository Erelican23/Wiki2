import { useEffect, useRef, useState } from 'react';
import type { DiffEntry } from '../core/diff';
import { frageOptionen, frageText, type Frage } from '../core/model';
import { Icon } from './icons';

export type ChatEntry =
  | { id: string; role: 'user'; text: string; image?: string }
  | { id: string; role: 'assistant'; kind: 'model'; title: string; durationMs?: number; params: number; suggestions: number; bodies: number; hints: string[]; diff?: DiffEntry[]; unchanged?: number; snapshot?: number; isNew: boolean }
  | { id: string; role: 'assistant'; kind: 'question'; questions: Frage[]; hints: string[]; answered?: boolean }
  | { id: string; role: 'assistant'; kind: 'error'; title: string; details: string[] }
  | { id: string; role: 'assistant'; kind: 'info'; text: string };

interface Props {
  chat: ChatEntry[];
  busy: boolean;
  busyStep: number;
  hasModel: boolean;
  mode: 'aendern' | 'neu';
  pendingQuestion: boolean;
  cliOk: boolean;
  image: { name: string; dataUrl: string } | null;
  examples: string[];
  onMode: (m: 'aendern' | 'neu') => void;
  onSend: (text: string, opts?: { allowSuggestions?: boolean }) => void;
  onCancel: () => void;
  onUndoTo: (snapshot: number) => void;
  onCompare: (snapshot: number) => void;
  onPickImage: () => void;
  onClearImage: () => void;
  onDismissQuestion: () => void;
  onOpenSettings: () => void;
}

const STEPS = ['Anfrage gesendet', 'Claude erzeugt die Modellbeschreibung', 'Prüfen und berechnen'];

export function Assistant(p: Props) {
  const [text, setText] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const ta = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { list.current?.scrollTo({ top: 1e6, behavior: 'smooth' }); }, [p.chat.length, p.busy]);
  const send = (t = text, opts?: { allowSuggestions?: boolean }) => {
    if (!t.trim() && !opts?.allowSuggestions) return;
    p.onSend(t.trim(), opts);
    setText('');
  };
  const lastQuestion = [...p.chat].reverse().find((c) => c.role === 'assistant' && c.kind === 'question' && !c.answered);
  const placeholder = p.pendingQuestion ? 'Antwort auf die Rückfrage …'
    : p.hasModel && p.mode === 'aendern' ? 'Änderung beschreiben, z. B. „Ersetze die Bohrungen durch Langlöcher“ …'
      : 'Bauteil beschreiben, z. B. „Abstandshalter, 10 mm hoch, Außendurchmesser 12 mm, Bohrung für M5“ …';

  return (
    <aside className="panel left">
      <div className="ph"><h2>Assistent</h2></div>
      <div className="chat" ref={list} data-testid="chat">
        {p.chat.length === 0 && (
          <div className="welcome">
            <Icon name="spark" size={22} />
            <b>Was möchtest du drucken?</b>
            <p>Beschreibe das Bauteil mit den wichtigen Maßen. Fehlende Maße fragt Claude nach oder schlägt sie vor. Alternativ: Vorlage wählen oder Projekt öffnen.</p>
          </div>
        )}
        {p.chat.map((c) => {
          if (c.role === 'user') return <div key={c.id} className="msg-u">{c.image && <img src={c.image} alt="" className="msg-img" />}{c.text}</div>;
          if (c.kind === 'info') return <div key={c.id} className="msg-info">{c.text}</div>;
          if (c.kind === 'error') return (
            <div key={c.id} className="msg-a err" data-testid="gen-error">
              <div className="head"><Icon name="warn" />{c.title}</div>
              {c.details.length > 0 && <ul className="plain">{c.details.slice(0, 8).map((d, i) => <li key={i}>{d}</li>)}</ul>}
            </div>
          );
          if (c.kind === 'question') return (
            <div key={c.id} className={`msg-a ask ${c.answered ? 'done' : ''}`} data-testid="questions">
              <div className="head"><Icon name="warn" />Rückfrage</div>
              {c.questions.map((q, i) => (
                <div key={i} className="q">
                  <div>{frageText(q)}</div>
                  {!c.answered && frageOptionen(q).length > 0 && (
                    <div className="opts">
                      {frageOptionen(q).map((o) => (
                        <button key={o} onClick={() => (c.questions.length === 1 ? send(o) : setText((t) => `${t}${t ? '; ' : ''}${frageText(q)} ${o}`))}>{o}</button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {!c.answered && (
                <div className="acts">
                  <button onClick={() => send(text || 'Bitte fehlende Maße als Vorschlagswerte ergänzen.', { allowSuggestions: true })} disabled={p.busy}>Vorschlagswerte verwenden</button>
                  <button onClick={p.onDismissQuestion} disabled={p.busy}>Verwerfen</button>
                </div>
              )}
            </div>
          );
          return (
            <div key={c.id} className="msg-a">
              <div className="head"><Icon name="spark" className="accent" />{c.title}{c.durationMs && <span className="t">{Math.round(c.durationMs / 1000)} s</span>}</div>
              {c.hints.map((h, i) => <div key={i} className="hint">{h}</div>)}
              {c.isNew && (
                <div className="chips">
                  <span className="chip">{c.params} Parameter</span>
                  {c.suggestions > 0 && <span className="chip sugg">{c.suggestions} Vorschläge</span>}
                  <span className={`chip ${c.bodies === 1 ? '' : 'warn'}`}>{c.bodies === 1 ? '1 Körper ✓' : `${c.bodies} Körper`}</span>
                </div>
              )}
              {c.diff && (
                <ul className="diff" data-testid="changes">
                  {c.diff.map((d, i) => (
                    <li key={i}><span className={`k ${d.kind}`}>{{ neu: '+', geaendert: '~', umbenannt: '→', entfernt: '−' }[d.kind]}</span>{d.kind === 'neu' ? 'Neu: ' : d.kind === 'entfernt' ? 'Entfernt: ' : ''}{d.text}</li>
                  ))}
                  {!!c.unchanged && <li><span className="k keep">=</span><span className="keep">{c.unchanged} Werte unverändert</span></li>}
                </ul>
              )}
              {c.snapshot !== undefined && (
                <div className="acts">
                  <button onClick={() => p.onUndoTo(c.snapshot!)}>Rückgängig</button>
                  {!c.isNew && <button onClick={() => p.onCompare(c.snapshot!)}>Vorher/Nachher</button>}
                </div>
              )}
            </div>
          );
        })}
        {p.busy && (
          <div className="progress" data-testid="progress">
            <b>Claude arbeitet …</b>
            <div className="steps">
              {STEPS.map((s, i) => (
                <div key={s} className={`step ${i < p.busyStep ? 'done' : i === p.busyStep ? 'run' : ''}`}>
                  {i < p.busyStep ? <Icon name="check" /> : i === p.busyStep ? <span className="spin" /> : <Icon name="clock" />}{s}
                </div>
              ))}
            </div>
            <div className="acts"><button onClick={p.onCancel}><Icon name="stop" size={12} />Abbrechen</button></div>
          </div>
        )}
      </div>
      <div className="composer">
        {!p.cliOk && (
          <button className="cli-warn" onClick={p.onOpenSettings}><Icon name="warn" />Claude-CLI nicht bereit – Maße bearbeiten geht trotzdem. Einstellungen öffnen</button>
        )}
        {p.hasModel && !p.pendingQuestion && (
          <div className="seg" role="tablist">
            <button className={p.mode === 'aendern' ? 'on' : ''} onClick={() => p.onMode('aendern')}>Modell ändern</button>
            <button className={p.mode === 'neu' ? 'on' : ''} onClick={() => p.onMode('neu')}>Neues Bauteil</button>
          </div>
        )}
        {p.image && (
          <div className="img-chip"><img src={p.image.dataUrl} alt="" /><span>{p.image.name}</span><button onClick={p.onClearImage} title="Bild entfernen"><Icon name="x" size={12} /></button></div>
        )}
        <div className="box">
          <textarea ref={ta} value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} rows={3} disabled={p.busy}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } }} />
          <div className="bar">
            <button className="btn ghost icon sm" title="Foto oder Skizze anhängen" onClick={p.onPickImage} disabled={p.busy}><Icon name="image" /></button>
            <span className="hint">Strg + Enter</span>
            <button className="send" onClick={() => send()} disabled={p.busy || !text.trim()}>
              <Icon name="send" />{p.pendingQuestion || lastQuestion ? 'Antworten' : p.hasModel && p.mode === 'aendern' ? 'Ändern' : 'Erstellen'}
            </button>
          </div>
        </div>
        {!p.busy && p.examples.length > 0 && (
          <div className="examples">{p.examples.map((x) => <button key={x} onClick={() => { setText(x); ta.current?.focus(); }}>{x}</button>)}</div>
        )}
      </div>
    </aside>
  );
}
