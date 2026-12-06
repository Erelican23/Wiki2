# 06 – Abhängigkeiten und Wechselwirkungen

Alle Bezüge laufen ausschließlich über Maßnahmen-IDs.

## Zwingende Voraussetzungen

| Maßnahme | braucht vorher | Grund |
|---|---|---|
| UX-011 Bauteilbibliothek | UX-030 | Dokumentlogik muss aus actions.ts herausgelöst und testbar sein, sonst wird der Umbau zum Risiko. |
| UX-005 Rückfrage als Formular | UX-030 (empfohlen) | Rückfrage wird ein Zustand im Generierungs-Automaten. Ohne UX-030 möglich, aber fehleranfällig. |
| UX-040 Auswahl als Kontext | UX-030 | Generierungsanfrage bekommt einen strukturierten Kontext. |
| UX-007 Große Netze vereinfachen | UX-006 | Erst nach dem Fast Path lässt sich die Schwelle sinnvoll messen. |
| UX-011 Bauteilbibliothek | UX-048 | Automatisches Speichern bei jeder Änderung braucht das kompakte Format, sonst schreibt jede Maßänderung Megabytes. |
| UX-040 Auswahl als Kontext | UX-012 | Erst umsetzen, wenn der Prüfsatz Bedarf belegt. |

Priorität vor Reihenfolge: **UX-048 (P3)** ist Voraussetzung für **UX-011 (P1)** und wird vorgezogen (⇡ in 07). UX-030 wurde nach dem Gegenreview aus eigener Wirkung auf P1 gehoben.

## Ersetzte Maßnahmen und alternative Lösungswege

| Kurzfristig | wird ersetzt durch | Regel |
|---|---|---|
| UX-001 „Neues Bauteil“ verwirft nie unbemerkt Arbeit (Sofortfix) | UX-011 | Wegen P0 immer sofort umsetzen, im verkleinerten Umfang; UX-011 übernimmt den Ordner „geschlossen“ bei der Migration. |
| UX-013 Beim Schließen nichts verlieren | UX-011 | Nur umsetzen, wenn die ersetzende Maßnahme nicht im selben Release kommt. Dann Übergangslösung, danach entfernen. |
| UX-014 Maße während einer KI-Änderung nicht stillschweigend verlieren | UX-066 | Inhalt geht vollständig in die ersetzende Maßnahme auf; nicht separat umsetzen. |
| UX-026 Startansicht: Weitermachen vor Neubeginnen | UX-011 | Nur umsetzen, wenn die ersetzende Maßnahme nicht im selben Release kommt. Dann Übergangslösung, danach entfernen. |
| UX-044 Speicherstand eindeutig formulieren | UX-011 | Nur umsetzen, wenn die ersetzende Maßnahme nicht im selben Release kommt. Dann Übergangslösung, danach entfernen. |
| UX-051 Wiederherstellung beim Start mit sichtbarem Ladezustand | UX-011 | Nur umsetzen, wenn die ersetzende Maßnahme nicht im selben Release kommt. Dann Übergangslösung, danach entfernen. |
| UX-053 „Ändern“ ohne verfügbare Claude-CLI deaktivieren | UX-036 | Inhalt geht vollständig in die ersetzende Maßnahme auf; nicht separat umsetzen. |

## Konflikte

| Maßnahmen | Konflikt | Auflösung |
|---|---|---|
| UX-014 (Sperre der Maßfelder) ↔ UX-066 (Bindung an Bauteil und Stand) | Sperre vs. Weiterarbeiten | UX-066 ersetzt UX-014; Sperre nur als Übergang. |
| UX-028 (automatischer Schutz) ↔ UX-038 (Ändern = übernehmen) | Nach wenigen Änderungen ist fast alles geschützt, allgemeine Prompts wirken still nicht | Schutz sichtbar markieren, allgemeine Prompts („alles größer“) ändern geschützte Werte oder fragen nach (Kriterium in UX-028). |
| UX-009 (Zoom bis 200 %) ↔ Mindestlayout 1000 px | Unter 1000 CSS-px läuft die Oberfläche über | Schmal-Layout mit beiden Spalten als Überlagerung (in UX-009 aufgenommen). |
| UX-016 (größere Schrift) ↔ 300-px-Bauteil-Spalte | Weniger Platz für Namen und Felder | Gemeinsam mit UX-046 und UX-058 umsetzen. |
| UX-043 (feste Primäraktion) ↔ bisheriges Verhalten „letztes Format wird Standard“ | Gegensätzliche Regeln | UX-043 ersetzt das alte Verhalten vollständig. |
| UX-011 (Bibliothek) ↔ „Speichern/Öffnen“-Gewohnheit | Dateien in eigenen Ordnern | Export/Import bleiben; Bibliothek ist Standard, Ordner sind optional. |

