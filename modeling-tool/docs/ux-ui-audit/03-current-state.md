# 03 – Bewertung des Ist-Zustands (MorphSmith 0.7.0)

Stand: 5. Dezember 2026, Branch `main` (Commit 6b4a1eb, PR 6 gemergt). Untersucht wurden der Quellcode, die Dokumentation, die vorhandenen Tests und die laufende App im Browser-Modus. Die App lief lokal mit Vite und Express und mit der Fake-CLI aus `tests/` (4 s Verzögerung pro Antwort). Das Fenster war 1426 × 780 px groß, wie bei Nicolai. Geprüft wurde zusätzlich bei 1000 × 640, 1024, 1280, 1440 und 1920 px, jeweils hell und dunkel. Für alle Abläufe gibt es eigene Playwright-Skripte. Die Belege stehen in [08-audit-coverage.md](08-audit-coverage.md).

**Wichtigste Einschränkung:** Geprüft wurde nicht mit der echten Claude-CLI und nicht mit der gebauten Windows-.exe. Die Qualität der Generierung, die echte Wartezeit, das Electron-Fensterverhalten bei 125 % Skalierung und die Übergabe an Bambu Studio konnte ich deshalb nicht selbst beobachten. Diese Punkte bewerte ich nur über den Code und über Quellen, oder ich lasse sie offen.

## Zur Note 7,9 aus dem Nachaudit

Das Nachaudit nennt seinen Interessenkonflikt selbst. Diese Prüfung kommt unabhängig davon zu einem deutlich niedrigeren Wert. Der Grund ist nicht, dass das Nachaudit falsch beobachtet hätte. Es hat drei Dinge nicht geprüft:

1. **Datenintegrität über mehrere Bauteile hinweg.** Der Ablauf „Neues Bauteil“ verliert Arbeit, und der Hinweistext behauptet dabei das Gegenteil (UX-001). Die automatische Sicherung kann still scheitern (UX-002).
2. **Realistische Datenmengen.** Ein Netz mit 156 000 Dreiecken braucht 21 s pro Größenänderung. Ab etwa 230 000 Dreiecken bricht der Import ab (UX-006, UX-007).
3. **Zustände abseits des glücklichen Pfads.** Ein KI-Ergebnis landet im falschen Bauteil, wenn man während der Wartezeit wechselt (UX-066, im Gegenreview gefunden). Abbrechen gibt die CLI nicht frei (UX-003). Esc schließt Dialoge erst beim zweiten Druck, obwohl das Nachaudit genau das als behoben führt (UX-004). Eine offene Rückfrage schaltet die Eingabezeile still in einen Antwortmodus (UX-005).

Die gestalterischen Verbesserungen von 0.6.0 sind real und bleiben in dieser Bewertung erhalten. Dazu gehören die Werkbank-Aufteilung, ein einziger Verlauf, die Werkzeugleiste, die Farbdisziplin und Radix-Komponenten.

## Bewertung je Kategorie

Skala laut Auftrag: 0–2 grundlegende Defizite · 3–4 deutlich verbesserungsbedürftig · 5–6 funktional, aber mit relevanten Schwächen · 7–8 gut · 9 sehr gut · 10 keine relevanten Defizite.

