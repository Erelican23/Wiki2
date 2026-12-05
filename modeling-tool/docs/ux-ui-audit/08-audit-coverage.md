# 08 – Vollständigkeitsnachweis

## J. Was untersucht wurde

### Methode und Umgebung

- **Quellcode vollständig gelesen:** `src/ui/*` (App, TopBar, PromptStrip/StartScreen, Inspector, HistoryPanel, Stage, Dialogs, Viewer in Auszügen, ui, platform, api, state/store, state/actions), `src/core/*` in Auszügen (checks, intent, history, importers, holes, threemf), `server/*` (app, claude, prompt in Auszügen), `electron/*` (main, ipc), `package.json`, `README.md`, `docs/ux-nachaudit.md`, Tests und Skripte.
- **Laufende App:** Vite und Express lokal, Fake-CLI `tests/fake-claude.mjs` mit 4 s Verzögerung, Browser-Modus (Chromium/Playwright). Fenster 1426 × 780 px (Nicolais Breite), außerdem 1000 × 640 sowie 1024, 1280, 1440 und 1920 px, jeweils hell und dunkel.
- **Baseline der vorhandenen Tests:** `tsc` ohne Fehler, Vitest 64/64, E2E `scripts/e2e.mjs` 73/73, `scripts/ui-check.mjs`: axe ohne Verstöße außer `region` (moderat) im Einstellungsdialog.
- **Eigene Messskripte und weitere Screenshots** (nicht im Repo; Pfade wie `rev/shots/…`, `walk.mjs` oder `probe3.mjs` in 05 verweisen auf diese Container-Artefakte, die wichtigsten Bilder liegen unter `img/`): Rundgang (walk), Neues Bauteil und Rückgängig (probe2), Import großer Netze mit Zeitmessung (probe3), Esc in Dialogen (esc), Offline-Backend (offline), Abbruch per curl, große STL-Kugeln mit 28 560, 156 240 und 230 520 Dreiecken.
- **Unabhängiges Gegenreview:** eigener Subagent ohne Kenntnis der Bewertungsabsichten. Er hat drei eigene Playwright-Durchläufe gemacht, 16 Behauptungen stichprobenartig geprüft, 6 neue Befunde geliefert und rund 20 Korrekturen vorgeschlagen.
- **Recherche:** eigener Subagent, Websuche und Abruf, ca. 117 Quellen. Bei einigen Seiten war das Abrufkontingent erschöpft; sie sind in 02 mit „nein“ gekennzeichnet.

### Untersuchte Screens und Ansichten

| Ansicht | geprüft | Beleg |
|---|---|---|
| Startansicht (leer, mit Fehler, während Generierung, mit Bild) | ja | img/01-start-1426.jpg, img/11-rohe-fehlermeldung.jpg |
| Modellansicht mit Verlauf, Bauteil-Spalte, Werkzeugleiste | ja | img/02-modell-1426.jpg, img/04-verlauf-nach-ki-aenderung.jpg |
| Ungültige Eingabe und Grenzverletzung | ja | img/03-ungueltige-eingabe.jpg |
| Rückfrage (im Verlauf und als Modus der Eingabezeile) | ja | img/05-rueckfrage-modus.jpg |
| Neuteil-Hinweis | ja | walk |
| Einfügen-Ausklapper, Messen, Schnitt, Vergleich | ja | img/06-einfuegen.jpg, Gegenreview rev/shots/06–09 |
| Dialoge: Tastenkürzel, Einstellungen, Vorlagen, 3MF-Auswahl | ja | img/08-kuerzel-dialog.jpg, rev/shots/13, 17 |
| Projekt öffnen (gültig, fremd, kaputt), Drag & Drop (Browser) | ja | rev/shots/12, 15, 16 |
| Dunkelmodus | ja | img/12-dunkel-modell.jpg |
| Kleinstes Fenster 1000 × 640 | ja | img/07-verlauf-ueberdeckt-1000x640.jpg |
| Import großer Netze | ja | img/09-import-abbruch-230k.jpg |
| Bauteil-Spalte ausgeblendet | ja | walk |
| Electron-Fenster, Installer, Titelleiste, Dateidialoge | **nein** | nur Code (electron/main.ts, ipc.ts) |

