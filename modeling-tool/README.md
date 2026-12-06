# MorphSmith

*Describe it. Shape it. Print it.*

MorphSmith (bis Version 0.6 „Druckteil-Konstrukteur“) ist eine lokale Desktop- und Web-App: funktionale 3D-Druckteile (Halterungen, Winkel, Abstandshalter, kleine Gehäuse) per deutschem Prompt entwerfen,
danach über Parameter bearbeiten und als STL exportieren. FreeCAD wird nicht benötigt.

## Voraussetzungen

- Node.js 20 oder neuer
- Claude Code CLI installiert und angemeldet (`claude --version` funktioniert, `claude` wurde einmal interaktiv gestartet und angemeldet)

## Starten

```bash
cd modeling-tool   # bzw. der Ordner, in dem package.json liegt
npm install
npm start          # Backend (http://127.0.0.1:8787) + Oberfläche (http://localhost:5173)
```

Dann http://localhost:5173 öffnen. Alternativ `npm run serve`: baut die Oberfläche und liefert alles über Port 8787 aus.

Optionale Umgebungsvariablen für das Backend:

| Variable | Bedeutung | Standard |
|---|---|---|
| `CLAUDE_CLI` | Pfad bzw. Name der CLI | `claude` |
| `CLAUDE_MODEL` | Modell-Alias, wird als `--model` übergeben | Standard der CLI |
| `CLAUDE_TIMEOUT_MS` | Abbruch nach | `300000` |
| `PORT` | Backend-Port | `8787` |

Windows ohne `claude` im PATH (nur die in der Claude-Desktop-App mitgelieferte CLI): `$env:CLAUDE_CLI = "$env:APPDATA\Claude\claude-code\<version>\<hash>\claude.exe"; npm start`. Diese CLI muss vorher einmal per `& $env:CLAUDE_CLI` gestartet und mit `/login` angemeldet werden (`& $env:CLAUDE_CLI auth status` zeigt `"loggedIn": true`).

## Desktop-App für Windows (.exe mit Installer)

```bash
npm install
npm run dist       # erzeugt release/MorphSmith-Setup-<version>.exe
```

Der Installer legt Startmenü- und Desktop-Verknüpfung an und braucht keine Administratorrechte. Er ist nicht signiert,
daher zeigt Windows SmartScreen beim ersten Start „Weitere Informationen → Trotzdem ausführen“.
`npm run desktop` startet die Desktop-Version ohne Installer (zum Testen).

In der Desktop-App läuft das Backend im Hauptprozess von Electron auf einem freien Port, nur auf 127.0.0.1 erreichbar.
Die Claude-CLI wird automatisch gesucht, in dieser Reihenfolge: eigener Pfad aus den Einstellungen, `CLAUDE_CLI`, `PATH`,
dann die neueste CLI der Claude-Desktop-App (`%APPDATA%\Claude\claude-code\<version>\…\claude.exe`). Die Einstellungen
(Klick auf die CLI-Anzeige oben links) liegen in `%APPDATA%\MorphSmith\settings.json`.

Umstieg von „Druckteil-Konstrukteur“ (0.6.x): Die `appId` ist unverändert, daher erkennt der MorphSmith-Installer die
alte Installation, deinstalliert sie und ersetzt die alten Verknüpfungen. Beim ersten Start übernimmt MorphSmith
`settings.json`, `autosave.json` und `recent.json` aus `%APPDATA%\Druckteil-Konstrukteur` (nur wenn im neuen Ordner noch
nichts liegt; der alte Ordner bleibt unberührt). Die Dateiformate `druckteil-modell`/`druckteil-projekt` bleiben gleich.
Ohne CLI funktionieren Öffnen, Maßänderungen und STL-Export weiter.

## Funktionen

