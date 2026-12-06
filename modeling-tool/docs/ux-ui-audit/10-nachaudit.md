# 10 – Unabhängiges Nachaudit der Umsetzung UX-001 … UX-071

Stand 6. Dezember 2026 · Branch `claude/project-thread-mpqvg2` (HEAD `ee3b236`) · Prüfer: eine Instanz, die an der
Umsetzung **nicht** beteiligt war. Grundlage: Akzeptanzkriterien in `05-improvements.md`, Code unter `src/`, `server/`,
`electron/`, eigene Läufe. `09-umsetzung.md` diente nur als Hinweis und wurde nicht ungeprüft übernommen.

Wie das Ursprungsaudit ist das eine Expertenprüfung ohne echte Nutzer. Was eine echte Claude-CLI, das Electron-Fenster,
Windows-Skalierung oder Bambu Studio braucht, ist als „nur auf dem PC prüfbar“ markiert, nicht als bestanden.

## Durchgeführte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `npx tsc --noEmit` | ohne Fehler |
| `npx vitest run` | 15 Dateien, 132 Tests grün |
| E2E `TAILN=200 timeout 900 bash /home/user/e2e-work/run.sh` | 148/148 grün (Ausgabe kopiert nach `/tmp/e2e-out.txt`, Screenshots `/home/user/e2e-work/out/`) |
| `scripts/ui-check.mjs` (eigener Lauf) | axe: keine Verstöße; Klickziele < 24 px: keine; Kontrast-Emulation: Fokus überall sichtbar; 951 × 520: nichts abgeschnitten (`/tmp/nachaudit/ui/`) |
| Eigene Playwright-Skripte `/tmp/nachaudit/a1.cjs` … `a5.cjs` | Ergebnisse unten zitiert, Screenshots in `/tmp/nachaudit/out/` (deviceScaleFactor 1) |

## 1. Gesamtnote: **6,9 von 10** (Ursprungsaudit: 5,2)

Begründung im selben Maßstab wie das Ursprungsaudit (Oberfläche etwa 7, Abläufe und Zustände etwa 4–5):

- **Deutlich besser (Abläufe und Zustände jetzt etwa 7):** Beide P0-Befunde sind behoben. Neustarts verlieren nichts mehr
  (drei Neustarts per Text, App neu geladen, alle vier Bauteile samt Verlauf in der Bibliothek, a1/a3). Eine gescheiterte
  Sicherung zeigt die Kopfzeile nach 1,0 s an, und zwar bei einem echten Schreibfehler, nicht nur bei einer
  nachgestellten Antwort (a2). Abbrechen beendet den CLI-Prozess (Servertest prüft die PID). KI-Ergebnisse sind an
  Bauteil und Stand gebunden. Die Rückfrage blockiert die Eingabezeile nicht mehr. 1 Mio. Dreiecke führen in 1,9 s zu
  einer Wahl statt zu einer Zeitüberschreitung. Es gibt ein Druckerprofil, App-Zoom, Kontrastdesign-Unterstützung,
  keine axe-Verstöße, Tastaturbedienung für Ansicht, Werkzeugleiste und Verlauf.
- **Was die Note unter 7,5 hält:**
  1. Eine **neue P1-Regression im Hauptablauf**: Fragt Claude beim Anlegen eines neuen Bauteils zurück (Startansicht),
     liegt das Formular als leerer, bildschirmbreiter Kasten über Überschrift, Eingabe und Bibliothek (N-01). Die E2E
     prüft nur den Text, ihr eigener Screenshot `08-rueckfrage.png` zeigt den Fehler.
  2. In der Desktop-App startet der lokale Dienst bei jedem Start auf einem **zufälligen Port**. Damit hat jeder Start
     einen anderen Origin und einen leeren `localStorage`. Darauf bauen jetzt Zoom, Spaltenbreiten, Verlaufswahl,
     „zuletzt offenes Bauteil“, der Absturzschutz und der einmalige Bambu-Hinweis (N-02). Im Browser-E2E (fester Port
     5173) fällt das nicht auf.
  3. Messbare Kriterien sind verfehlt: Größe ändern an ~500 000 Dreiecken dauert 470–515 ms statt < 200 ms, der Import
     5,9 s statt < 3 s. Lange Maßnamen mit 40 Zeichen werden bei 300 px gekürzt. `generation.ts` ist mit 15 KB über der
     12-KB-Grenze.
  4. **Die Eingabezeile ist überladen.** Mit Rückfrage, laufender Änderung und gewählter Fläche nimmt der Bereich unter
     der Ansicht 343 px ein, für das Modell bleiben bei 1426 × 780 noch etwa 390 px (N-03).