### Untersuchte Funktionen und Arbeitsabläufe

Neues Teil per Text (mit Phasen, Abbruch und Fehler), Rückfrage beantworten, Folgeänderung per Text, Neuteil-Erkennung, Vorlage laden, Maße ändern (Tippen, Pfeiltasten, ungültig, Grenze, Zurücksetzen, Schloss), Verlauf (Gruppierung, Zurück zu hier, Vergleich), Rückgängig über Bauteilgrenzen, Elemente einfügen, Messen, Schnitt, Ansichten und Anzeige, Import STL/3MF/STEP und Skalieren, Speichern und Öffnen (Browser-Modus), Export STL/3MF (Browser-Download), Einstellungen (Farbschema, CLI, Toleranzen), automatische Sicherung und Wiederherstellung, Offline-Backend, Tastaturnavigation (Tab-Reihenfolge, Fokusstile, Kürzel), Schriftgrößen-Inventar und Klickzielgrößen.

### Geprüfte Zustände

Initial, leer, Laden (Generierung, Berechnung, Import, Wiederherstellung), Erfolg, Fehler (Validierung, CLI-Fehler, simulierter Limit-Fehler, Backend offline, kaputte Datei, Import-Zeitlimit), deaktiviert, Hover und Fokus (Fokusstile gemessen), aktiv (Werkzeuge), lange Operationen (Import 30 s, Generierung), teilweise fehlgeschlagen (Korrekturrunde im Server-Log), Wettlauf während der Generierung (Gegenreview). **Nicht anwendbar:** fehlende Berechtigungen (keine Rollen). **Nicht geprüft:** echter Verbindungsabbruch der CLI mitten in der Antwort.

### Geprüfte Plattformen

Chromium unter Linux (Browser-Modus der App) mit Windows-ähnlichen Fensterbreiten. **Nicht geprüft:** Windows 11, Electron-Build, 125 % Skalierung in echt, Windows-Kontrastdesign in echt (nur aus dem Code abgeleitet), Mehrmonitorbetrieb.

## I. Statistik

- **Gesamtanzahl Maßnahmen:** 71
- **Je Empfehlungsklasse:** P0: 2, P1: 15, P2: 20, P3: 26, P4: 8
- **Je Aufwandsklasse:** Trivial: 18, Minimal: 32, Medium: 18, Groß: 3, Extrem: 0
- **Entfernen (Funktionen/Elemente):** 2 (UX-038, UX-056)
- **Vereinfachen:** 5 (UX-005, UX-011, UX-038, UX-043, UX-052)
- **Hinzufügen (neue Funktionen):** 17 (UX-007, UX-008, UX-009, UX-012, UX-020, UX-024, UX-025, UX-029, UX-037, UX-040, UX-041, UX-050, UX-058, UX-060, UX-061, UX-062, UX-070)
- **Je Maßnahmenart (Mehrfachnennung):** Verbessern: 45, Hinzufügen: 17, Vereinfachen: 5, Umstrukturieren: 4, Ersetzen: 2, Entfernen: 2, Neuentwickeln: 1
- **Maßnahmen mit Abhängigkeiten:** 56
- **Davon mit zwingender Voraussetzung:** 3
- **Ersetzte Übergangsmaßnahmen:** 7
- **Maßnahmenpakete:** 9

## Ergebnisse des kritischen Gegenreviews (Phase 8)

**Bestätigt (16 Stichproben):** UX-001 bis UX-004, UX-009, UX-010, UX-013, UX-019, UX-021, UX-023, UX-032, UX-034 (teilweise), UX-039, UX-043, UX-047 (teilweise), UX-063.

**Korrigiert:**
- UX-018: verwechselte Messung. Die 19 px sind die innere Trefferfläche der Maßfelder, nicht die Chips.
- UX-047: Brücken werden schon gemeldet, das Problem sind Fehlalarme. Klasse jetzt P2.
- UX-034: Der Verlauf öffnet sich nach einer KI-Generierung von selbst. Das Problem ist das uneinheitliche Verhalten.
- 03: fehlender Verweis und doppelte Nummer 5.13 behoben.
- Widerspruch zu UX-001 zwischen 06 und 07 aufgelöst.