Aufbau „Werkbank“: Kopfzeile oben, **Verlauf** links (einklappbar), **Ansicht** mit Eingabezeile in der Mitte, **Bauteil** rechts.
Begriffe: [docs/glossar.md](docs/glossar.md). Die Spaltenbreiten lassen sich an den Trennlinien ziehen (oder mit Fokus und Pfeiltasten), 220–420 px, gemerkt.
Ohne Bauteil zeigt die Mitte eine **Startansicht** (beschreiben, Vorlage antippen, öffnen, importieren, zuletzt bearbeitet).

- **Kopfzeile:** Menü „Datei“ (Neues Bauteil, Vorlage, Bibliothek, Datei öffnen, Import, Speichern, Als Datei exportieren,
  Papierkorb, Tastenkürzel, Einstellungen), Titel mit Speicherstand („Gespeichert · HH:MM“), Rückgängig/Wiederholen, eine feste Primäraktion „An &lt;Slicer&gt;“ (ohne Slicer: „3MF speichern“, Strg+E) mit Menü für 3MF und STL
  (Strg+Umschalt+E). Die Übergabe an den Slicer nutzt je Aufruf einen eigenen Dateinamen; läuft der Slicer schon, bietet die
  Meldung „Im Explorer zeigen“ an. Bei der ersten Übergabe weist ein einmaliger Hinweis auf die Rückfrage von Bambu Studio hin.
- **Verlauf (links):** eine Zeitleiste für alles: Erzeugen, KI-Änderungen mit Änderungsliste, Maßänderungen (schnelle Änderungen
  am selben Maß werden zusammengefasst), Elemente, Importe, Exporte („STL exportiert, Stand 4 · 81,6 × 70 × 23 mm“), Rückfragen
  mit Antwort-Schaltflächen und Fehler mit aufklappbaren Details. „Zurück zu hier“ stellt einen Stand wieder her (selbst
  rückgängig machbar), „Vorher zeigen“ legt den früheren Stand orange über das Modell. Strg+Z/Y laufen über denselben Verlauf.
  Der Verlauf wird im Projekt gespeichert.
- **Rückfragen:** Fehlt Claude ein wichtiges Maß, erscheint über der Eingabezeile ein Formular mit einem Feld je Frage
  (Vorschläge zum Anklicken oder eigene Angabe), „Mit diesen Antworten erstellen“, „Claude soll Werte vorschlagen“ und
  „Verwerfen“. Die Eingabezeile ändert währenddessen weiter das aktuelle Bauteil.
- **Fortschritt:** Während einer Anfrage zeigt MorphSmith die Schritte mit Zeit („Claude entwirft“, „Antwort wird geprüft“,
  „Korrektur angefordert (2/2): Grund“, „Geometrie wird berechnet“). In der Desktop-App zeigt die Taskleiste den Fortschritt
  und blinkt, wenn die Antwort im Hintergrund fertig wird.
- **Von Hand geänderte Maße** (Stecknadel-Symbol) bleiben bei KI-Änderungen erhalten, außer der Text nennt das Maß oder das
  ganze Teil („alles 20 % größer“). Ändert Claude sie trotzdem, bietet der Verlauf „Meine Werte wiederherstellen“.
- **Einstellungen → Claude:** Modellauswahl (Standard der CLI, Opus, Sonnet, Haiku, eigener Wert) mit „Verbindung testen“.
  **Protokoll:** `generations.log` neben `settings.json`, eine Zeile je Anfrage (Zeit, Dauer, Versuche, Ergebnis, ohne Text,
  außer es ist eingeschaltet).
- **Prüfsatz:** `npm run bench` schickt 36 typische Prompts (`tests/bench/prompts.json`) an die echte CLI und schreibt einen
  Bericht mit Erfolgsquote je Teilart nach `docs/benchmark/`. Vor jeder Änderung an Prompt oder Modell ausführen.
