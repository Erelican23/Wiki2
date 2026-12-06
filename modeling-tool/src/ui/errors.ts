/**
 * Fehlerkatalog für die Generierung: je Fehlerart ein Titel (Ursache), ein Satz Lösung und die passenden Aktionen.
 * Rohausgaben der CLI erscheinen nur unter „Technische Details“.
 */
import type { ErrorKind } from './api';

export type ErrorAction = 'retry' | 'settings' | 'edit';
export interface ErrorText { title: string; fix: string; actions: ErrorAction[] }

const clock = (t: number) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const day = (t: number) => { const d = new Date(t); const now = new Date(); return d.toDateString() === now.toDateString() ? '' : `${d.toLocaleDateString('de-DE', { weekday: 'long' })}, `; };

export function errorText(kind: ErrorKind, opts: { message?: string; resetAt?: number; cli?: string } = {}): ErrorText {
  switch (kind) {
    case 'missing': return { title: 'Claude-CLI nicht gefunden', fix: 'MorphSmith braucht die Claude-Code-CLI; sie kommt mit der Claude-Desktop-App. In den Einstellungen steht, wo gesucht wird, und dort lässt sich ein eigener Pfad eintragen.', actions: ['settings', 'retry'] };
    case 'auth': return { title: 'Claude ist nicht angemeldet', fix: `Claude-Desktop-App öffnen und anmelden, dann „Erneut versuchen“.${opts.cli ? ` Verwendete CLI: ${opts.cli}` : ''}`, actions: ['retry', 'settings'] };
    case 'model': return { title: 'Das eingestellte Claude-Modell ist ungültig', fix: 'In den Einstellungen ein anderes Modell wählen („Standard der CLI“ geht immer) und mit „Verbindung testen“ prüfen.', actions: ['settings', 'retry'] };
    case 'limit': return { title: 'Nutzungslimit von Claude erreicht', fix: `${opts.resetAt ? `Wieder verfügbar ab ${day(opts.resetAt)}${clock(opts.resetAt)} Uhr.` : 'Später erneut versuchen.'} Maße ändern, Einfügen und Export funktionieren weiter.`, actions: ['retry'] };
    case 'too_long': return { title: 'Der Text ist zu lang', fix: 'Höchstens 4000 Zeichen. Bitte kürzen oder in mehrere Änderungen aufteilen.', actions: ['edit'] };
    case 'timeout': return { title: 'Claude hat zu lange gebraucht', fix: 'Nach 5 Minuten ohne Antwort abgebrochen. Erneut versuchen oder die Beschreibung vereinfachen.', actions: ['retry', 'edit'] };
    case 'failed': return { title: 'Claude hat die Anfrage nicht beantwortet', fix: 'Das ist oft vorübergehend. Erneut versuchen; die genaue Meldung steht unter „Technische Details“.', actions: ['retry', 'edit'] };
    case 'invalid': return { title: 'Claude hat kein brauchbares Modell geliefert', fix: 'Auch die automatische Korrekturrunde war fehlerhaft. Erneut versuchen oder die Beschreibung genauer fassen (Maße, Lage der Bohrungen).', actions: ['retry', 'edit'] };
    case 'offline': return { title: 'Der lokale Dienst von MorphSmith antwortet nicht', fix: 'MorphSmith neu starten. Dein Bauteil ist automatisch gesichert.', actions: ['retry'] };
    case 'nonet': return { title: 'Keine Internetverbindung', fix: 'Claude braucht Internet. Maße ändern, Einfügen und Export funktionieren weiter.', actions: ['retry'] };
    case 'busy': return { title: 'Es läuft schon eine Anfrage an Claude', fix: 'Warten, bis sie fertig ist, oder sie abbrechen.', actions: ['retry'] };
    case 'aborted': return { title: 'Abgebrochen', fix: 'Der Text steht wieder in der Eingabezeile.', actions: ['retry'] };
    case 'request': return { title: opts.message || 'Die Anfrage ist ungültig', fix: 'Das Bauteil bleibt, wie es war.', actions: ['edit'] };
    default: return { title: 'Unerwarteter Fehler', fix: 'Erneut versuchen. Hilft das nicht, die technischen Details kopieren und melden.', actions: ['retry', 'edit'] };
  }
}