## 2. Alle 71 Maßnahmen

Statuswerte: **erfüllt** · **teilweise** · **nicht erfüllt** · **nur PC** (nur auf dem PC prüfbar) · **entfällt** (laut
Plan durch eine andere Maßnahme ersetzt). „E2E“ meint `scripts/e2e.mjs`, die Zeilennummern beziehen sich auf HEAD.

| ID | Status | Beleg und Begründung |
|---|---|---|
| UX-001 | teilweise | Funktion erfüllt: 3 Neustarts per Text plus Reload → alle 4 Bauteile in der Bibliothek, der älteste U-Halter mit Wert 77 und Ständen #1, #2 (a1, a3). Neuteil-Hinweis nennt „Bibliothek“ (`PromptStrip.tsx:100`). Kriterium „E2E deckt *per Text zweimal* ab“: Die E2E nutzt zwei Vorlagen plus Strg+N (`e2e.mjs:419–428`), nicht zwei Text-Neustarts. |
| UX-002 | teilweise | Echter Schreibfehler (Bibliotheksordner durch eine Datei ersetzt) → „Speichern in der Bibliothek fehlgeschlagen …“ nach 1040 ms (a2). Kein stummes `.catch` im Sicherungspfad (`library.ts:51–89`). Ein Netz mit 499 000 Dreiecken wird als 2,3 MB gespeichert und nach Reload in 4,5 s wiederhergestellt (a2). Nicht belegt: das größte zulässige Netz (3 Mio., `importers.ts:19`) mit 20 Ständen. Im Tooltip erscheint ein HTTP-Status, siehe N-07. |
| UX-063 | erfüllt | E2E „Nach dem Fehler steht der Text wieder …“, „Fehlereintrag hat Erneut versuchen“, „4500 Zeichen: Senden gesperrt“; `generation.ts:185–191`. |
| UX-004 | erfüllt | E2E: Kürzel-, Einstellungs-, Vorlagen- und Papierkorb-Dialog schließen mit einem Esc, ohne Tooltip. Der 3MF-Dialog ist nicht im Test, nutzt aber dieselbe `Shell` (`Dialogs.tsx:18, 65`). |
| UX-067 | nur PC | `webUtils.getPathForFile` (`preload.ts:18`), nur absolute Pfade (`files.ts:6`, `document.ts:128`), Unit-Test `files.test.ts:8`. Ziehen in der .exe ist hier nicht prüfbar. |
| UX-003 | erfüllt | `res.on('close')` → Abbruch (`app.ts:88`), `killTree` mit `taskkill /T /F` (`claude.ts:30–33`). Servertest prüft, dass die PID nicht mehr lebt und die nächste Anfrage angenommen wird (`server.test.ts:149`). Den Windows-Prozessbaum prüft nur der PC. |
| UX-010 | teilweise | Fehlerkatalog mit Lösung und Knöpfen (`errors.ts`), Rohtext nur unter „Technische Details“. Verstöße: `api.ts:120` erzeugt „… abgelehnt (500)“, und das steht als Tooltip in der Kopfzeile (`TopBar.tsx:63`, a2). Der Einstellungsdialog sagt bei fehlender Anmeldung „Einmal im Terminal starten und /login ausführen“ (`Dialogs.tsx` im Einstellungsdialog), der Fehlerkatalog dagegen „Claude-Desktop-App öffnen und anmelden“ (`errors.ts:16`). |
| UX-013 | nur PC | `requestClose`/`quitNow` (`library.ts:101–112`), Schließen-Handshake mit 4 s Rückfall (`main.ts:66–79`). Im Browser belegt: Maß ändern und nach 100 ms neu laden → Wert ist da (E2E). |
| UX-066 | erfüllt | E2E: Vorlage in der Wartezeit geladen → Angebot statt Überschreiben; Rückgängig in der Wartezeit → Angebot mit „Trotzdem anwenden“. `bindResult` mit Unit-Tests (`genMachine.ts:85`, `genMachine.test.ts:51–71`). Einpassen ab 30 % (`generationResult.ts:138`). Nebenbefund N-10. |
| UX-009 | teilweise | Browser: Strg+Plus, Reload, Strg+0 (E2E); 951 × 520: nichts abgeschnitten (ui-check, `a3-951x520-modell.png`). In Electron wird der Wert in `localStorage` gehalten (`zoom.ts:19, 35`). Wegen des Zufallsports (N-02) ist zu erwarten, dass er einen Neustart **nicht** überlebt. Der Verlauf wird erst unter 1200 px zur Überlagerung, die Bauteil-Spalte nie (Abweichung in 09). |
| UX-006 | teilweise | Schnellpfad vorhanden, Unit-Test Schnellpfad gegen CSG (`fastpath.test.ts:13`). Kriterium verfehlt: 499 000 Dreiecke, Import 1,4 s bis zur Frage plus 4,5 s, Größe ändern **479 / 471 / 514 ms** von Enter bis zur neuen Anzeige (a2; Ziel < 3 s bzw. < 200 ms). Die E2E misst 2370 ms, prüft aber nur das Ergebnis (`e2e.mjs:700`). |
| UX-008 | erfüllt | E2E A1 mini: „Passt nicht in den Druckraum (180 × 180 × 180 mm)“. Unit-Test P1S (`checks.test.ts:36`). Raster gleich Plattengröße (`Viewer.tsx:399–410`). Einschränkung: ohne gewählten Drucker gibt es weiterhin keine Prüfung (`checks.ts:203`), siehe N-12. |
| UX-005 | teilweise | Funktion erfüllt (E2E: Eingabezeile ändert das Bauteil bei offener Rückfrage, Antworten je Frage, sichtbar bei 1000/1280/1426 px). Auf der Startansicht ist das Formular aber kaputt dargestellt (N-01, `a5-rueckfrage-startansicht.png`). |
| UX-007 | erfüllt | 1 001 112 Dreiecke → Wahl nach 1858 ms, Text ohne „Änderung/Vorschau“, vereinfacht auf 173 198 Dreiecke mit 0,23 mm Abweichung, Import danach 2,4 s (a2, `a2-1m-frage.png`). Vertex-Clustering statt Quadric-Decimation, im Hauptthread statt im Worker (`importing.ts:75`). |
| UX-012 | teilweise | `npm run bench` schreibt einen Bericht je Teilart (`scripts/bench.ts`), 36 Prompts in 8 Arten, nur einer mit Skizze. Kriterium „Erster Bericht liegt unter docs/“ ist **nicht** erfüllt: `docs/benchmark/` fehlt. Ein echter Lauf geht nur auf dem PC. |
| UX-011 | teilweise | 20 Bauteile und Papierkorb (`library.test.ts:29, 40`); Übernahme alter Daten (`library.test.ts:15`); Strg+Z auf der Startansicht tut nichts (a1, `actions.test.ts:54`); schnelles Schließen im Browser (E2E). Kriterium „Ergebnis landet im ursprünglichen Bauteil“: Stattdessen erscheint ein Angebot „Als neues Bauteil öffnen“ (a3: Strg+N während einer Änderung). Das widerspricht dem Kriterium, folgt aber der Lösung in UX-066. Das zuletzt offene Bauteil kommt in Electron vermutlich nicht wieder (N-02). |
| UX-030 | teilweise | Zustandsautomat mit Tests (`genMachine.test.ts`), Unit-Tests für Neu, Rückgängig, Rückfrage, Abbruch (`actions.test.ts`). Kriterium „kein Modul über 12 KB“ verfehlt: `src/ui/state/generation.ts` hat 15 388 Byte. |
| UX-023 | erfüllt | `document.ts:46`, E2E „Vorlage: kein Text behauptet, Claude habe Werte ergänzt“. |
| UX-029 | erfüllt | „Gut für … Nicht möglich: echte Gewinde, freie oder organische Formen, Form importierter Netze ändern“ (`a1-start-1426.png`, E2E). |
| UX-069 | nur PC | Atomar schreiben und verständliche Ursachen (`files.ts`, `files.test.ts:15, 23`). Eine schreibgeschützte Datei in der .exe ist hier nicht prüfbar. |
| UX-070 | teilweise | Fehlerseite und „Neu laden“ (E2E). Der Absturzzähler liegt in `localStorage` (`library.ts:140–162`) und hilft „beim zweiten Start“ in Electron vermutlich nicht (N-02). „Ohne Wiederherstellung starten“ setzt den Zähler auf 2 (`App.tsx:167`). Danach meldet die App fälschlich, das Bauteil habe „zweimal einen Fehler ausgelöst“ (`library.ts:154`). |
| UX-068 | erfüllt | E2E Ø 3,3 mm mit Herkunftstext; Servertest gleicher Durchmesser bei Claude (`server.test.ts:125`). |
| UX-014 | entfällt | durch UX-066 (Maße aus der Wartezeit: `generationResult.ts:127`). |
| UX-019 | erfüllt | E2E „Ausgewählter Eintrag zeigt Zurück zu hier ohne Hover, Pfeil wechselt“; `HistoryPanel.tsx:32–43, 134`. |
| UX-027 | erfüllt | Meldung mit Aktion ist nach **61 s** noch da (a1; die E2E prüft nur 6 s, `e2e.mjs:850`). Stapel ≤ 3, Aktionen werden zuletzt verdrängt (`core.ts:34`). Ersetzung nach Art (`core.ts:31`), Rückmeldung beim Speichern der Einstellungen, nicht in der Mitte (E2E). |
| UX-017 | erfüllt | Emulation `forced-colors`: Fokus und aktives Werkzeug sichtbar (ui-check, `/tmp/nachaudit/ui/kontrast-modell.png`, `tokens.css:53–61`). Das echte Windows-Kontrastdesign prüft nur der PC. |
| UX-018 | erfüllt | ui-check: keine Klickziele < 24 px; E2E: Klick auf „mm“ fokussiert das Feld. |
| UX-021 | nur PC | `windowState.ts`, Unit-Test 1536 × 824 (`windowState.test.ts:5`). Fenster wird in `window.json` gespeichert, also nicht vom Port betroffen. |
| UX-026 | entfällt | durch UX-011. Zur Kontrolle: Bei 1426 × 780 ist die erste Bibliotheksreihe ohne Scrollen sichtbar (`a1-start-1426.png`). |
| UX-031 | nur PC | Eindeutiger Name (`exporting.ts:44`, Unit-Test `actions.test.ts:178`), `tasklist` (`ipc.ts:46`), „Im Explorer zeigen“ immer dabei (`exporting.ts:68–70`). |
| UX-047 | erfüllt | Unit-Tests M4 ohne Überhang, 8-mm-Brücke ohne Hinweis, 20-mm-Brücke mit Abhilfe (`checks.test.ts:12–22`), Hinweis „Details < Düse“ (`checks.ts:219`). Der Hinweis „Passflächen ohne Fase“ fehlt; er steht nicht in den Kriterien. |
| UX-028 | erfüllt | E2E: Länge bleibt, „alles 20 % größer“ schützt nichts, eigenes Symbol, „Meine Werte wiederherstellen“. |
| UX-024 | teilweise | Mit Tastatur mittig auf die Oberseite (E2E). Kriterium „Bei Mausklick stehen die Werte vor dem Einfügen in den Feldern“ **nicht** erfüllt: Ein Klick fügt direkt ein (`tools.ts:17–30`, Abweichung in 09). |
| UX-015 | erfüllt | E2E Marker bei „Dünnste Stelle“; Option „Überhänge einfärben“ (`tools.ts:62`). Die Kamera fliegt nicht hin; das steht nicht in den Kriterien. |
| UX-022 | erfüllt | E2E „Korrektur angefordert (2/2): …“ mit Zeit je Schritt; NDJSON-Servertest (`server.test.ts:183`). |
| UX-016 | erfüllt | Keine sichtbare Schrift < 12 px in Modell, Einfügen, Kürzel, Einstellungen (a1); keine px-Schriftgrößen in `src/ui/styles/`. |
| UX-020 | nur PC | `fileAssociations` für `.morph` (package.json `build`), `second-instance` und `argv` (`main.ts:25–33`). |
| UX-032 | erfüllt | E2E „Plakette öffnet die Befunde ohne Bauteil-Spalte“. |
| UX-034 | erfüllt | E2E 1426 px mit leerem Speicher: Verlauf offen. Eine Regel für alle Einstiege (`store.ts:123`). Die gespeicherte Wahl geht in Electron vermutlich bei jedem Start verloren (N-02). |
| UX-043 | nur PC | Ohne Slicer „3MF speichern“ (E2E); Strg+E und Strg+Umschalt+E sind in der Kürzelübersicht (`Dialogs.tsx:119`). Die Primäraktion mit Slicer gibt es nur in der Desktop-App (`TopBar.tsx:30`). |
| UX-053 | entfällt | durch UX-036 („Ändern“ gesperrt mit Grund, `PromptStrip.tsx:145, 172–173`). |
| UX-054 | erfüllt | E2E „Rückgängig: Durchgangsbohrung M3 3 …“. |
| UX-042 | teilweise | Nummern an Einzeleinträgen (E2E). Drei oder mehr aufeinanderfolgende Maßänderungen werden zu „n Maßänderungen“ ohne Nummern zusammengefasst: sichtbar sind „#1 #6“ bei 6 Ständen (a3, `a3-verlauf-gruppe.png`, `HistoryPanel.tsx:46–53, 82–94`). |
| UX-044 | entfällt | durch UX-011 („Gespeichert · 11:09“, `TopBar.tsx:13`). |
| UX-033 | erfüllt | E2E „Fenstertitel nennt das Bauteil“ (`App.tsx:57`); die Übernahme durch Electron prüft nur der PC. |
| UX-045 | erfüllt | Kein Überlappen der Einheit bei „abc“ und „1234,567“ (a1). Das Feld ist aber fest 64 px breit (`inspector.css:37`), „1234,567“ erscheint als „234,567“ (`a1-zahlenfeld-zeile-1234567.png`), siehe N-11. |
| UX-036 | erfüllt | E2E offline → Status und Sperre; nach Fehler `refreshCli`/`cli: null` (`generation.ts:161–163`), Prüfung bei Fokus (`App.tsx:38`). |
| UX-039 | erfüllt | E2E „0,5“ mit 150 ms Abstand ohne Fehlermeldung; 300 ms (`Inspector.tsx:172–177`). |
| UX-038 | erfüllt | Kein Knopf mehr im UI (nur noch ein Kommentar in `params.ts:1`). |
| UX-035 | erfüllt | E2E 1000 × 640: Eingabezeile sichtbar, Esc und Fokus schließen. |
| UX-037 | nur PC | `setProgressBar`/`flashFrame` (`main.ts:35–42`). |
| UX-051 | entfällt | durch UX-011 (Ladezustand „Letztes Bauteil wird geöffnet …“, `PromptStrip.tsx:226`). |
| UX-046 | **nicht erfüllt** | Bei 300 px Spaltenbreite werden zwei 38–40 Zeichen lange Namen nach zwei Zeilen gekürzt („Abstand der Bohrungen vom Ra…“), und „Bohrungsdurchmess‑er“ bricht ohne Trennstrich mitten im Wort (a3, `a3-lange-namen-300.png`; `inspector.css:24` `overflow-wrap:anywhere`). Unter 1200 px Fensterbreite ist die Spalte 280 px breit (`tokens.css:51`). |
| UX-064 | erfüllt | E2E: `spinbutton`, „80 Millimeter“, Min/Max, Bild auf = 10 Schritte. Die echte Ausgabe des Screenreaders prüft nur der PC. |
| UX-049 | erfüllt | E2E mit der Fake-CLI: ungültiger Name beim Testen gemeldet. Eine echte CLI prüft nur der PC. |
| UX-050 | erfüllt | Servertest und E2E (≥ 3 Zeilen mit Dauer und Versuchen). |
| UX-071 | erfüllt | E2E „Ansicht von Stand 3 · Stand 2 (vorher)“; Ende bei Änderung (`core.ts:110` `compare: null`). |
| UX-041 | erfüllt | E2E Pfeil links = 15,00°. |
| UX-052 | teilweise | Glossar und Unit-Test vorhanden (`docs/glossar.md`, `tests/glossary.test.ts`). Der Test prüft nur `src/ui`. Fehlermeldungen aus `src/core` sagen weiter „Das ist keine MorphSmith-**Projekt**datei“ (`project.ts:48`, `morphFile.ts:132`), und das erscheint in den Details beim Öffnen. Das Glossar verbietet „Modell“ allein für das KI-Modell, die Oberfläche sagt aber „ein anderes Modell wählen“ (`errors.ts:17`, `api`-Fehler, Einstellungen) und meint mit „Modell“ zugleich die Geometrie. |
| UX-025 | erfüllt | E2E: gespiegelt mit einem gemeinsamen Abstand; Reihe mit „Anzahl“ und „Abstand“; `pattern.test.ts`. |
| UX-048 | erfüllt | `morphFile.test.ts:20` (≥ 3× kleiner bei 200 000 Dreiecken), alte JSON-Dateien öffnen (`:37`); 499 000 Dreiecke ergeben 2,3 MB (a2). |
| UX-055 | erfüllt | Keine px-Schriftgrößen; ein Stylesheet je Komponente unter `src/ui/styles/` (normale Stylesheets statt CSS-Module, Abweichung in 09). Die globalen Klassen haben N-01 verursacht. |
| UX-040 | nur PC | Chip und Übergabe der Fläche im Prompt (E2E). Ob „hier“ richtig aufgelöst wird, zeigt erst der Prüfsatz mit echter CLI. Nebenbefund N-08. |
| UX-056 | erfüllt | Startansicht zeigt nur „Datei“ und Zahnrad (`a1-start-1426.png`, `TopBar.tsx:68`). |
| UX-057 | erfüllt | E2E Gruppen Datei, Bearbeiten, Werkzeuge, Ansicht, Eingabe (`a1-kuerzel.png`). |
| UX-059 | erfüllt | ui-check: alle Ansichten ohne Verstöße. |
| UX-065 | erfüllt | E2E: ein Tab-Stopp, Pfeil innerhalb, Tab heraus. |
| UX-062 | nur PC | Einmaliger Hinweis über `localStorage` (`exporting.ts:66`). Wegen N-02 ist zu erwarten, dass er in Electron bei jedem Start einmal erscheint statt „genau einmal“. Erfolgt die erste Übergabe an einen anderen Slicer, wird das Merkzeichen trotzdem gesetzt, und Bambu bekommt den Hinweis nie. |
| UX-058 | nur PC | Im Browser per Maus und Tastatur, gespeichert (E2E 352/352). Die Breite liegt in `localStorage` (`ui.tsx:65–73`) und überlebt einen Start der Desktop-App vermutlich nicht (N-02). |
| UX-060 | erfüllt | E2E „50+2*0,5“ → 51. |
| UX-061 | nicht erfüllt | Nicht umgesetzt (laut Plan optional, nur bei Weitergabe). |