Zyklische Abhängigkeiten: keine (geprüft: Voraussetzungen bilden einen azyklischen Graphen).

## Maßnahmenpakete

### Paket A – Sofortschutz für Daten und Bedienung

UX-066, UX-067, UX-069, UX-070, UX-001, UX-002, UX-003, UX-004, UX-063, UX-010, UX-013, UX-023, UX-032, UX-036, UX-053

- UX-066 KI-Ergebnis an Bauteil und Stand binden (P1, Medium)
- UX-067 Gezogenes Projekt speichert an seinen echten Ort (P1, Minimal)
- UX-069 Fehler beim Speichern, Exportieren und Öffnen sichtbar; atomar schreiben (P2, Minimal)
- UX-070 Fehlerseite statt weißer Seite (P2, Minimal)
- UX-001 „Neues Bauteil“ verwirft nie unbemerkt Arbeit (Sofortfix) (P0, Minimal)
- UX-002 Automatische Sicherung scheitert nie still (P0, Minimal)
- UX-003 „Abbrechen“ beendet den Claude-Prozess wirklich (P1, Minimal)
- UX-004 Esc schließt Dialoge beim ersten Druck (P1, Trivial)
- UX-063 Prompt nach Fehler oder Abbruch erhalten, „Erneut versuchen“ (P1, Trivial)
- UX-010 Fehlermeldungen für die Desktop-App statt für Entwickler (P1, Minimal)
- UX-013 Beim Schließen nichts verlieren (P1, Minimal)
- UX-023 Vorlagenwerte nicht als „von Claude ergänzt“ ausgeben (P2, Trivial)
- UX-032 Druckbarkeits-Plakette funktioniert auch ohne Bauteil-Spalte (P3, Trivial)
- UX-036 Claude-Status wirklich live (P3, Minimal)
- UX-053 „Ändern“ ohne verfügbare Claude-CLI deaktivieren (P3, Trivial)

### Paket B – Architektur als Fundament

UX-030, UX-055

- UX-030 Befehlsschicht aufteilen und testbar machen (P1, Groß)
- UX-055 Styling auf rem-Tokens und Komponenten-Stile umstellen (P3, Medium)

### Paket C – Dokumentmodell „Bauteilbibliothek“

UX-011, UX-020, UX-033, UX-048, UX-056, UX-026, UX-044, UX-051

- UX-011 Bauteilbibliothek: jedes Bauteil ist ein automatisch gespeichertes Dokument (P1, Groß)
- UX-020 Eigene Dateiendung, Dateizuordnung und Öffnen per Doppelklick (P2, Medium)
- UX-033 Fenstertitel nennt Bauteil und Änderungsstand (P3, Trivial)
- UX-048 Kompaktes Projektformat (P3, Medium)
- UX-056 Kopfzeile der Startansicht entschlacken (P4, Trivial)
- UX-026 Startansicht: Weitermachen vor Neubeginnen (P2, Minimal)
- UX-044 Speicherstand eindeutig formulieren (P3, Trivial)
- UX-051 Wiederherstellung beim Start mit sichtbarem Ladezustand (P3, Minimal)

### Paket D – Generierungsablauf

UX-005, UX-014, UX-022, UX-028, UX-029, UX-037, UX-012, UX-050, UX-049, UX-040