**Übernommene Änderungen an Klasse oder Aufwand:**
- UX-030: P2 → P1
- UX-047: P3 → P2
- UX-025: P2 → P3
- UX-009: Minimal → Medium
- UX-036: Trivial → Minimal, übernimmt UX-053
- UX-001: auf einen echten Sofortfix verkleinert

**Neu aufgenommen:** UX-066 (KI-Ergebnis im falschen Bauteil, ersetzt UX-014), UX-067 (gezogenes Projekt speichert vermutlich falsch, ★), UX-068 (zwei Wahrheiten für Bohrungsmaße), UX-069 (stille Speicherfehler, nicht atomar), UX-070 (weiße Seite bei Renderfehler), UX-071 (Vergleich zeigt den falschen Stand).

**Folgeprobleme nach vollständiger Umsetzung:** 14 genannt, alle eingearbeitet. Sie stehen als Lösung oder Kriterium in UX-009, UX-011, UX-027, UX-028, UX-036, UX-043 und UX-066 sowie als Konflikte in 06.

**Nicht übernommen:** die Senkung von 5.2 auf 6. Das Dokumentmodell ist schon in 5.3 und 5.11 angerechnet. Eine doppelte Anrechnung würde die IA schlechter machen, als sie im Alltag wirkt.

**Zweiter Durchlauf:** Die 14 Folgeprobleme wurden einzeln gegen den ergänzten Katalog geprüft. Daraus ergaben sich keine weiteren substanziellen Maßnahmen, nur die eingearbeiteten Kriterien. Ein dritter Review-Durchlauf mit einem frischen Subagenten wurde nicht gemacht. Das ist eine bewusste Grenze, keine Garantie, dass nichts mehr fehlt.

## Nicht überprüfbare Bereiche

| Bereich | Warum nicht | Betroffene Maßnahmen | Wie schließen |
|---|---|---|---|
| Qualität und Dauer der echten Generierung | keine angemeldete CLI im Container | UX-012, UX-028, UX-040 | Prüfsatz auf dem PC per Remote Control |
| Electron-Fenster bei 125 %, Titelleiste, Startgröße | keine Windows-Umgebung | UX-021, UX-033, UX-009 | manueller Start der .exe |
| Speichern nach Drag & Drop, Schreibfehler | Electron-IPC nicht ausgeführt | UX-067, UX-069 | ★-Kriterien auf dem PC |
| Übergabe an Bambu Studio, Herkunftsdialog | kein Bambu Studio | UX-031, UX-062 | Test mit laufendem und geschlossenem Bambu Studio |
| Windows-Kontrastdesign | nur Code-Analyse | UX-017 | Playwright-Emulation `forced-colors` oder Windows-Einstellung |
| Screenreader (NVDA/Narrator) | nicht getestet | UX-064, UX-041 | Durchlauf mit NVDA |
| Echter Text des Limit-Fehlers der CLI | nur nachgestellt | UX-010 | Protokoll (UX-050) im Alltag |

## Verbleibende Annahmen und Unsicherheiten

- **Nutzerbasis = eine Person.** Alle Prioritäten beziehen sich auf Nicolais Kontext. Bei Weitergabe würden UX-061, UX-029 und UX-012 wichtiger.
- **Wartezeit 20–90 s** stammt aus dem README, nicht aus eigener Messung.
- **Druckraumangaben** für P1P und X1E sind nicht offiziell bestätigt (02).
- **Annahme in UX-021:** Bei 1920 × 1080 und 125 % ragt das Fenster unter die Taskleiste. Das ist nur gerechnet, nicht beobachtet.
- **Expertenbewertung, kein Nutzertest.** Die Noten in 03 sind begründete Einschätzungen, keine Messwerte.

## Ist der Katalog verbindliche Umsetzungsgrundlage?

**Ja, für die Schritte 1 bis 3 und 5 bis 7 aus 07.** Diese Maßnahmen beruhen auf eigener Beobachtung oder eindeutigem Code und haben prüfbare Kriterien.

**Mit Vorbehalt für Schritt 4 (Generierungsablauf).** UX-028 und UX-040 hängen davon ab, wie sich die echte CLI verhält. Vorher sollte UX-012 einmal auf dem PC laufen.

Die ★-Kriterien müssen auf dem PC bestätigt werden. Bestätigt sich UX-067, wird es P0.