**Zählung:** erfüllt 40 · teilweise 13 · nicht erfüllt 2 (UX-046; UX-061 optional und nicht umgesetzt) · nur PC 11 ·
entfällt 5 = 71.

## 3. Neue Befunde (durch die Umsetzung entstanden oder von ihr übersehen)

### P0
Keine.

### P1

**N-01 Rückfrage auf der Startansicht überdeckt die Ansicht (Regression).** Das Formular bekommt die Klassen
`qform start` (`Question.tsx:24`). Die globale Regel `.start { position:absolute; inset:0; z-index:5 }`
(`prompt.css:24`) gilt deshalb auch für das Formular. Bei 1426 × 780 liegt es bei x 0, y 48, 1426 × 359 px über
Überschrift, Eingabe, Fähigkeiten und erster Bibliotheksreihe, darunter viel leere Fläche (a5:
`{"qform":{"box":[0,48,1426,359],"pos":"absolute","z":"5"}}`, `/tmp/nachaudit/out/a5-rueckfrage-startansicht.png`). Das
betrifft den häufigsten Weg zu einer Rückfrage: ein neues Bauteil von der Startansicht aus. Die E2E-Prüfung „Rückfrage als
Formular auf der Startansicht“ prüft nur den Text und ist grün, obwohl ihr eigener Screenshot
`/home/user/e2e-work/out/08-rueckfrage.png` den Fehler zeigt. Ursache ist die Entscheidung in UX-055, die Klassen global
zu lassen.