- **Bibliothek:** Jedes Bauteil liegt automatisch in der Bibliothek (Ordner `bauteile` neben `settings.json`) und wird bei
  jeder Änderung gesichert; „Neues Bauteil“ verliert also nichts. Die Startansicht zeigt „Zuletzt bearbeitet“ mit
  Vorschaubildern. Gelöschte Bauteile landen 30 Tage im Papierkorb. Beim ersten Start werden alte Sicherungen
  (`autosave.json`, geschlossene Bauteile, zuletzt geöffnete Dateien) einmalig übernommen. Strg+S schreibt in die
  verknüpfte Datei, sonst fragt es nach einem Speicherort für eine `.morph`-Datei (ZIP mit `project.json`, binären Netzen
  und Vorschaubild; alte `.json`-Projekte bleiben lesbar). `.morph` öffnet sich per Doppelklick in MorphSmith. Beim
  Schließen wartet die App, bis die letzte Sicherung geschrieben ist.
- **Eingabezeile (unter dem Modell):** Änderung beschreiben (Enter sendet), Bild anhängen (Knopf, Strg+V, ins Fenster ziehen),
  „Neues Bauteil“, Claude-Status. Klingt ein Text nach einem neuen Teil, fragt ein Hinweis „Neues Bauteil anlegen“ oder
  „Als Änderung senden“; einen Modusschalter gibt es nicht mehr.
- **Ansicht (Mitte):** Werkzeugleiste mit genau einem aktiven Werkzeug: Drehen (V), **Einfügen** (I), **Messen** (M), **Schnitt** (S);
  Esc beendet. Oben links Außenmaße, lichte Weite und Druckbarkeits-Plakette, oben rechts Ansichten (1–4, F) und „Anzeige“
  (Maße, Kanten, Druckplatte). Modell in mattem Grau, Petrol für Auswahl, Orange nur für Maße, Messen und Schnitt.
- **Einfügen:** Ausklapper im Modell mit Schraubengröße M2–M8, **Bohrungsdurchmesser Ø** (vorbelegt mit dem Normwert,
  frei änderbar, Grenze unter Kopf bzw. Mutter) und den Elementen Durchgangsbohrung, Senkbohrung, Zylinderkopf-Senkung,
  Muttertasche, Einschmelzmutter, Kernloch, rundes Loch, Langloch, Rechtecktasche, Zapfen. Fläche anklicken oder Element
  hinziehen; das Werkzeug bleibt für weitere Elemente aktiv. Position (Abstand zur Flächenmitte) und Durchmesser erscheinen
  rechts als Maße und wandern bei Maßänderungen mit. Funktioniert auch auf Flächen, deren Größe von abgeleiteten Maßen abhängt.
- **Bauteil (rechts):** Vorschlagswerte von Claude gepunktet unterstrichen plus „Vorschläge übernehmen“, Elemente-Liste mit
  Entfernen, Maße als kompakte Zeilen (Regler erscheint am aktiven Feld, Pfeiltasten, Umschalt = ×10, Zurücksetzen,
  **Schloss** immer sichtbar), abgeleitete Maße, Druckbarkeit. Ungültige Eingaben: Vorschau bleibt beim letzten gültigen Stand,
  „Eingabe verwerfen“ setzt zurück.
