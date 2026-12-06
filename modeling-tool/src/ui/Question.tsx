/**
 * Rückfrage als Formular (UX-005): pro Frage ein Feld mit Vorschlägen. Blockiert nichts: Die Eingabezeile ändert
 * weiter das aktuelle Bauteil. Sichtbar über der Eingabezeile bzw. auf der Startansicht, unabhängig vom Verlauf.
 */
import * as Popover from '@radix-ui/react-popover';
import { frageOptionen, frageText } from '../core/model';
import { Icon } from './icons';
import * as A from './state/actions';
import { useApp } from './state/store';
import { cliReady, notReadyReason } from './PromptStrip';
import './styles/question.css';

export function QuestionForm({ variant = 'strip' }: { variant?: 'strip' | 'start' }) {
  const q = useApp((s) => s.question);
  const answers = useApp((s) => s.qAnswers);
  const running = useApp((s) => s.gen.phase === 'running');
  const cli = useApp((s) => s.cli);
  const online = useApp((s) => s.online);
  if (!q) return null;
  const ready = cliReady(cli, online);
  const filled = q.questions.some((_, i) => answers[i]?.trim());
  const why = notReadyReason(cli, online) ?? (running ? 'Erst nach der laufenden Anfrage' : undefined);
  return (
    <form className={`qform qform-${variant}`} data-testid="qform" aria-label="Rückfrage von Claude"
      onSubmit={(e) => { e.preventDefault(); if (filled && ready && !running) void A.send('', { answer: true }); }}>
      <div className="qform-h"><Icon name="info" size={14} /><b>Claude fragt nach{q.base === 'change' ? ' zur Änderung' : ' zum neuen Bauteil'}</b>
        <span className="small">„{q.originalPrompt.length > 70 ? `${q.originalPrompt.slice(0, 69)}…` : q.originalPrompt}“</span></div>
      {q.questions.map((f, i) => {
        const id = `qf-${i}`;
        return (
          <div key={i} className="qf">
            <label htmlFor={id}>{frageText(f)}</label>
            <div className="qf-row">
              {frageOptionen(f).map((o) => (
                <button key={o} type="button" className={`chip ${answers[i] === o ? 'on' : ''}`} aria-pressed={answers[i] === o} onClick={() => A.setAnswer(i, answers[i] === o ? '' : o)}>{o}</button>
              ))}
              <input id={id} className="txt" value={answers[i] ?? ''} placeholder={frageOptionen(f).length ? 'oder eigene Angabe' : 'Antwort'} onChange={(e) => A.setAnswer(i, e.target.value)} data-testid={`qf-${i}`} />
            </div>
          </div>
        );
      })}
      <div className="qform-acts">
        <button type="submit" className="btn primary small" disabled={!filled || !ready || running} title={why ?? (filled ? undefined : 'Mindestens eine Frage beantworten')} data-testid="q-send">
          {q.base === 'change' ? 'Mit diesen Antworten ändern' : 'Mit diesen Antworten erstellen'}</button>
        <button type="button" className="btn small" disabled={!ready || running} title={why} onClick={() => void A.send('', { answer: true, allowSuggestions: true })} data-testid="q-suggest">Claude soll Werte vorschlagen</button>
        <button type="button" className="btn small ghost" disabled={running} onClick={A.dismissQuestion} data-testid="q-dismiss">Verwerfen</button>
        {variant === 'strip' && <span className="small qform-note">Die Eingabezeile ändert weiter das aktuelle Bauteil.</span>}
      </div>
    </form>
  );
}

/** Fähigkeiten und Grenzen vorab (UX-029) */
export function Capabilities() {
  return (
    <p className="caps" data-testid="caps">
      <span><b>Gut für:</b> Halter, Winkel, Gehäuse, Clips, Adapter, Abstandshalter.</span>{' '}
      <span><b>Nicht möglich:</b> echte Gewinde, freie oder organische Formen, Form importierter Netze ändern.</span>{' '}
      <Popover.Root>
        <Popover.Trigger asChild><button type="button" className="linkbtn" data-testid="caps-more">Mehr</button></Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="pop caps-pop" align="start" sideOffset={6} aria-label="Was Claude kann">
            <b>So gelingt es am besten</b>
            <ul>
              <li>Außenmaße oder das Teil, das hineinpassen soll, mit Maß nennen (z. B. „Netzteil 60 × 30 mm“).</li>
              <li>Wandstärke, Schraubengröße (M2 bis M8) und Art der Bohrung angeben: Durchgang, Senkkopf, Mutter, Einschmelzmutter.</li>
              <li>Skizze oder Foto mit beschrifteten Maßen hilft bei der Anordnung.</li>
              <li>Fehlende Maße fragt Claude nach oder schlägt sie sichtbar vor; alles lässt sich danach rechts ändern.</li>
            </ul>
            <b>Grenzen</b>
            <ul>
              <li>Keine echten Gewinde (stattdessen Kernloch, Mutterntasche oder Einschmelzmutter).</li>
              <li>Keine Freiformflächen, Schriften oder Rundungen an beliebigen Einzelkanten.</li>
              <li>Importierte STL/3MF/STEP bleiben feste Körper: anbauen, bohren, skalieren geht, umformen nicht.</li>
              <li>Eine Anfrage dauert meist 20 bis 90 Sekunden und braucht Internet.</li>
            </ul>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </p>
  );
}