**N-02 Zufallsport in der Desktop-App: Einstellungen aus `localStorage` gehen bei jedem Start verloren.** `electron/main.ts:48`
startet den Dienst mit `startServer(0, …)`, also auf einem freien Zufallsport, und lädt `http://127.0.0.1:<port>/`.
`localStorage` hängt am Origin, zu dem der Port gehört. Jeder Start hat damit einen leeren Speicher. Darauf bauen jetzt:
`ms.zoom` (UX-009 „Wert bleibt nach Neustart“), `ms.inspW`/Verlaufsbreite (UX-058 „bleibt nach Neustart“),
`dk.historyOpen` (UX-034 manuelle Wahl), `ms.openDoc` (UX-011: zuletzt offenes Bauteil wieder öffnen),
`ms.restoreCrashes` (UX-070: Schutz „beim zweiten Start“) und `ms.slicerHint` (UX-062 „genau einmal“). Die Daten selbst
liegen sicher in der Bibliothek, betroffen sind die Merkwerte. Der Port 0 bestand schon vor der Umsetzung, aber die neuen
Funktionen hängen von ihm ab, und alle Tests laufen im Browser mit festem Port 5173. Im Container ist das nicht
nachweisbar, auf dem PC sehr wahrscheinlich. Abhilfe: festen Port mit Rückfall oder die Merkwerte in `settings.json`
bzw. über IPC speichern.