- **Import:** STL (binär/ASCII), OBJ, 3MF und STEP (über OpenCascade/occt-import-js, WASM, offline). Das Netz wird mittig auf die
  Druckplatte gestellt, auf Geschlossenheit geprüft und als fester Grundkörper (`mesh`-Knoten) übernommen. Die Größe stellst du
  direkt in mm ein (Breite X, Tiefe Y, Höhe Z, vor der Drehung); mit dem Kettenschloss „proportional“ gehen die anderen Achsen
  mit, „einzeln“ verzerrt gezielt. Der Maßstab in % steht unter „Abgeleitet“. Ältere Projekte mit Prozent-Skalierung werden
  beim Öffnen umgestellt. Drehung um X/Y/Z bleibt als Parameter. Bohrungen/Anbauten per Drag & Drop (feste Koordinaten) oder per Prompt; Claude bekommt nur die Kenndaten
  (Hüllbox, Dreiecke), nicht das Netz. Das Netz wird in der Projektdatei eingebettet. Modelle mit Netz rechnen in einem Web Worker
  mit 30 s Zeitlimit; bei Überschreitung bleibt der letzte gültige Stand stehen. Größe und Drehung eines Netzes ohne Bohrungen
  rechnet MorphSmith direkt als Matrix (ohne CSG): Ändern der Größe an einem Netz mit 800 000 Dreiecken dauert damit etwa
  eine halbe Sekunde statt über einer Minute. Ab 300 000 Dreiecken fragt der Import, ob das Netz unverändert oder auf etwa
  200 000 Dreiecke vereinfacht übernommen wird (mit Angabe der größten Abweichung in mm); über 3 Millionen lehnt er ab.
  Über 200 000 Dreiecken zeigt die Vorschau keine Kantenlinien.
  3MF: auch komprimierte Projekte aus Bambu Studio, OrcaSlicer und PrusaSlicer; Komponenten (auch in Unterdateien) und
  Transformationen werden angewandt, Negativvolumen (Minuskörper) abgezogen, Modifier- und Stützvolumen ignoriert, die Einheit beachtet; ist im Slicer der Vasenmodus aktiv, weist der Import darauf hin (der Hohlraum steckt dann nicht in der Form). Bei mehreren
  Objekten wählst du eines oder übernimmst alle zusammen.
- **Vorlagen:** 8 sofort bearbeitbare Bauteile ohne Wartezeit (Startansicht oder Projektmenü).
- **Dateien:** Projektformat v2 mit Verlauf (v1 wird weiter gelesen), automatische Sicherung, Export **STL** und **3MF** (mm),
  Übergabe an den Slicer (Bambu Studio, OrcaSlicer, PrusaSlicer, Cura werden gefunden).
- **Einstellungen:** Farbschema (wie System, hell, dunkel), CLI-Pfad, Modell, **Drucker**, **Toleranzprofil**, Slicer.
- **Drucker:** Bambu A1 mini, A1, P1S, P2S, X1C, H2S, H2D oder eigene Plattengröße, dazu die Düse. Das Modell steht dann auf
  der echten Platte (10-mm-Raster); passt das Teil nicht, zeigt die Druckbarkeit „Passt nicht in den Druckraum“ (bzw. „nur
  um 90° gedreht“ oder „nur schräg“), die Grundfläche wird rot umrandet und der Plattenrand durch das Teil gezeichnet.
- **Druckbarkeit:** Befunde mit Stelle (dünnste Wand, Überhang, Brücke) lassen sich anklicken und werden im Modell markiert;
  „Anzeige → Überhänge einfärben“ färbt alle Flächen über 45°. Decken von Bohrungen bis 8,5 mm und Brücken bis 10 mm gelten
  als druckbar, längere Brücken werden mit Spannweite gemeldet.
- **Bohrungsmaß aus einer Quelle:** Der vorbelegte Ø beim Einfügen ist Nennmaß plus Schraubenzugabe aus dem Toleranzprofil
  (z. B. M3-Durchgang 3,0 + 0,3 = 3,3 mm); der Ausklapper nennt die Herkunft. Claude bekommt dasselbe Maß.
- **Tastatur und Zugänglichkeit:** alle Symbolknöpfe mit Namen und Tooltip samt Kürzel, Dialoge mit Esc und Fokusfalle (Radix),
  Sprunglink „Zu den Maßen springen“, Übersicht der Kürzel mit `?`. Mindestfenster 1000 × 640.
  **Größe der Oberfläche** 80–200 % in den Einstellungen oder mit Strg + Plus / Minus / 0 (Strg + Mausrad und Touchpad-Zoom vergrößern nur die 3D-Ansicht); gemerkt. Das Layout
  bleibt ab 900 px Breite (bei 150 % also ab etwa 1350 px Fensterbreite) vollständig. Maßfelder sind Spinbuttons
  (Bild auf/ab × 10, Strg+Pfeil × 0,1, Pos1/Ende = Grenzen; Klick auf „mm“ fokussiert das Feld). Werkzeugleisten haben einen
  Tab-Stopp, Pfeiltasten wählen darin. Die fokussierte 3D-Ansicht dreht mit den Pfeiltasten um 15°, verschiebt mit Umschalt
  und zoomt mit + / −. Fokus als 2-px-Umriss, Windows-Kontrastdesigns werden unterstützt, Klickziele mindestens 24 × 24 px.
  Das Fenster startet passend zum Arbeitsbereich und merkt sich Größe, Position und Maximiert-Zustand.