- UX-005 Rückfrage als nicht blockierendes Formular (P1, Medium)
- UX-014 Maße während einer KI-Änderung nicht stillschweigend verlieren (P2, Minimal)
- UX-022 Fortschritt der Generierung in Phasen statt nur Sekunden (P2, Medium)
- UX-028 Manuell geänderte Maße bei KI-Änderungen schützen (P2, Medium)
- UX-029 Fähigkeiten und Grenzen von Claude vorab zeigen (P2, Trivial)
- UX-037 Fertig-Signal, wenn MorphSmith im Hintergrund ist (P3, Minimal)
- UX-012 Qualität der Generierung mit echter CLI messen (Prüfsatz) (P1, Medium)
- UX-050 Generierungsprotokoll lokal einsehbar (P3, Minimal)
- UX-049 Einstellungen: Modellauswahl und „Verbindung testen“ (P3, Minimal)
- UX-040 Auswahl im Modell als Kontext für Folgeprompts (P3, Groß)

### Paket E – Import und Leistung

UX-006, UX-007

- UX-006 Importierte Netze ohne CSG skalieren und drehen (P1, Medium)
- UX-007 Große Netze: klare Grenze und „Vereinfachen“ statt Abbruch (P1, Medium)

### Paket F – Druckkontext Bambu

UX-008, UX-068, UX-015, UX-047, UX-031, UX-062, UX-043

- UX-008 Druckerprofil mit Druckraum und Druckplatte (P1, Medium)
- UX-068 Eine Quelle für Bohrungsmaße (Toleranzprofil gilt auch beim Einfügen) (P2, Minimal)
- UX-015 Druckbarkeitsbefunde im Modell zeigen (P2, Medium)
- UX-047 Druckregeln fachlich ergänzen (P2, Medium)
- UX-031 Übergabe an Bambu Studio absichern (P2, Minimal)
- UX-062 Auf Herkunftsdialog von Bambu Studio vorbereiten (P4, Trivial)
- UX-043 Feste Primäraktion für den Export (P3, Trivial)

### Paket G – Zugänglichkeit und Windows-Integration

UX-009, UX-016, UX-017, UX-018, UX-021, UX-034, UX-035, UX-041, UX-064, UX-065, UX-059

- UX-009 App-Zoom (Strg + / − / 0) wiederherstellen (P1, Medium)
- UX-016 Typografie an Windows anpassen: Text 14 px, Minimum 12 px (P2, Medium)
- UX-017 Windows-Kontrastdesigns unterstützen (P2, Minimal)
- UX-018 Klickziele mindestens 24 × 24 px (P2, Minimal)
- UX-021 Fenstergröße an den Arbeitsbereich anpassen und merken (P2, Minimal)
- UX-034 Verlauf bei Nicolais Fensterbreite standardmäßig zeigen (P3, Trivial)
- UX-035 Verlauf als Überlagerung bei kleinen Fenstern sauber schließen (P3, Minimal)
- UX-041 3D-Ansicht per Tastatur steuern (P3, Minimal)
- UX-064 Maßfelder mit Spinbutton-Semantik (P3, Minimal)
- UX-065 Werkzeugleiste als Toolbar mit einem Tab-Stopp (P4, Trivial)
- UX-059 axe-Befund im Einstellungsdialog beheben (P4, Trivial)

### Paket H – Bearbeiten im Detail

UX-019, UX-024, UX-025, UX-027, UX-038, UX-039, UX-042, UX-045, UX-046, UX-052, UX-054, UX-057, UX-058, UX-060, UX-071

