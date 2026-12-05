# 07 – Empfohlene Umsetzungsreihenfolge

Die Reihenfolge berücksichtigt alle zwingenden Abhängigkeiten aus [06-dependencies.md](06-dependencies.md). Die Empfehlungsklasse jeder Maßnahme bleibt unverändert. Wird eine Maßnahme mit niedrigerer Klasse vorgezogen, steht das mit **⇡** dabei.

Freigabe: Umgesetzt wird erst, wenn Nicolai ausdrücklich zustimmt. Er kann die Freigabe auf einzelne Schritte begrenzen. Jeder Schritt schließt mit grünen Tests (tsc, Unit, E2E, ui-check) und einem kurzen Nachweis ab. Bei Schritten mit ★ kommt ein Test auf dem PC dazu: echte CLI, gebaute .exe, Bambu Studio.

## Schritt 1 – Sofortschutz (Paket A)

Ziel: kein Datenverlust, keine kaputten Grundbedienungen. Klein, unabhängig, sofort spürbar.

1. UX-004 Esc schließt Dialoge beim ersten Druck
1a. UX-067 Gezogenes Projekt speichert an seinen echten Ort ★ (wird P0, falls auf dem PC bestätigt)
1b. UX-069 Fehler beim Speichern sichtbar, atomar schreiben ★ · UX-070 Fehlerseite statt weißer Seite
2. UX-063 Prompt nach Fehler oder Abbruch erhalten
3. UX-003 Abbrechen beendet den CLI-Prozess ★
4. UX-002 Automatische Sicherung scheitert nie still ★
5. UX-001 „Neues Bauteil“ verwirft nie unbemerkt Arbeit. Immer sofort, im verkleinerten Umfang (Ordner „geschlossen“, Texte korrigieren). UX-011 übernimmt den Ordner später.
6. UX-013 Beim Schließen nichts verlieren ★ (Übergangslösung bis UX-011)
7. UX-010 Fehlermeldungen für die Desktop-App
8. UX-036 Claude-Status live (enthält UX-053)
9. UX-023 Vorlagenwerte nicht als „von Claude“ · UX-032 Plakette ohne Bauteil-Spalte

## Schritt 2 – Fundament (Paket B)

10. UX-030 Befehlsschicht aufteilen und testen (P1). Reiner Umbau ohne Verhaltensänderung, E2E als Sicherheitsnetz.
10a. UX-066 KI-Ergebnis an Bauteil und Stand binden. Eine Übergangssperre dokumentwechselnder Aktionen während der Generierung kann schon in Schritt 1 kommen. Ersetzt UX-014.

## Schritt 3 – Dokumentmodell (Paket C)

11. UX-011 Bauteilbibliothek ★. Ersetzt UX-001, UX-013, UX-026, UX-044 und UX-051; Übergangscode aus Schritt 1 wird dabei entfernt.
12. UX-048 Kompaktes Projektformat **⇡ P3, im selben Zug wie UX-011, weil die Bibliothek das Format festlegt.**
13. UX-020 Eigene Dateiendung und Dateizuordnung ★ · UX-033 Fenstertitel · UX-056 Kopfzeile der Startansicht

## Schritt 4 – Generierungsablauf (Paket D)

14. UX-005 Rückfrage als Formular
15. (UX-014 entfällt, aufgegangen in UX-066)
16. UX-022 Phasenfortschritt · UX-037 Fertig-Signal ★
17. UX-028 Manuelle Werte schützen
18. UX-029 Fähigkeiten und Grenzen zeigen
19. UX-012 Prüfsatz mit echter CLI ★. Danach erste Messung als Ausgangswert. UX-050 Generierungsprotokoll und UX-049 Modellauswahl mit Verbindungstest gehören dazu.

## Schritt 5 – Import und Druckkontext (Pakete E und F)

20. UX-006 Netz-Fast-Path → 21. UX-007 Große Netze vereinfachen (Voraussetzung: UX-006)
22. UX-008 Druckerprofil mit Druckraum · UX-068 eine Quelle für Bohrungsmaße
23. UX-015 Befunde im Modell · UX-047 Druckregeln ergänzen
24. UX-031 Übergabe an Bambu absichern ★ · UX-062 Hinweis auf den Herkunftsdialog ★ · UX-043 feste Primäraktion

## Schritt 6 – Zugänglichkeit und Windows (Paket G)

25. UX-009 App-Zoom ★
26. UX-055 rem-Tokens und Komponentenstile **⇡ P3, Voraussetzung für eine saubere Umsetzung von UX-016** → 27. UX-016 Typografie 14/12
28. UX-017 Kontrastdesigns · UX-018 Klickziele · UX-064 Spinbutton · UX-065 Toolbar · UX-059 axe-Befund
29. UX-021 Fenstergröße ★ · UX-034 Verlauf ab 1360 px · UX-035 Überlagerung bei kleinen Fenstern
30. UX-041 3D-Ansicht per Tastatur

## Schritt 7 – Bearbeiten im Detail (Paket H)

31. UX-019 Verlaufsaktionen sichtbar · UX-042 Stände nummerieren · UX-071 Vergleich genau dieses Schritts · UX-054 Rückgängig nennt den Schritt
32. UX-024 Platzieren ohne Maus → 33. UX-025 Muster und Spiegeln (profitiert von UX-024)
34. UX-038 „Vorschläge übernehmen“ entfernen · UX-039 Tipp-Entprellung · UX-060 Ausdrücke in Feldern
35. UX-027 Meldungen mit Aktion bleiben · UX-045 Zahlenfeld-Überlauf · UX-046 lange Namen · UX-058 verstellbare Spalten
36. UX-052 Begriffe vereinheitlichen · UX-057 Kürzelübersicht
37. UX-040 Auswahl als Kontext (braucht UX-030 und einen Beleg aus dem Prüfsatz UX-012)

## Schritt 8 – Abschließende Qualitätssicherung

38. Vollständiger Lauf: tsc, Unit, E2E, ui-check (alle Breiten, hell und dunkel, Kontrastdesign-Emulation), Prüfsatz UX-012 mit echter CLI, manueller Durchlauf auf dem PC mit der .exe bei 125 % Skalierung.
39. Nachaudit durch eine Instanz, die **nicht** umgesetzt hat, gegen die Akzeptanzkriterien in 05.

## Optional

- UX-061 Installer signieren: nur, wenn die App weitergegeben wird.

## Kontrollliste: jede Maßnahme genau einmal eingeplant

Schritt 1: UX-001, 002, 003, 004, 010, 013, 023, 032, 036 (ersetzt 053), 063, 067, 069, 070 · Schritt 2: UX-030, 066 (ersetzt 014) · Schritt 3: UX-011, 020, 033, 048, 056 (ersetzt 026, 044, 051) · Schritt 4: UX-005, 012, 022, 028, 029, 037, 049, 050 · Schritt 5: UX-006, 007, 008, 068, 015, 031, 043, 047, 062 · Schritt 6: UX-009, 016, 017, 018, 021, 034, 035, 041, 055, 059, 064, 065 · Schritt 7: UX-019, 024, 025, 027, 038, 039, 040, 042, 045, 046, 052, 054, 057, 058, 060, 071 · Optional: UX-061. UX-026, UX-044 und UX-051 werden nur einzeln umgesetzt, falls Schritt 3 nicht kommt.