### P2

**N-03 Eingabezeile überladen.** Unter der Ansicht können gleichzeitig Rückfrageformular, Fortschritt, Angebotskarte,
Neuteil-Hinweis, Flächen-Chip und die Zeile mit 7 Bedienelementen stehen (`PromptStrip.tsx:157–175`). Gemessen mit
Rückfrage, laufender Änderung und gewählter Fläche bei 1426 × 780: 343 px Eingabebereich, für das Modell bleiben etwa
390 px (a3, `a3-eingabezeile-ueberladen.png`). Daneben steht „Claude bereit“ in Grün, obwohl Claude gerade arbeitet.

**N-04 „Datei → Bibliothek“ meldet „Neues Bauteil begonnen“.** `goHome = newProject` (`document.ts:41`). Wer die
Bibliothek öffnet, bekommt „Neues Bauteil begonnen. „U-Halter …“ ist in der Bibliothek.“ (a3). Weil die Meldung eine
Aktion hat, bleibt sie dauerhaft unten links über dem Inhalt der Startansicht (61 s belegt, a1, `a1-start-1426.png`).

**N-05 Messziele für große Netze verfehlt, Tests prüfen sie nicht.** Bei 499 000 Dreiecken dauert Größe ändern ~0,5 s,
der Import ~5,9 s (a2). Die E2E protokolliert 2370 ms bzw. 8194 ms, prüft aber nur das Ergebnis (`e2e.mjs:700, 693`). Die
Vereinfachung läuft im Hauptthread (`importing.ts:75`). Bei 1 Mio. Dreiecken steht die Oberfläche etwa 1,9 s.