| Kategorie | Note | Begründung (konkrete Beobachtungen) |
|---|---:|---|
| 5.1 Produktkonzept und Funktionsumfang | 6 | Der Kern ist stark: Beschreiben, dann ein parametrisches Modell, dann Maße ändern, dann an Bambu übergeben. Das löst ein echtes Maker-Problem ohne CAD-Kenntnisse. Normbohrungen per Klick, Druckzugaben in `holes.ts` und der Verlauf mit Vergleich heben MorphSmith von CADAM und MakerWorld Customize ab. Es fehlt Kontext, der für den Zweck zentral ist: Drucker und Druckraum (UX-008), Muster und Spiegeln (UX-025). Ob die Generierung zuverlässig ist, wird nicht gemessen (UX-012). Wenig Ballast; einzelne Elemente haben keine Wirkung, etwa „Vorschläge übernehmen“ (UX-038). |
| 5.2 Informationsarchitektur und Navigation | 7 | Klare Dreiteilung, ein Projektmenü, eine Primäraktion, wenige Ebenen. Schwächen: Die Startansicht ist 948 px hoch und das Weiterarbeiten liegt unter dem Falz (UX-026). Die Begriffe Projekt, Bauteil, Modell und Teil wechseln (UX-052). Bei 1426 px Fensterbreite startet die App ohne Verlauf (UX-034). |
| 5.3 User Experience und Arbeitsabläufe | 5 | Maße ändern geht schnell: gemessen 100 ms bis zur Anzeige, dazu Pfeiltasten, Regler, Reset und Schloss. Die Abläufe um die Generierung haben aber mehrere Fallen. Datenverlust bei „Neues Bauteil“ (UX-001). Eine Rückfrage blockiert still die Eingabezeile (UX-005). Abbrechen blockiert die nächste Anfrage (UX-003). Nach einem Fehler ist der Prompt weg (UX-063). Maße, die während der Wartezeit geändert werden, gehen unter (UX-014). Platzieren funktioniert nur per Maus und ohne Muster (UX-024, UX-025). |
| 5.4 Visuelles Design | 7 | Ruhig, eigenständig und funktional. Mattes Grau, Petrol nur für Aktionen, Orange nur für Maße, kaum Dekor, keine überflüssigen Karten. Schwächen: Unter Verlaufseinträgen bleiben Lücken für unsichtbare Aktionen (UX-019). Die Vorschlagsleiste ist das lauteste Element der Bauteil-Spalte, obwohl ihr Knopf nichts Sichtbares bewirkt (UX-038). Der Fehlerzustand im Zahlenfeld ist unsauber (UX-045). Die Kürzelübersicht ist schwer lesbar (UX-057). |
| 5.5 Komponenten und Designsystem | 6 | Es gibt Tokens, ein Knopfsystem und Radix für Menüs und Dialoge. Die Tooltip-Kopplung am Schließen-Knopf macht Esc kaputt (UX-004). Die Tokens sind in px, die Schriftrampe ist 11–15 px (UX-016, UX-055). Fokus ist nur über box-shadow gelöst (UX-017). Zahlenfelder haben keine Spinbutton-Semantik (UX-064). Die Toolbar hat keine Pfeiltasten-Navigation (UX-065). |
| 5.6 Interaktionen und Anwendungszustände | 4 | Gut gelöst: ungültige Eingaben mit „letztem gültigem Stand“, „Eingabe verwerfen“, Laufzeitanzeige und Fehlerdetails. Schwach: Der Offline-Zustand wird nicht erkannt, die Anzeige bleibt auf „Claude bereit“ (UX-036). Die lange Generierung hat keine Phasen (UX-022). Nach der Wiederherstellung gibt es einen Mischzustand (UX-051). Die Plakette ist bei ausgeblendeter Spalte wirkungslos (UX-032). Meldungen mit Rettungsaktion verschwinden nach 9 s (UX-027). Das Gegenreview fand zusätzlich: Ein KI-Ergebnis landet im falschen Bauteil, wenn man während der Wartezeit wechselt (UX-066). Einen Schutz vor Renderfehlern gibt es nicht (UX-070). Der Vergleich veraltet still (UX-071). |
| 5.7 Barrierefreiheit | 4 | axe meldet einen leichten Befund. Alle Symbolknöpfe sind benannt, und es gibt einen Sprunglink. Es fehlt aber Grundlegendes: Die Oberfläche lässt sich nicht zoomen (UX-009). Windows-Kontrastdesigns machen den Fokus unsichtbar (UX-017). Maßfelder sind nur auf 64 × 19 px klickbar, obwohl der Rahmen 93 × 28 px groß ist; die Plakette ist 22 px hoch (UX-018). Platzieren und 3D-Ansicht gehen nur mit der Maus (UX-024, UX-041). Esc braucht in allen vier Dialogen zwei Drücke (UX-004). Viel Text ist 11–12 px groß (UX-016). Nach der Skala ist das deutlich verbesserungsbedürftig. |
| 5.8 Responsive Design und Plattformintegration | 5 | Bei 1024 px ist nichts abgeschnitten. Die Mausbelegung entspricht Bambu Studio: links drehen, rechts verschieben. Es fehlen Windows-Konventionen: Fenstertitel mit Dokument (UX-033), Dateiendung und Dateizuordnung (UX-020), Fenstergröße passend zum Arbeitsbereich und Merken (UX-021), Zoom (UX-009). Bei 1000 × 640 verdeckt der Verlauf die Eingabezeile (UX-035). Touch und Mobilgeräte sind ohne Nutzungskontext und werden deshalb nicht bewertet. |
| 5.9 Performance und wahrgenommene Geschwindigkeit | 5 | Parametrische Teile sind schnell: Maßänderung bis Anzeige 100 ms, Druckbarkeitsprüfung 0,5 s. Importierte Netze sind langsam. Gemessen mit 156 000 Dreiecken: Import 30 s, Größenänderung 21 s. Mit 230 000 Dreiecken bricht der Import ab (UX-006, UX-007). Die Wartezeit der Generierung (20–90 s laut README) ist vom Modell bestimmt; die Oberfläche könnte sie besser begleiten (UX-022, UX-037). |
| 5.10 Sprache und UX Writing | 6 | Überwiegend klares, handlungsorientiertes Deutsch. Mehrere Texte sind aber falsch oder für Entwickler geschrieben: „bleibt im Verlauf erhalten“ (UX-001), „Werte haben Claude ergänzt“ bei Vorlagen (UX-023), „Läuft npm start?“ und „Fehler 502“ (UX-010), „nicht gespeichert, automatisch gesichert“ (UX-044), dazu wechselnde Begriffe (UX-052). |
| 5.11 Vertrauen, Sicherheit und Datenintegrität | 3 | Wiederholbarer stiller Datenverlust bei einem normalen Ablauf (UX-001). Die automatische Sicherung kann still scheitern (UX-002). Beim Schließen gibt es keine Absicherung (UX-013). Herkunftsangaben sind falsch (UX-023). Positiv: Der Verlauf stellt nicht destruktiv wieder her, „Zurück zu hier“ ist selbst rückgängig machbar, und die Fehlerdetails sind transparent. |
| 5.12 Technische UI-Architektur | 6 | Der Kern ist sauber und gut getestet: eigener Ausdrucksparser ohne `eval`, Validierung, Korrekturrunde, 64 Unit-Tests. In der Oberfläche gibt es einen schlanken Store. Die Befehlsschicht `actions.ts` (34 KB) hat keine Unit-Tests und ist die Ursache mehrerer Zustandsfehler (UX-030). CSS ist global und in px gehalten (UX-055). Das Projektformat bläht sich auf (UX-048). |
| 5.13 Anwendungsspezifisch: 3D-Druck-Tauglichkeit | 5 | Gut: Druckbarkeitsprüfung, Normbohrungen mit Druckzugabe, Toleranzprofil, 3MF mit Einheit, Übergabe an den Slicer. Es fehlt: Druckraum und Druckerprofil (UX-008). Befunde werden nicht im Modell gezeigt (UX-015). Horizontale Bohrungen lösen Fehlalarme aus, Brücken und Elefantenfuß fehlen (UX-047). Die Übergabe bei laufendem Bambu Studio ist nicht abgesichert (UX-031). Die Zugabe für Schraubenlöcher gilt nur für Claude, nicht beim Einfügen (UX-068). |
| 5.14 Anwendungsspezifisch: KI-Interaktion | 5 | Gut: Rückfragen, markierte Vorschlagswerte, Änderungsliste nach jeder KI-Änderung, Schloss, Bildeingabe. Schwach: Es wird nicht gemessen, wie gut die Generierung ist (UX-012). Grenzen werden nicht kommuniziert (UX-029). Der Schutz manueller Werte hängt vom Modell ab (UX-028). Ortsbezug ist nur in Worten möglich (UX-040). |

