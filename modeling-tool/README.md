# Druckteil-Konstrukteur (Prototyp)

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
- Parameteränderungen, Speichern/Öffnen und STL-Export laufen komplett im Browser, ohne Claude-Aufruf.

## Modellformat `druckteil-modell` v1

JSON mit `parameters` (stabile ID, deutsche Bezeichnung, Einheit, Wert, Grenzen, `source: angegeben|vorschlag`),
`derived` (abgeleitete Maße, z. B. `lichteWeite = bauteilBreite + 2 * spiel`), `constraints` und einem Geometriebaum aus
`box`, `cylinder`, `translate`, `rotate`, `union`, `subtract`. Maße sind Zahlen oder Rechenausdrücke, die ein eigener Parser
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

## Grenzen des Prototyps

- Nur Quader und Zylinder (keine Fasen, Rundungen, Hüllen); Langlöcher werden aus Quader + 2 Zylindern gebaut.
- Eine Generierung gleichzeitig; Dauer hängt von der CLI ab (typisch 20–90 s).