### P3

**N-06 Tests prüfen Kriterien nur scheinbar.**
- UX-027 verlangt 60 s, die E2E prüft 6 s (`e2e.mjs:850`).
- UX-002 wird in der E2E nur mit einer nachgestellten 500-Antwort geprüft (`e2e.mjs:446`). Den echten Fehler habe ich
  selbst geprüft (a2).
- UX-042: Die Prüfung `nums.at(-1) === '#'+nums.length` kann nur bestehen, wenn keine Gruppe zugeklappt ist.
- Der Glossar-Test erfasst `src/core` nicht.
- Kontrastdesign: „aktives Werkzeug unterscheidbar“ ist auch wahr, wenn nur der Fokusrahmen sichtbar ist
  (`ui-check.mjs`, Bedingung mit `||`).

**N-07 HTTP-Status in der Oberfläche.** „Der lokale Dienst hat das Speichern abgelehnt (500).“ steht als Tooltip der
Kopfzeile (`api.ts:120`, `TopBar.tsx:63`, a2). Das widerspricht UX-010.

**N-08 Flächenauswahl bleibt nach dem Senden bestehen.** `selection` wird nur bei einem neuen Bauteil oder durch Klick ins
Leere gelöscht (`document.ts:27`, `tools.ts:34`), nicht in `send()` (`generation.ts:82`). Die nächste Änderung geht
weiter mit dieser Fläche an Claude, auch wenn sich die Geometrie geändert hat oder der Text „hier“ nicht enthält.