**Gesamteindruck: 5,2 von 10** (ungewichteter Mittelwert der 14 Zeilen). Der Entwurf lag bei 5,4. Das Gegenreview hat 5.6 und 5.7 begründet um je einen Punkt gesenkt; für 5.2 schlug es ebenfalls eine Senkung vor, die ich nicht übernommen habe, weil das Dokumentmodell schon in 5.3 und 5.11 angerechnet ist. Gewichtet man Datenintegrität und Arbeitsabläufe höher, was bei einem Werkzeug mit KI-Wartezeiten angemessen ist, landet man bei etwa 5. Die Oberfläche selbst liegt bei etwa 7. Den Abstand machen fehlerhafte Abläufe und Zustände aus, nicht die Optik.

## Bereiche, die nicht numerisch bewertet werden

- **Offline-Betrieb ohne Netz:** Das gilt nur für die CLI. Lokal arbeitet alles ohne Netz, und das wurde geprüft: Maße, Vorlagen, Import, Export.
- **Fehlende Berechtigungen:** nicht anwendbar, es gibt keine Benutzerrollen. Dateisystemrechte wurden nicht geprüft.
- **Touch, Hoch- und Querformat:** nicht anwendbar, Desktop-Werkzeug ohne Touch-Nutzungskontext.
- **Mehrmonitorbetrieb:** nur über den Code beurteilt (UX-021), nicht getestet.
- **Echte Generierungsqualität:** nicht bewertet, siehe UX-012.

## Was erhalten bleiben soll

Diese Lösungen sind gut begründet und sollten bei jedem Umbau bleiben:

- Werkbank-Aufteilung und eine einzige Primäraktion
- Mausbelegung wie in Bambu Studio
- Orthografische Ansicht mit Maßketten
- Farbregel: Petrol für Aktionen, Orange für Maße
- Nicht destruktives „Zurück zu hier“
- Änderungsliste nach jeder KI-Änderung
- Validierung mit Korrekturrunde im Backend
- Eigener Ausdrucksparser
- Normbohrungen aus einer Tabelle
- Vorschau auf dem letzten gültigen Stand bei ungültiger Eingabe
- Vorlagen ohne Wartezeit
