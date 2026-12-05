# Druckteil-Konstrukteur

Lokale Web-App: funktionale 3D-Druckteile (Halterungen, Winkel, Abstandshalter, kleine Gehäuse) per deutschem Prompt entwerfen,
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
npm run dist       # erzeugt release/Druckteil-Konstrukteur-Setup-<version>.exe
```

Der Installer legt Startmenü- und Desktop-Verknüpfung an und braucht keine Administratorrechte. Er ist nicht signiert,
daher zeigt Windows SmartScreen beim ersten Start „Weitere Informationen → Trotzdem ausführen“.
`npm run desktop` startet die Desktop-Version ohne Installer (zum Testen).

In der Desktop-App läuft das Backend im Hauptprozess von Electron auf einem freien Port, nur auf 127.0.0.1 erreichbar.
Die Claude-CLI wird automatisch gesucht, in dieser Reihenfolge: eigener Pfad aus den Einstellungen, `CLAUDE_CLI`, `PATH`,
dann die neueste CLI der Claude-Desktop-App (`%APPDATA%\Claude\claude-code\<version>\…\claude.exe`). Die Einstellungen
(Klick auf die CLI-Anzeige oben links) liegen in `%APPDATA%\Druckteil-Konstrukteur\settings.json`.
Ohne CLI funktionieren Öffnen, Maßänderungen und STL-Export weiter.

## Funktionen

- **Assistent (links):** neues Bauteil oder Änderung per Text, optional mit Foto/Skizze (Knopf, Strg+V oder ins Fenster ziehen).
  Rückfragen mit Antwort-Schaltflächen, Fortschritt mit Abbrechen, Änderungsliste je Schritt mit „Rückgängig“ und „Vorher/Nachher“.
- **3D-Ansicht (Mitte):** Iso/Oben/Vorne/Seite (1–4, F), Maßlinien, Kanten, Druckplatte, **Schnitt** entlang X/Y/Z,
  **Messen** (M; zwei Punkte, Ecken rasten ein, Esc beendet), Vergleich mit früherem Stand als orange Überlagerung.
- **Parameter (rechts):** Suche, Gruppen, Schieberegler, Pfeiltasten (Umschalt = ×10), Zurücksetzen, Vorschlagswerte übernehmen,
  **Sperren** (Claude darf gesperrte Maße nicht ändern), abgeleitete Maße, **Druckbarkeits-Check** (Körper, Auflage, Überhänge, dünnste Stelle).
- **Elemente (Reiter rechts):** Durchgangsbohrung, Senkbohrung, Zylinderkopf-Senkung, Muttertasche, Einschmelzmutter, Kernloch
  (M2–M8), rundes Loch, Langloch, Rechtecktasche, Zapfen per **Drag & Drop** (oder Klick + Klick) auf eine ebene, achsparallele
  Fläche. Die Fläche wird einem Quader bzw. einer Zylinder-Stirnseite im Modell zugeordnet; die Position wird als Abstand zur
  Flächenmitte als Formel gespeichert und wandert bei Maßänderungen mit. Elemente lassen sich rechts wieder entfernen (×).
- **Import:** STL (binär/ASCII), OBJ, 3MF und STEP (über OpenCascade/occt-import-js, WASM, offline). Das Netz wird mittig auf die
  Druckplatte gestellt, auf Geschlossenheit geprüft und als fester Grundkörper (`mesh`-Knoten) mit Skalierung und Drehung als
  Parameter übernommen. Bohrungen/Anbauten per Drag & Drop (feste Koordinaten) oder per Prompt; Claude bekommt nur die Kenndaten
  (Hüllbox, Dreiecke), nicht das Netz. Das Netz wird in der Projektdatei eingebettet. Modelle mit Netz rechnen in einem Web Worker
  mit 30 s Zeitlimit; bei Überschreitung bleibt der letzte gültige Stand stehen.
  3MF: auch komprimierte Projekte aus Bambu Studio, OrcaSlicer und PrusaSlicer; Komponenten (auch in Unterdateien) und
  Transformationen werden angewandt, Negativvolumen (Minuskörper) abgezogen, Modifier- und Stützvolumen ignoriert, die Einheit beachtet; ist im Slicer der Vasenmodus aktiv, weist der Import darauf hin (der Hohlraum steckt dann nicht in der Form). Bei mehreren
  Objekten wählst du eines oder übernimmst alle zusammen.
- **Vorlagen:** 8 sofort bearbeitbare Bauteile ohne Wartezeit.
- **Dateien:** Projekt speichern/öffnen (Strg+S/O, zuletzt geöffnet), automatische Sicherung, Rückgängig/Wiederholen (Strg+Z/Y),
  Export **STL** und **3MF** (mm), **Im Slicer öffnen** (Bambu Studio, OrcaSlicer, PrusaSlicer, Cura werden gefunden).
- **Einstellungen:** CLI-Pfad (automatisch erkannt), Modell, **Toleranzprofil** (Passungen, Schraubenspiel, Düse; geht an Claude), Slicer, Design.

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

`scripts/e2e.mjs` prüft denselben Ablauf im Browser (Playwright muss installiert sein), z. B. mit der Attrappe:
`CLAUDE_CLI=$PWD/tests/fake-claude.mjs FAKE_CLAUDE_LOG=/tmp/log npm start` und dann `FAKE_CLAUDE_LOG=/tmp/log node scripts/e2e.mjs /tmp/e2e`.

## Grenzen

- Importierte Netze bleiben fest: keine Re-Parametrisierung ihrer Form (z. B. Wandstärke eines importierten Gehäuses ändern).
- Keine echten gedruckten Gewinde und keine Verrundung beliebiger Einzelkanten. Stattdessen gibt es Normbohrungen
  (Kernloch, Muttertasche, Einschmelzmutter) und gerundete/gefaste Quader und Zylinder plus `hull`.
- Eine Generierung gleichzeitig; Dauer hängt von der CLI ab (typisch 20–90 s).

## Drittkomponenten

STEP-Import nutzt [occt-import-js](https://github.com/kovacsv/occt-import-js) (OpenCascade, LGPL-2.1) als unveränderte
WASM-Datei, die zur Laufzeit geladen wird.