**N-09 Widersprüchliche Anmeldehilfe.** Der Einstellungsdialog sagt „Einmal im Terminal starten und /login ausführen“,
der Fehlerkatalog sagt „Claude-Desktop-App öffnen und anmelden“ (`errors.ts:16`).

**N-10 Angebot aus einem anderen Bauteil mit importiertem Netz.** `offerAsNew` übergibt bei fremdem Bauteil `assets: {}`
(`generationResult.ts:149–151`). Ein Ergebnis, das auf ein Netz verweist (Änderung an einem Import), lässt sich so
vermutlich nicht als neues Bauteil öffnen („lässt sich nicht berechnen“). Das folgt aus dem Code, die Laufzeit habe ich
nicht geprüft.

**N-11 Zahlenfeld 64 px fest.** Längere Eingaben verlieren vorne Ziffern („1234,567“ wird als „234,567“ angezeigt,
`inspector.css:37`). Das kann zu Fehleingaben führen.

**N-12 Druckraum-Prüfung nur mit Profil.** Ohne gewählten Drucker gilt ein 400-mm-Teil weiter als druckbar
(`checks.ts:203`). Es gibt keinen Vorschlag beim ersten Start.

**N-13 Doppelte Bibliothekseinträge sind nicht unterscheidbar.** Gleiche Titel mit gleicher Uhrzeit, z. B. zweimal
„Zylindrischer Abstandshalter · heute, 11:07“ (`a1-start-1426.png`). Dieselbe Datei zweimal per Strg+O geöffnet
ergibt zwei Einträge; nur `openPath` erkennt Duplikate (`document.ts:146`).