- UX-019 Verlaufsaktionen sichtbar statt nur bei Hover (P2, Minimal)
- UX-024 Elemente ohne Maus platzieren (P2, Medium)
- UX-025 Bohrungsmuster und Spiegeln (P3, Medium)
- UX-027 Meldungen mit Aktion bleiben, bis sie erledigt sind (P2, Minimal)
- UX-038 „Vorschläge übernehmen“ entfernen (P3, Minimal)
- UX-039 Tippen in Maßfeldern nicht Zeichen für Zeichen rechnen (P3, Minimal)
- UX-042 Stände im Verlauf nummerieren (P3, Trivial)
- UX-045 Zahlenfeld: Text überlappt Einheit nicht (P3, Trivial)
- UX-046 Lange Maßnamen lesbar machen (P3, Minimal)
- UX-052 Begriffe vereinheitlichen (P3, Minimal)
- UX-054 Rückgängig nennt den Schritt (P3, Trivial)
- UX-057 Tastenkürzel-Übersicht gruppiert und lesbar (P4, Trivial)
- UX-058 Spaltenbreiten verstellbar (P4, Minimal)
- UX-060 Rechenausdrücke in Maßfeldern (P4, Minimal)
- UX-071 „Vorher zeigen“ vergleicht genau diesen Schritt (P3, Minimal)

### Paket I – Optional

UX-061

- UX-061 Installer signieren (P4, Medium)

## Synergien (alle)

| Maßnahme | Synergie mit |
|---|---|
| UX-002 | UX-011, UX-048, UX-069 |
| UX-003 | UX-022, UX-063 |
| UX-005 | UX-011 |
| UX-008 | UX-015, UX-047, UX-068 |
| UX-009 | UX-016 |
| UX-010 | UX-063, UX-036 |
| UX-011 | UX-020, UX-002, UX-066 |
| UX-012 | UX-050 |
| UX-013 | UX-002 |
| UX-014 | UX-028 |
| UX-015 | UX-008, UX-047, UX-032 |
| UX-016 | UX-009, UX-055, UX-046 |
| UX-018 | UX-016 |
| UX-019 | UX-042 |
| UX-020 | UX-011, UX-048, UX-033 |
| UX-022 | UX-003, UX-037 |
| UX-023 | UX-038 |
| UX-024 | UX-041, UX-025 |
| UX-027 | UX-011 |
| UX-028 | UX-014, UX-012 |
| UX-030 | UX-066 |
| UX-031 | UX-062 |
| UX-032 | UX-015 |
| UX-033 | UX-011 |
| UX-034 | UX-058 |
| UX-036 | UX-010 |
| UX-037 | UX-022 |
| UX-038 | UX-023 |
| UX-040 | UX-024 |
| UX-042 | UX-019 |
| UX-046 | UX-016, UX-058 |
| UX-047 | UX-008, UX-015, UX-068 |
| UX-048 | UX-002, UX-011, UX-020 |
| UX-050 | UX-012, UX-010 |
| UX-055 | UX-009, UX-016 |
| UX-058 | UX-046, UX-034 |
| UX-062 | UX-031 |
| UX-063 | UX-003, UX-010 |
| UX-064 | UX-039 |
| UX-066 | UX-030, UX-011, UX-028 |
| UX-067 | UX-069, UX-011 |
| UX-068 | UX-008, UX-047 |
| UX-069 | UX-002, UX-067, UX-070 |
| UX-070 | UX-069, UX-003 |
| UX-071 | UX-042, UX-019 |

## Kritische Abhängigkeiten (Diagramm)

```mermaid
graph LR
  UX001[UX-001] -.->|ersetzt durch| UX011[UX-011]
  UX006[UX-006] --> UX007[UX-007]
  UX012[UX-012] --> UX040[UX-040]
  UX013[UX-013] -.->|ersetzt durch| UX011[UX-011]
  UX014[UX-014] -.->|ersetzt durch| UX066[UX-066]
  UX026[UX-026] -.->|ersetzt durch| UX011[UX-011]
  UX030[UX-030] --> UX005[UX-005]
  UX030[UX-030] --> UX011[UX-011]
  UX030[UX-030] --> UX040[UX-040]
  UX044[UX-044] -.->|ersetzt durch| UX011[UX-011]
  UX048[UX-048] --> UX011[UX-011]
  UX051[UX-051] -.->|ersetzt durch| UX011[UX-011]
  UX053[UX-053] -.->|ersetzt durch| UX036[UX-036]
```

Durchgezogene Pfeile: muss vorher umgesetzt sein. Gestrichelt: wird durch die Zielmaßnahme überflüssig.