- **Verlauf im Detail:** Jeder Stand trägt seine Nummer (#4, passend zu „Stand 4“ beim Export). Ein Klick wählt einen
  Eintrag und zeigt seine Aktionen; Pfeiltasten wechseln, Enter stellt den Stand wieder her. „Vorher zeigen“ vergleicht genau
  diesen Schritt (Stand n−1 ↔ n), auch an älteren Einträgen; jede Änderung beendet den Vergleich. Die Tooltips von
  Rückgängig/Wiederholen nennen den Schritt.
- **Einfügen ohne Maus und Anordnungen:** Im Einfügen-Ausklapper Fläche wählen (z. B. „Oben – Platte, 80 × 50 mm“), Abstand
  zur Flächenmitte eintippen, Enter. „Anordnung“: einzeln, gespiegelt (zwei Elemente, ein gemeinsamer Abstand), Reihe
  (Anzahl, Abstand) oder Raster; das Modellformat hat dafür den Knoten `pattern`.
- **Maßfelder:** Rechnen erst nach 300 ms Tipp-Pause bzw. bei Enter; Rechenausdrücke wie `50+2*0,5` werden als Zahl
  übernommen. Ein geänderter oder mit Enter bestätigter Vorschlagswert gilt als angegeben. Lange Namen bekommen zwei Zeilen.
- **Meldungen** stehen unten links über der Eingabezeile, höchstens drei. Meldungen mit Aktion (z. B. „Rückgängig“) bleiben,
  bis du sie schließt oder weiterarbeitest; Bestätigungen verschwinden nach 5 s (pausiert, solange die Maus darauf ist).
- **Fläche als Kontext:** Klick auf eine Fläche (Werkzeug Drehen) wählt sie; die Eingabezeile zeigt „Fläche: Oben „Lasche
  rechts“, 12 × 16 mm, z = 3“, und Claude bekommt Lage, Normale und Größe mit („hier eine M4-Senkbohrung“).
- **Verlauf:** ab 1360 px Breite offen, darunter zu; die eigene Wahl wird gemerkt. Er öffnet sich nicht von selbst; bei
  geschlossenem Verlauf zeigt die Eingabezeile den Fortschritt. Unter 1200 px liegt er über dem Modell und schließt bei Klick
  ins Modell, Esc oder Fokus in der Eingabezeile.

## Wie die App die Claude-Code-CLI verwendet

Nur bei „Modell erstellen“ und „Änderung anwenden“ ruft das Backend (`server/claude.ts`) die CLI auf:

```
claude -p --output-format json --tools "" --no-session-persistence [--model …]
```

- Der Prompt geht über **stdin**: Formatbeschreibung (`server/prompt.ts`) + Wunsch des Nutzers. Bei einer Änderung zusätzlich die
  aktuelle Modellbeschreibung und die zuletzt eingestellten Parameterwerte.
- Die CLI läuft ohne Werkzeuge in einem leeren temporären Ordner und liefert nur JSON zurück.
- Das Backend prüft die Antwort (Format, Ausdrücke, berechenbare und zusammenhängende Geometrie). Ist sie ungültig, bekommt Claude
  die Fehlerliste genau einmal zur Korrektur zurück. Erst eine gültige Beschreibung erreicht die Oberfläche.
- Mit Bild läuft der Aufruf als `claude -p --input-format stream-json --output-format stream-json --verbose …`: eine
  Nutzernachricht mit Bild- und Textblock; große Bilder werden vorher auf max. 1568 px verkleinert.
- Parameteränderungen, Vorlagen, Speichern/Öffnen und Export laufen komplett lokal, ohne Claude-Aufruf.

## Modellformat `druckteil-modell` v1

JSON mit `parameters` (stabile ID, deutsche Bezeichnung, Einheit, Wert, Grenzen, `source: angegeben|vorschlag`),
`derived` (abgeleitete Maße, z. B. `lichteWeite = bauteilBreite + 2 * spiel`), `constraints` und einem Geometriebaum aus
`box` (optional `rounding`/`chamfer`, `edges: vertical|all`), `cylinder` (optional `diameterTop`, `chamfer`, `rounding`),
`hull`, `hole`, `translate`, `rotate`, `union`, `subtract`.
`hole` ist eine Normbohrung M2–M8: `durchgang`, `kernloch`, `senkkopf`, `zylinderkopf`, `mutter` (Sechskanttasche) oder
`einschmelz` (Gewinde-Einschmelzmutter); die Maße mit Druckzugabe stehen in `src/core/holes.ts`. Maße sind Zahlen oder Rechenausdrücke, die ein eigener Parser
auswertet (`src/core/expr.ts`), also ohne `eval` und ohne generierten JavaScript-Code. Beispiele: `tests/fixtures/`.
Projektdateien (`druckteil-projekt` v1) enthalten Modellbeschreibung + aktuelle Werte.

Koordinaten: mm, Z nach oben, Teil liegt auf z = 0. Der STL-Export nutzt exakt dieselben Dreiecke wie die Vorschau.

## Tests

```bash
npm test             # Kern (Ausdrücke, Validierung, Geometrie, STL, Projekt) + Backend mit CLI-Attrappe
npm run typecheck
npm run acceptance   # Abnahmeablauf gegen die ECHTE CLI (U-Halter, Spiel 0,8, Langlöcher, Speichern, Abstandshalter)
```

`scripts/e2e.mjs` prüft die Abläufe im Browser (67 Prüfungen; Playwright muss installiert sein), z. B. mit der Attrappe:
`CLAUDE_CLI=$PWD/tests/fake-claude.mjs FAKE_CLAUDE_LOG=/tmp/log DRUCKTEIL_SETTINGS=/tmp/dk/settings.json npm start` und dann
`FAKE_CLAUDE_LOG=/tmp/log node scripts/e2e.mjs /tmp/e2e`. `node scripts/ui-check.mjs /tmp/ui` macht Screenshots bei 1024, 1280,
1440 und 1920 px (hell und dunkel) und prüft mit axe-core (WCAG 2.1 AA).

## Grenzen

- Importierte Netze bleiben fest: keine Re-Parametrisierung ihrer Form (z. B. Wandstärke eines importierten Gehäuses ändern).
- Keine echten gedruckten Gewinde und keine Verrundung beliebiger Einzelkanten. Stattdessen gibt es Normbohrungen
  (Kernloch, Muttertasche, Einschmelzmutter) und gerundete/gefaste Quader und Zylinder plus `hull`.
- Eine Generierung gleichzeitig; Dauer hängt von der CLI ab (typisch 20–90 s).
- Die Neuteil-Erkennung ist eine Wortheuristik (z. B. „Erstelle …“, „Ein Halter für …“). Sie fragt nur nach und entscheidet nicht
  selbst; in seltenen Fällen fragt sie unnötig oder gar nicht.
- Elemente platzieren geht nur mit der Maus (Klick oder Ziehen auf das Modell); danach sind alle Werte per Tastatur änderbar.
- Der Verlauf hält bis zu 300 Einträge; ältere fallen heraus.

## Drittkomponenten

STEP-Import nutzt [occt-import-js](https://github.com/kovacsv/occt-import-js) (OpenCascade, LGPL-2.1) als unveränderte
WASM-Datei, die zur Laufzeit geladen wird.