### P4

- „Ohne Wiederherstellung starten“ führt zu einer falschen Absturzmeldung beim nächsten Start (`App.tsx:167`,
  `library.ts:154`).
- Die Zoom-Auswahl im Einstellungsdialog wirkt sofort und wird durch „Abbrechen“ nicht zurückgenommen, anders als das
  Farbschema (`Dialogs.tsx:372`).
- Der Hinweis zum Bambu-Herkunftsdialog geht verloren, wenn die erste Übergabe an einen anderen Slicer ging
  (`exporting.ts:66–67`).
- Das Glossar ist in sich widersprüchlich: „Modell“ steht für Geometrie und KI-Modell (siehe UX-052).

## 4. Nur auf dem PC prüfbar

1. **N-02 bestätigen:** .exe zweimal starten, Zoom 125 %, Spaltenbreite, Verlaufswahl, zuletzt offenes Bauteil. Bleiben
   sie erhalten?
2. UX-013/UX-011: Maß ändern und Fenster sofort schließen; Schließen während einer Generierung fragt nach.
3. UX-067/UX-069: .json ins Fenster ziehen, Strg+S schreibt die gezogene Datei; schreibgeschützte Datei → Meldung mit
   „Als Datei exportieren …“ innerhalb 1 s.
4. UX-003: Nach Abbrechen keine `claude`-Prozesse im Task-Manager (`taskkill /T`).
5. UX-020: Doppelklick auf .morph, auch bei laufender App.
6. UX-021: Startgröße bei 1536 × 824 Arbeitsbereich, maximiert geschlossen → maximiert gestartet.
7. UX-009: Electron-Zoom (`webFrame.setZoomFactor`) bei 125 % und 150 % Windows-Skalierung.
8. UX-017: echtes Windows-Kontrastdesign.
9. UX-031/UX-043/UX-062: Übergabe an Bambu Studio bei laufender Instanz, „Im Explorer zeigen“, einmaliger Hinweis.
10. UX-037: Blinken der Taskleiste bei Ende im Hintergrund.
11. UX-012/UX-040/UX-049: Prüfsatz mit echter CLI (erster Bericht unter `docs/benchmark/`), „hier eine M4-Senkbohrung“ auf
    der gewählten Fläche, ungültiger Modellname mit echter CLI. Da `pattern` neu im Systemprompt steht, muss der Prüfsatz
    ohnehin neu laufen.
12. UX-064: Ausgabe von NVDA bzw. der Sprachausgabe am Maßfeld.
13. UX-061: optional, nicht umgesetzt.

---

## Nachtrag der Umsetzer: nach dem Nachaudit behoben

Die Note oben gilt für den Stand vor diesen Korrekturen. Sie wurde nicht neu vergeben.

| Befund | Korrektur |
|---|---|
| P1 Rückfrage überdeckt die Startansicht | Klasse `qform-start` statt `start`. Eine neue E2E-Prüfung misst jetzt die Position, nicht nur den Text. |
| P1 Merkwerte gehen in der Desktop-App verloren | Fester Port 47823. Ist er belegt, weicht die App auf einen freien Port aus. ★ Auf dem PC bestätigen. |
| „Neues Bauteil begonnen“ beim Wechsel zur Bibliothek | Text lautet jetzt „Gespeichert: … ist in der Bibliothek“. |
| HTTP-Status im Tooltip | Ersetzt durch einen Satz mit Ausweg. |
| Anmeldetexte widersprechen sich | Beide Stellen nennen jetzt die Claude-Desktop-App. |
| Fläche bleibt nach dem Senden gewählt | Die Auswahl wird beim Senden geleert. |
| „Claude bereit“, während Claude arbeitet | Die Anzeige zeigt dann „Claude arbeitet“. |
| Zusammengefasste Maßänderungen ohne Nummer | Zeigen jetzt einen Bereich wie „#3–#6“. |
| Lange Maßnamen gekürzt (UX-046) | Der volle Name steht jetzt immer im Tooltip. Die Kürzung auf zwei Zeilen bleibt. |

Offen geblieben:
- Die Messziele für große Netze sind verfehlt (Größe ändern ca. 0,5 s statt < 200 ms, Import ca. 6 s statt < 3 s).
- `generation.ts` ist größer als 12 KB.
- Die Eingabezeile ist mit Rückfrage, laufender Anfrage und gewählter Fläche zusammen hoch.
- Die E2E prüft Meldungen nach 6 s statt nach 60 s.
