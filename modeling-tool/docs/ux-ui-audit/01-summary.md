# 01 – Management Summary: unabhängiges UX/UI-Audit MorphSmith 0.7.0

Stand 5. Dezember 2026 · Branch `main` (6b4a1eb) · Expertenaudit ohne Nutzertest · Es wurde kein App-Code geändert.

## Ergebnis in einem Satz

**MorphSmith sieht aus wie ein gutes Werkzeug, verhält sich abseits des glücklichen Pfads aber noch nicht so: 5,2 von 10.** Die Oberfläche liegt bei etwa 7, Abläufe und Zustände bei etwa 4–5. Die 7,9 aus dem Nachaudit 0.6.0 waren eine Selbstbewertung und halten einer unabhängigen Prüfung nicht stand.

## Was für eine Anwendung ist das?

- **Kategorie:** Windows-Desktop-Werkzeug zum KI-gestützten parametrischen Konstruieren funktionaler 3D-Druckteile. Es ist eine Mischung aus Text-zu-CAD (wie Zoo und CADAM), Parameter-Customizer (wie OpenSCAD und MakerWorld Customize) und Vorbereitung für den Slicer.
- **Einsatzzweck:** Ein Halter, Winkel, Clip oder Gehäuse wird in Worten beschrieben. Danach werden die Maße korrigiert, Normbohrungen gesetzt, und das Teil geht ohne CAD-Kenntnisse in Bambu Studio.
- **Zielgruppe:** belegt nur ein Nutzer, Nicolai. Er ist Maker mit Bambu-Drucker, arbeitet unter Windows mit 125 % Skalierung, das Fenster ist etwa 1426 px breit, und er formuliert auf Deutsch. Weitere Nutzer sind eine Annahme.
- **Kernaufgaben:** neues Teil beschreiben, Maße anpassen, Bohrungen setzen, heruntergeladene Netze auf Maß bringen, an den Slicer übergeben, später ein altes Teil wiederfinden und abwandeln.

## Größte Schwachstellen

1. **Stiller Datenverlust (P0).** Wer zweimal per Text ein neues Bauteil anlegt, verliert das erste endgültig. Der Hinweis dabei sagt: „Das jetzige bleibt im Verlauf erhalten“ (UX-001). Die automatische Sicherung scheitert rechnerisch ab etwa 210 000 Dreiecken still (Server-Limit 10 MB, gemessen 48 Byte pro Dreieck), während die Kopfzeile „automatisch gesichert“ zeigt (UX-002).
2. **Generierungsablauf mit Fallen (P1).** Ein KI-Ergebnis landet im falschen Bauteil, wenn man während der Wartezeit eine Vorlage lädt (UX-066). Eine offene Rückfrage schaltet die Eingabezeile still in einen Antwortmodus (UX-005). „Abbrechen“ beendet den CLI-Prozess nicht, und die nächste Anfrage wird abgelehnt (UX-003). Nach einem Fehler ist der Prompt weg (UX-063).
3. **Importierte Netze sind zu langsam (P1).** Bei 156 000 Dreiecken dauert jede Größenänderung 21 s. Bei 230 000 Dreiecken bricht der Import ab (UX-006, UX-007).
4. **Druckkontext fehlt (P1).** Es gibt weder Drucker noch Druckraum. Ein 400-mm-Teil gilt als druckbar bis auf Hinweise zu Auflage und Überhang (UX-008). Die Zugabe für Schraubenlöcher wirkt beim Einfügen nicht (UX-068).
5. **Barrierefreiheit und Windows-Integration (P1/P2).** Die Oberfläche lässt sich nicht zoomen (UX-009). Esc schließt Dialoge erst beim zweiten Druck (UX-004). Im Kontrastdesign ist der Fokus unsichtbar (UX-017). Fenstertitel und Dateizuordnung fehlen (UX-033, UX-020).
6. **Unbekannte Kernqualität.** Wie oft ein Prompt beim ersten Mal ein brauchbares Teil liefert, wird nicht gemessen (UX-012).

## Was gut ist und bleiben soll

- Werkbank-Aufteilung, ruhige Optik und eine strenge Farbregel.
- Mausbelegung wie in Bambu Studio.
- Sofortige Maßänderung (100 ms).
- Nicht destruktives „Zurück zu hier“.
- Änderungsliste nach jeder KI-Änderung.
- Validierung mit Korrekturrunde.
- Eigener Ausdrucksparser ohne `eval`.
- Normbohrungen mit Druckzugabe.
- Vorlagen ohne Wartezeit.

## Empfohlener Ansatz

**Struktureller Umbau (Ansatz 2), keine Neuentwicklung.** Kern und Aufteilung tragen. Die Ursachen der schweren Fehler liegen in zwei Strukturen:

- **Dokumentmodell:** ein Projekt plus ein einziger Rettungsplatz. Es wird ersetzt durch eine **Bauteilbibliothek**, in der jedes Teil automatisch gespeichert ist (UX-011).
- **Generierungsablauf:** implizite Modi, kein echter Abbruch, keine Bindung an das Dokument. Er wird ersetzt durch einen getesteten Zustandsautomaten (UX-030, UX-066, UX-005, UX-022).

Vorher kommt ein Sofortpaket aus kleinen Maßnahmen, die die Fallen schließen (Paket A).

## Zahlen

**71 Maßnahmen:**

- nach Empfehlungsklasse: 2 × P0, 15 × P1, 20 × P2, 26 × P3, 8 × P4
- nach Aufwand: 18 × Trivial, 32 × Minimal, 18 × Medium, 3 × Groß, keine Extrem
- 9 Pakete, 8 Umsetzungsschritte
- 7 Übergangsmaßnahmen, die später durch umfassendere ersetzt werden

Neue Funktionen nur mit konkretem Bezug zum Zweck (17 × „Hinzufügen“). Bewusst nicht empfohlen: Baugruppen, Varianten-Generierung, automatische Ausrichtung, Touch- und Mobilversion, Auto-Update.

## Wichtigste Einschränkung

Nicht geprüft habe ich die echte Claude-CLI, die gebaute .exe unter Windows und die Übergabe an Bambu Studio. Die zugehörigen Kriterien sind in 05 mit ★ markiert. Ein kurzer Lauf auf Nicolais PC über Remote Control würde sie schließen: Prüfsatz UX-012, Drag & Drop beim Speichern (UX-067), Fenstergröße bei 125 % (UX-021), laufendes Bambu Studio (UX-031).

## Dokumente

| Datei | Inhalt |
|---|---|
| [02-industry-research.md](02-industry-research.md) | Vergleichsprodukte, Standards und Best Practices mit ca. 117 Quellen |
| [03-current-state.md](03-current-state.md) | Bewertung von 14 Kategorien, Begründungen |
| [04-target-state.md](04-target-state.md) | Ansatzvergleich, Zielzustand mit Skizzen, Restprobleme |
| [05-improvements.md](05-improvements.md) | Übersicht, Checkliste, alle 71 Maßnahmen im Detail |
| [06-dependencies.md](06-dependencies.md) | Voraussetzungen, Konflikte, Ersetzungen, Pakete, Diagramm |
| [07-implementation-plan.md](07-implementation-plan.md) | Umsetzungsreihenfolge in 8 Schritten |
| [08-audit-coverage.md](08-audit-coverage.md) | Vollständigkeitsnachweis, Statistik, offene Punkte |
