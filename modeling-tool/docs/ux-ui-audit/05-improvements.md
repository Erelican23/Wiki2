# 05 – Vollständiger Maßnahmenkatalog

Sortierung: primär nach Empfehlungsklasse (P0 → P4), sekundär nach Aufwand (Trivial → Extrem), bei Gleichstand nach erwartetem Nutzen. Die IDs sind dauerhaft; sie sagen nichts über die Rangfolge. Die tatsächliche Umsetzungsreihenfolge steht in [07-implementation-plan.md](07-implementation-plan.md).

Abhängigkeitstypen: **Voraussetzung** (muss vorher), **Voraussetzung für** (Umkehrung), **Ersetzt / Ersetzt durch** (eine Maßnahme macht die andere überflüssig), **Synergie** (gemeinsam umsetzen), **Optional abhängig** (verbessert das Ergebnis). Konflikte: siehe [06-dependencies.md](06-dependencies.md).

## E. Übersicht

| ID | Maßnahme | Bereich | Empfehlung | Aufwand | Art | Abhängigkeiten |
|---|---|---|---|---|---|---|
| UX-001 | „Neues Bauteil“ verwirft nie unbemerkt Arbeit (Sofortfix) | Ablauf Neues Bauteil, Vorlage, Öffnen, Import | P0 | Minimal | Verbessern | Ersetzt durch: UX-011 |
| UX-002 | Automatische Sicherung scheitert nie still | Automatische Sicherung | P0 | Minimal | Verbessern | Synergie: UX-011, UX-048, UX-069 |
| UX-063 | Prompt nach Fehler oder Abbruch erhalten, „Erneut versuchen“ | Eingabezeile, Verlauf | P1 | Trivial | Verbessern | Synergie: UX-003, UX-010 |
| UX-004 | Esc schließt Dialoge beim ersten Druck | Alle Dialoge | P1 | Trivial | Verbessern | – |
| UX-067 | Gezogenes Projekt speichert an seinen echten Ort | Desktop: Drag & Drop von .json, Speichern | P1 | Minimal | Verbessern | Synergie: UX-069, UX-011 |
| UX-003 | „Abbrechen“ beendet den Claude-Prozess wirklich | Generierung | P1 | Minimal | Verbessern | Synergie: UX-022, UX-063 |
| UX-010 | Fehlermeldungen für die Desktop-App statt für Entwickler | Fehlertexte | P1 | Minimal | Verbessern | Synergie: UX-063, UX-036 |
| UX-013 | Beim Schließen nichts verlieren | Electron-Hülle, automatische Sicherung | P1 | Minimal | Verbessern | Ersetzt durch: UX-011; Synergie: UX-002 |
| UX-066 | KI-Ergebnis an Bauteil und Stand binden | Generierung während der Wartezeit | P1 | Medium | Verbessern | Ersetzt: UX-014; Synergie: UX-030, UX-011, UX-028 |
| UX-009 | App-Zoom (Strg + / − / 0) wiederherstellen | Electron-Hülle | P1 | Medium | Hinzufügen | Synergie: UX-016; Optional abhängig: UX-035, UX-055 |
| UX-006 | Importierte Netze ohne CSG skalieren und drehen | Geometrie mit mesh-Knoten | P1 | Medium | Verbessern | Voraussetzung für: UX-007 |
| UX-008 | Druckerprofil mit Druckraum und Druckplatte | Einstellungen, Modellansicht | P1 | Medium | Hinzufügen | Synergie: UX-015, UX-047, UX-068 |
| UX-005 | Rückfrage als nicht blockierendes Formular | Rückfragen von Claude | P1 | Medium | Ersetzen, Vereinfachen | Synergie: UX-011; Optional abhängig: UX-030 |
| UX-007 | Große Netze: klare Grenze und „Vereinfachen“ statt Abbruch | Import | P1 | Medium | Hinzufügen, Verbessern | Voraussetzung: UX-006 |
| UX-012 | Qualität der Generierung mit echter CLI messen (Prüfsatz) | Tests, Prompt | P1 | Medium | Hinzufügen | Synergie: UX-050 |
| UX-011 | Bauteilbibliothek: jedes Bauteil ist ein automatisch gespeichertes Dokument | Dokumentmodell, Startansicht, Projektmenü, Speichern | P1 | Groß | Umstrukturieren, Neuentwickeln, Vereinfachen | Voraussetzung: UX-030, UX-048; Ersetzt: UX-001, UX-013 (teilweise), UX-026, UX-044, UX-051; Synergie: UX-020, UX-002, UX-066 |
| UX-030 | Befehlsschicht aufteilen und testbar machen | Technische Architektur | P1 | Groß | Umstrukturieren | Voraussetzung für: UX-011, UX-005, UX-040; Synergie: UX-066 |
| UX-023 | Vorlagenwerte nicht als „von Claude ergänzt“ ausgeben | Bauteil-Spalte | P2 | Trivial | Verbessern | Synergie: UX-038 |
| UX-029 | Fähigkeiten und Grenzen von Claude vorab zeigen | Startansicht, Eingabezeile | P2 | Trivial | Hinzufügen | – |
| UX-069 | Fehler beim Speichern, Exportieren und Öffnen sichtbar; atomar schreiben | Desktop-IPC | P2 | Minimal | Verbessern | Synergie: UX-002, UX-067, UX-070 |
| UX-070 | Fehlerseite statt weißer Seite | React-Wurzel | P2 | Minimal | Hinzufügen | Synergie: UX-069, UX-003 |
| UX-068 | Eine Quelle für Bohrungsmaße (Toleranzprofil gilt auch beim Einfügen) | Einstellungen → Toleranzen, Einfügen | P2 | Minimal | Verbessern | Synergie: UX-008, UX-047 |
| UX-014 | Maße während einer KI-Änderung nicht stillschweigend verlieren | Bauteil-Spalte während Generierung | P2 | Minimal | Verbessern | Ersetzt durch: UX-066; Synergie: UX-028 |
| UX-019 | Verlaufsaktionen sichtbar statt nur bei Hover | Verlauf | P2 | Minimal | Verbessern | Synergie: UX-042 |
| UX-027 | Meldungen mit Aktion bleiben, bis sie erledigt sind | Meldungsleiste | P2 | Minimal | Verbessern | Synergie: UX-011 |
| UX-017 | Windows-Kontrastdesigns unterstützen | Designsystem | P2 | Minimal | Verbessern | – |
| UX-018 | Klickziele mindestens 24 × 24 px | Komponenten | P2 | Minimal | Verbessern | Synergie: UX-016 |
| UX-021 | Fenstergröße an den Arbeitsbereich anpassen und merken | Electron-Hülle | P2 | Minimal | Verbessern | – |
| UX-026 | Startansicht: Weitermachen vor Neubeginnen | Startansicht | P2 | Minimal | Umstrukturieren | Ersetzt durch: UX-011 |
| UX-031 | Übergabe an Bambu Studio absichern | Slicer-Übergabe | P2 | Minimal | Verbessern | Synergie: UX-062 |
| UX-047 | Druckregeln fachlich ergänzen | Druckbarkeit | P2 | Medium | Verbessern | Synergie: UX-008, UX-015, UX-068 |
| UX-028 | Manuell geänderte Maße bei KI-Änderungen schützen | KI-Änderung | P2 | Medium | Verbessern | Synergie: UX-014, UX-012 |
| UX-024 | Elemente ohne Maus platzieren | Einfügen | P2 | Medium | Hinzufügen | Synergie: UX-041, UX-025 |
| UX-015 | Druckbarkeitsbefunde im Modell zeigen | Druckbarkeit | P2 | Medium | Verbessern | Synergie: UX-008, UX-047, UX-032 |
| UX-022 | Fortschritt der Generierung in Phasen statt nur Sekunden | Generierung | P2 | Medium | Verbessern | Synergie: UX-003, UX-037 |
| UX-016 | Typografie an Windows anpassen: Text 14 px, Minimum 12 px | Designsystem | P2 | Medium | Verbessern | Synergie: UX-009, UX-055, UX-046 |
| UX-020 | Eigene Dateiendung, Dateizuordnung und Öffnen per Doppelklick | Dateien | P2 | Medium | Hinzufügen | Synergie: UX-011, UX-048, UX-033 |
| UX-032 | Druckbarkeits-Plakette funktioniert auch ohne Bauteil-Spalte | Modellansicht | P3 | Trivial | Verbessern | Synergie: UX-015 |
| UX-034 | Verlauf bei Nicolais Fensterbreite standardmäßig zeigen | Layout | P3 | Trivial | Verbessern | Synergie: UX-058 |
| UX-043 | Feste Primäraktion für den Export | Kopfzeile | P3 | Trivial | Vereinfachen | – |
| UX-053 | „Ändern“ ohne verfügbare Claude-CLI deaktivieren | Eingabezeile | P3 | Trivial | Verbessern | Ersetzt durch: UX-036 |
| UX-054 | Rückgängig nennt den Schritt | Kopfzeile | P3 | Trivial | Verbessern | – |
| UX-042 | Stände im Verlauf nummerieren | Verlauf | P3 | Trivial | Verbessern | Synergie: UX-019 |
| UX-044 | Speicherstand eindeutig formulieren | Kopfzeile | P3 | Trivial | Verbessern | Ersetzt durch: UX-011 |
| UX-033 | Fenstertitel nennt Bauteil und Änderungsstand | Electron-Hülle, App.tsx | P3 | Trivial | Verbessern | Synergie: UX-011 |
| UX-045 | Zahlenfeld: Text überlappt Einheit nicht | Maßfelder | P3 | Trivial | Verbessern | – |
| UX-036 | Claude-Status wirklich live | Eingabezeile | P3 | Minimal | Verbessern | Synergie: UX-010; Ersetzt: UX-053 |
| UX-039 | Tippen in Maßfeldern nicht Zeichen für Zeichen rechnen | Maßfelder | P3 | Minimal | Verbessern | – |
| UX-038 | „Vorschläge übernehmen“ entfernen | Bauteil-Spalte | P3 | Minimal | Entfernen, Vereinfachen | Synergie: UX-023 |
| UX-035 | Verlauf als Überlagerung bei kleinen Fenstern sauber schließen | Layout < 1200 px | P3 | Minimal | Verbessern | Optional abhängig: UX-034 |
| UX-037 | Fertig-Signal, wenn MorphSmith im Hintergrund ist | Generierung, Electron | P3 | Minimal | Hinzufügen | Synergie: UX-022 |
| UX-051 | Wiederherstellung beim Start mit sichtbarem Ladezustand | Start | P3 | Minimal | Verbessern | Ersetzt durch: UX-011 |
| UX-046 | Lange Maßnamen lesbar machen | Bauteil-Spalte | P3 | Minimal | Verbessern | Synergie: UX-016, UX-058 |
| UX-064 | Maßfelder mit Spinbutton-Semantik | Maßfelder | P3 | Minimal | Verbessern | Synergie: UX-039 |
| UX-049 | Einstellungen: Modellauswahl und „Verbindung testen“ | Einstellungsdialog | P3 | Minimal | Verbessern | – |
| UX-050 | Generierungsprotokoll lokal einsehbar | Server, Einstellungen | P3 | Minimal | Hinzufügen | Synergie: UX-012, UX-010 |
| UX-071 | „Vorher zeigen“ vergleicht genau diesen Schritt | Verlauf, Vergleich | P3 | Minimal | Verbessern | Synergie: UX-042, UX-019 |
| UX-041 | 3D-Ansicht per Tastatur steuern | Viewer | P3 | Minimal | Hinzufügen | – |
| UX-052 | Begriffe vereinheitlichen | UX Writing | P3 | Minimal | Vereinfachen | – |
| UX-025 | Bohrungsmuster und Spiegeln | Einfügen, Elemente | P3 | Medium | Hinzufügen | Optional abhängig: UX-024 |
| UX-048 | Kompaktes Projektformat | Projektdatei | P3 | Medium | Ersetzen | Synergie: UX-002, UX-011, UX-020 |
| UX-055 | Styling auf rem-Tokens und Komponenten-Stile umstellen | Technische Architektur | P3 | Medium | Umstrukturieren | Synergie: UX-009, UX-016 |
| UX-040 | Auswahl im Modell als Kontext für Folgeprompts | Eingabezeile, Viewer | P3 | Groß | Hinzufügen | Voraussetzung: UX-030, UX-012; Synergie: UX-024 |
| UX-056 | Kopfzeile der Startansicht entschlacken | Kopfzeile | P4 | Trivial | Entfernen | Optional abhängig: UX-011 |
| UX-057 | Tastenkürzel-Übersicht gruppiert und lesbar | Kürzel-Dialog | P4 | Trivial | Verbessern | – |
| UX-059 | axe-Befund im Einstellungsdialog beheben | Einstellungsdialog | P4 | Trivial | Verbessern | – |
| UX-065 | Werkzeugleiste als Toolbar mit einem Tab-Stopp | Modellansicht | P4 | Trivial | Verbessern | – |
| UX-062 | Auf Herkunftsdialog von Bambu Studio vorbereiten | Slicer-Übergabe | P4 | Trivial | Hinzufügen | Synergie: UX-031 |
| UX-058 | Spaltenbreiten verstellbar | Layout | P4 | Minimal | Hinzufügen | Synergie: UX-046, UX-034 |
| UX-060 | Rechenausdrücke in Maßfeldern | Maßfelder | P4 | Minimal | Hinzufügen | Optional abhängig: UX-039 |
| UX-061 | Installer signieren | Verteilung | P4 | Medium | Hinzufügen | – |

## Checkliste für die Umsetzung

Gleiche Sortierung wie oben. Maßnahmen mit „Ersetzt durch“ nur abhaken, wenn die ersetzende Maßnahme nicht im selben Paket kommt (dann mit „entfällt“ markieren).


### P0 – Zwingend

- [ ] **UX-001** „Neues Bauteil“ verwirft nie unbemerkt Arbeit (Sofortfix) · Minimal · ersetzt durch UX-011
- [ ] **UX-002** Automatische Sicherung scheitert nie still · Minimal

### P1 – Sehr empfohlen

- [ ] **UX-063** Prompt nach Fehler oder Abbruch erhalten, „Erneut versuchen“ · Trivial
- [ ] **UX-004** Esc schließt Dialoge beim ersten Druck · Trivial
- [ ] **UX-067** Gezogenes Projekt speichert an seinen echten Ort · Minimal
- [ ] **UX-003** „Abbrechen“ beendet den Claude-Prozess wirklich · Minimal
- [ ] **UX-010** Fehlermeldungen für die Desktop-App statt für Entwickler · Minimal
- [ ] **UX-013** Beim Schließen nichts verlieren · Minimal · ersetzt durch UX-011
- [ ] **UX-066** KI-Ergebnis an Bauteil und Stand binden · Medium
- [ ] **UX-009** App-Zoom (Strg + / − / 0) wiederherstellen · Medium
- [ ] **UX-006** Importierte Netze ohne CSG skalieren und drehen · Medium
- [ ] **UX-008** Druckerprofil mit Druckraum und Druckplatte · Medium
- [ ] **UX-005** Rückfrage als nicht blockierendes Formular · Medium
- [ ] **UX-007** Große Netze: klare Grenze und „Vereinfachen“ statt Abbruch · Medium
- [ ] **UX-012** Qualität der Generierung mit echter CLI messen (Prüfsatz) · Medium
- [ ] **UX-011** Bauteilbibliothek: jedes Bauteil ist ein automatisch gespeichertes Dokument · Groß
- [ ] **UX-030** Befehlsschicht aufteilen und testbar machen · Groß

### P2 – Empfohlen

- [ ] **UX-023** Vorlagenwerte nicht als „von Claude ergänzt“ ausgeben · Trivial
- [ ] **UX-029** Fähigkeiten und Grenzen von Claude vorab zeigen · Trivial
- [ ] **UX-069** Fehler beim Speichern, Exportieren und Öffnen sichtbar; atomar schreiben · Minimal
- [ ] **UX-070** Fehlerseite statt weißer Seite · Minimal
- [ ] **UX-068** Eine Quelle für Bohrungsmaße (Toleranzprofil gilt auch beim Einfügen) · Minimal
- [ ] **UX-014** Maße während einer KI-Änderung nicht stillschweigend verlieren · Minimal · ersetzt durch UX-066
- [ ] **UX-019** Verlaufsaktionen sichtbar statt nur bei Hover · Minimal
- [ ] **UX-027** Meldungen mit Aktion bleiben, bis sie erledigt sind · Minimal
- [ ] **UX-017** Windows-Kontrastdesigns unterstützen · Minimal
- [ ] **UX-018** Klickziele mindestens 24 × 24 px · Minimal
- [ ] **UX-021** Fenstergröße an den Arbeitsbereich anpassen und merken · Minimal
- [ ] **UX-026** Startansicht: Weitermachen vor Neubeginnen · Minimal · ersetzt durch UX-011
- [ ] **UX-031** Übergabe an Bambu Studio absichern · Minimal
- [ ] **UX-047** Druckregeln fachlich ergänzen · Medium
- [ ] **UX-028** Manuell geänderte Maße bei KI-Änderungen schützen · Medium
- [ ] **UX-024** Elemente ohne Maus platzieren · Medium
- [ ] **UX-015** Druckbarkeitsbefunde im Modell zeigen · Medium
- [ ] **UX-022** Fortschritt der Generierung in Phasen statt nur Sekunden · Medium
- [ ] **UX-016** Typografie an Windows anpassen: Text 14 px, Minimum 12 px · Medium
- [ ] **UX-020** Eigene Dateiendung, Dateizuordnung und Öffnen per Doppelklick · Medium

### P3 – Sinnvoll

- [ ] **UX-032** Druckbarkeits-Plakette funktioniert auch ohne Bauteil-Spalte · Trivial
- [ ] **UX-034** Verlauf bei Nicolais Fensterbreite standardmäßig zeigen · Trivial
- [ ] **UX-043** Feste Primäraktion für den Export · Trivial
- [ ] **UX-053** „Ändern“ ohne verfügbare Claude-CLI deaktivieren · Trivial · ersetzt durch UX-036
- [ ] **UX-054** Rückgängig nennt den Schritt · Trivial
- [ ] **UX-042** Stände im Verlauf nummerieren · Trivial
- [ ] **UX-044** Speicherstand eindeutig formulieren · Trivial · ersetzt durch UX-011
- [ ] **UX-033** Fenstertitel nennt Bauteil und Änderungsstand · Trivial
- [ ] **UX-045** Zahlenfeld: Text überlappt Einheit nicht · Trivial
- [ ] **UX-036** Claude-Status wirklich live · Minimal
- [ ] **UX-039** Tippen in Maßfeldern nicht Zeichen für Zeichen rechnen · Minimal
- [ ] **UX-038** „Vorschläge übernehmen“ entfernen · Minimal
- [ ] **UX-035** Verlauf als Überlagerung bei kleinen Fenstern sauber schließen · Minimal
- [ ] **UX-037** Fertig-Signal, wenn MorphSmith im Hintergrund ist · Minimal
- [ ] **UX-051** Wiederherstellung beim Start mit sichtbarem Ladezustand · Minimal · ersetzt durch UX-011
- [ ] **UX-046** Lange Maßnamen lesbar machen · Minimal
- [ ] **UX-064** Maßfelder mit Spinbutton-Semantik · Minimal
- [ ] **UX-049** Einstellungen: Modellauswahl und „Verbindung testen“ · Minimal
- [ ] **UX-050** Generierungsprotokoll lokal einsehbar · Minimal
- [ ] **UX-071** „Vorher zeigen“ vergleicht genau diesen Schritt · Minimal
- [ ] **UX-041** 3D-Ansicht per Tastatur steuern · Minimal
- [ ] **UX-052** Begriffe vereinheitlichen · Minimal
- [ ] **UX-025** Bohrungsmuster und Spiegeln · Medium
- [ ] **UX-048** Kompaktes Projektformat · Medium
- [ ] **UX-055** Styling auf rem-Tokens und Komponenten-Stile umstellen · Medium
- [ ] **UX-040** Auswahl im Modell als Kontext für Folgeprompts · Groß

### P4 – Optional

- [ ] **UX-056** Kopfzeile der Startansicht entschlacken · Trivial
- [ ] **UX-057** Tastenkürzel-Übersicht gruppiert und lesbar · Trivial
- [ ] **UX-059** axe-Befund im Einstellungsdialog beheben · Trivial
- [ ] **UX-065** Werkzeugleiste als Toolbar mit einem Tab-Stopp · Trivial
- [ ] **UX-062** Auf Herkunftsdialog von Bambu Studio vorbereiten · Trivial
- [ ] **UX-058** Spaltenbreiten verstellbar · Minimal
- [ ] **UX-060** Rechenausdrücke in Maßfeldern · Minimal
- [ ] **UX-061** Installer signieren · Medium

## F. Detaillierte Maßnahmenbeschreibungen

### UX-001 – „Neues Bauteil“ verwirft nie unbemerkt Arbeit (Sofortfix)

- **Empfehlungsklasse:** P0 – Zwingend
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Ablauf Neues Bauteil, Vorlage, Öffnen, Import (actions.ts startFresh)

**Aktueller Zustand:** Jeder Neustart (Eingabezeile mit „Neues Bauteil anlegen“, Vorlage, Öffnen, Import, Strg+N) ersetzt den kompletten Verlauf. Das vorige Bauteil liegt nur in einem einzigen Zwischenspeicher `previous`. Der nächste Neustart überschreibt diesen Platz. Der Hinweis sagt: „Das jetzige bleibt im Verlauf erhalten.“

**Problem:** Gemessen: Winkel aus Vorlage, Maß geändert, dann zweimal per Text ein neues Bauteil angelegt. Danach holt kein Strg+Z den Winkel zurück; er ist ohne manuelles Speichern verloren. Der Hinweistext ist sachlich falsch: Das Bauteil ist nach dem Neustart gerade nicht im Verlauf. Auch die automatische Sicherung hält nur das aktuelle Bauteil.

**Empfohlene Lösung:** Echter Sofortfix (wird mit UX-011 überführt, nicht weggeworfen): (a) vor jedem Neustart wird das bisherige Bauteil als Projektdatei in `%APPDATA%\MorphSmith\geschlossen\` abgelegt (die letzten 20); (b) Projektmenü „Geschlossene Bauteile …“ öffnet diesen Ordner bzw. eine einfache Liste; (c) beide falschen Texte korrigieren: Neuteil-Hinweis und Beschreibung im Vorlagen-Dialog („bleibt im Verlauf und lässt sich mit Strg+Z zurückholen“), dazu README. Neuer Text: „Das jetzige Bauteil wird geschlossen und unter Projekt → Geschlossene Bauteile aufbewahrt.“ UX-011 übernimmt diesen Ordner bei der Migration in die Bibliothek.

**Begründung:** Datenverlust ohne Warnung ist der schwerste UX-Fehler (Nielsen H3 „User control and freedom“, H5 „Error prevention“). Die irreführende Formulierung verschärft das, weil der Nutzer sich in Sicherheit wähnt.

**Erwarteter Nutzen:** Kein stiller Verlust mehr; Nutzer kann frei ausprobieren.

**Abhängigkeiten:** Ersetzt durch: UX-011

**Risiken:** Speicherbedarf der Sicherung wächst (Netze). Begrenzen auf N Bauteile oder X MB.

**Evidenz:** Eigene Messung (probe2.mjs, Schritt 2), Code `startFresh()` und `restorePrevious()` in src/ui/state/actions.ts, Hinweistexte in PromptStrip.tsx (NewPartHint) und Dialogs.tsx (TemplatesDialog); Gegenreview bestätigt.

**Akzeptanzkriterien:**

- [ ] Nach drei aufeinanderfolgenden Neustarts lassen sich alle drei vorigen Bauteile mit ihrem Verlauf wiederherstellen, auch nach App-Neustart.
- [ ] Kein Text in App oder README behauptet, ein ersetztes Bauteil liege „im Verlauf“ (Neuteil-Hinweis, Vorlagen-Dialog).
- [ ] E2E-Test deckt „Neues Bauteil per Text zweimal hintereinander“ ab.

### UX-002 – Automatische Sicherung scheitert nie still

- **Empfehlungsklasse:** P0 – Zwingend
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Automatische Sicherung (server/app.ts, actions.ts scheduleAutosave)

**Aktueller Zustand:** Die Oberfläche schickt das ganze Projekt als Text an `PUT /api/autosave`. Der Server nimmt höchstens 10 MB an. Fehler werden mit `.catch(() => {})` verschluckt, ein HTTP-413 wird gar nicht ausgewertet. Die Kopfzeile zeigt trotzdem „automatisch gesichert“.

**Problem:** Netze werden als Float32-Base64 eingebettet (≈ 48 Byte pro Dreieck, gemessen: 28 560 Dreiecke = 1,37 MB). Rechnerisch ab etwa 210 000 Dreiecken (10 MB ÷ 48 Byte; nicht bis zum Fehler ausgelöst, weil der Import heute schon bei 230 000 abbricht) – bei Druckvorlagen von Printables/MakerWorld üblich – oder bei langem Verlauf schlägt die Sicherung fehl, während die Oberfläche das Gegenteil behauptet.

**Empfohlene Lösung:** Desktop: Sicherung über IPC direkt in eine Datei schreiben (kein HTTP, kein Limit), atomar (temp + rename). Browser-Modus: Limit auf 100 MB, Statuscode prüfen. Bei jedem Fehler: Speicherstand in der Kopfzeile auf „Automatische Sicherung fehlgeschlagen – Speichern“ (Warnfarbe, Klick öffnet Speichern unter).

**Begründung:** Statusanzeigen müssen stimmen (Nielsen H1 „Visibility of system status“). Ein falsches „gesichert“ ist schlimmer als keine Anzeige.

**Erwarteter Nutzen:** Verlässliche Wiederherstellung nach Absturz oder Schließen, auch bei großen Importen.

**Abhängigkeiten:** Synergie: UX-011, UX-048, UX-069

**Risiken:** Gering. Schreibzugriffe bei großen Projekten: weiter entprellen (800 ms reichen).

**Evidenz:** Code server/app.ts Zeile 32 (`limit: '10mb'`), src/ui/api.ts `storeAutosave`, encodeMesh in src/core/importers.ts; Messung probe3.mjs.

**Akzeptanzkriterien:**

- [ ] Ein Projekt mit dem größten nach UX-007 zulässigen Netz plus 20 Verlaufsständen wird gesichert und nach Neustart wiederhergestellt.
- [ ] Wird das Schreiben künstlich verhindert, zeigt die Kopfzeile innerhalb von 2 s einen Fehlerzustand.
- [ ] Kein `.catch(() => {})` mehr ohne Rückmeldung im Sicherungspfad.

### UX-063 – Prompt nach Fehler oder Abbruch erhalten, „Erneut versuchen“

- **Empfehlungsklasse:** P1 – Sehr empfohlen
- **Aufwand:** Trivial
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Eingabezeile, Verlauf

**Aktueller Zustand:** Beim Senden wird die Eingabezeile geleert. Nach Fehler oder Abbruch steht der Text nur im Verlauf.

**Problem:** Nach einem Fehlschlag (häufig bei 20–90-s-Generierungen) muss man den oft langen Prompt neu tippen oder aus dem Verlauf abschreiben.

**Empfohlene Lösung:** Bei Fehler/Abbruch: Text und Bild zurück in die Eingabezeile, Cursor ans Ende. Längenprüfung schon im Client (4000 Zeichen, Zähler ab 3500, Senden deaktiviert). Fehlereintrag im Verlauf mit „Erneut versuchen“ und „In Eingabe übernehmen“.

**Begründung:** WCAG 3.3.7 Redundant Entry; NN/g Error Messages (Eingabe erhalten).

**Erwarteter Nutzen:** Schnelle Korrektur nach Fehler.

**Abhängigkeiten:** Synergie: UX-003, UX-010

**Risiken:** Keins.

**Evidenz:** Code `send()` (`prompt: ''` vor dem Aufruf, keine Wiederherstellung).

**Akzeptanzkriterien:**

- [ ] Nach Fehler oder Abbruch stehen der gesendete Text und ein angehängtes Bild wieder in der Eingabezeile.
- [ ] Fehlereintrag hat „Erneut versuchen“.
- [ ] Ein Text mit 4500 Zeichen lässt sich nicht senden; ein Hinweis nennt die Grenze.

### UX-004 – Esc schließt Dialoge beim ersten Druck

- **Empfehlungsklasse:** P1 – Sehr empfohlen
- **Aufwand:** Trivial
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Alle Dialoge (Dialogs.tsx Shell, ui.tsx IconButton)

**Aktueller Zustand:** Beim Öffnen setzt Radix den Fokus auf den Schließen-Knopf. Dieser ist ein IconButton mit Tooltip; der Tooltip öffnet sich sofort („instant-open“). Der erste Esc schließt nur den Tooltip.

**Problem:** Gemessen bei Tastenkürzel- und Einstellungsdialog: Nach einem Esc bleibt der Dialog offen, erst der zweite schließt. Das Nachaudit 0.6.0 meldet „Dialoge mit Esc“ als behoben; das stimmt so nicht.

**Empfohlene Lösung:** Im Dialog den Erstfokus auf den Dialoginhalt bzw. das erste Eingabefeld setzen (`onOpenAutoFocus`) und am Schließen-Knopf keinen Tooltip zeigen (der Knopf ist mit „Schließen“ ausreichend benannt). Alternativ Tooltip nur bei `:hover`, nicht bei programmatischem Fokus.

**Begründung:** WAI-ARIA APG Dialog: Esc schließt den Dialog. Erwartungskonformität (ISO 9241-110).

**Erwarteter Nutzen:** Tastaturbedienung funktioniert wie erwartet.

**Abhängigkeiten:** –

**Risiken:** Keins.

**Evidenz:** Eigene Messung (esc.mjs): „open after Esc“ = true, nach zweitem Esc = false.

**Akzeptanzkriterien:**

- [ ] E2E: Kürzel-, Einstellungs-, Vorlagen- und 3MF-Dialog schließen mit genau einem Esc.
- [ ] Beim Öffnen ist kein Tooltip sichtbar.

### UX-067 – Gezogenes Projekt speichert an seinen echten Ort

- **Empfehlungsklasse:** P1 – Sehr empfohlen
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Desktop: Drag & Drop von .json, Speichern (App.tsx onDrop, ipc.ts saveFile)

**Aktueller Zustand:** Beim Ziehen eines Projekts ins Fenster übergibt `onDrop` nur den Dateinamen. In der Desktop-App wird `projectPath = "projekt.json"`; Strg+S schreibt dann relativ zum Arbeitsverzeichnis des Electron-Prozesses und trägt den relativen Pfad in „Zuletzt geöffnet“ ein. `File.path` gibt es seit Electron 32 nicht mehr (Projekt: Electron 45).

**Problem:** Vermutlich (Code-Analyse, in der .exe nicht ausgelöst): Änderungen landen still im Programmordner, die gezogene Datei bleibt unverändert, die App meldet „Gespeichert“. Bestätigt sich das auf dem PC, ist es P0.

**Empfohlene Lösung:** Preload stellt `webUtils.getPathForFile(file)` bereit, `loadProjectText` bekommt den vollen Pfad. `saveFile` akzeptiert nur absolute Pfade (`path.isAbsolute`), sonst „Speichern unter“. Sichtbare Ablagefläche beim Ziehen.

**Begründung:** Statusangaben müssen stimmen (Nielsen H1); Datenintegrität.

**Erwarteter Nutzen:** Speichern trifft die richtige Datei.

**Abhängigkeiten:** Synergie: UX-069, UX-011

**Risiken:** Keins.

**Evidenz:** Gegenreview (Code): src/ui/App.tsx onDrop, actions.ts loadProjectText, electron/ipc.ts saveFile, package.json electron ^45.6.1. ★ auf dem PC zu bestätigen.

**Akzeptanzkriterien:**

- [ ] ★ In der .exe: .json ins Fenster ziehen, Maß ändern, Strg+S → die gezogene Datei hat den neuen Inhalt, im Installationsordner entsteht keine Datei.
- [ ] Unit-Test: `saveFile` mit relativem Pfad öffnet den Speichern-Dialog statt zu schreiben.

### UX-003 – „Abbrechen“ beendet den Claude-Prozess wirklich

- **Empfehlungsklasse:** P1 – Sehr empfohlen
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Generierung (server/app.ts, server/claude.ts)

**Aktueller Zustand:** „Abbrechen“ bricht nur den `fetch` im Browser ab. Der Server bemerkt das nicht, der CLI-Prozess läuft bis zum Ende (bis 300 s), `busy` bleibt gesetzt.

**Problem:** Gemessen: Anfrage nach 1 s abgebrochen, sofort neue Anfrage → „Es läuft bereits eine Generierung. Bitte warten.“ (HTTP 429). Wer abbricht, um den Prompt zu korrigieren, wird blockiert, und die abgebrochene Anfrage verbraucht weiter Kontingent.

**Empfohlene Lösung:** `req.on('close')` bzw. `res.on('close')` vor Antwortende → `child.kill()` (Windows: `taskkill /T /F`, damit Unterprozesse mitgehen) und `busy = false`. Die Korrekturrunde wird ebenfalls abgebrochen. Die Oberfläche zeigt nach dem Abbrechen sofort wieder den Prompt (siehe UX-063).

**Begründung:** Abbrechen ist ab 10 s Wartezeit Pflicht und muss wirken (NN/g Response Times; Nielsen H3).

**Erwarteter Nutzen:** Schnelles Korrigieren eines Prompts, kein verschwendetes Kontingent.

**Abhängigkeiten:** Synergie: UX-022, UX-063

**Risiken:** Prozessbaum unter Windows sauber beenden; Test auf dem PC nötig.

**Evidenz:** Eigene Messung mit curl (abgebrochener Request, danach 429); Code server/app.ts `/api/generate`, server/claude.ts.

**Akzeptanzkriterien:**

- [ ] Abbrechen nach 1 s, neue Anfrage innerhalb von 1 s wird angenommen.
- [ ] Nach dem Abbrechen läuft kein claude-Prozess mehr (Task-Manager / `ps`).
- [ ] Servertest mit Fake-CLI und Verzögerung deckt das ab.

### UX-010 – Fehlermeldungen für die Desktop-App statt für Entwickler

- **Empfehlungsklasse:** P1 – Sehr empfohlen
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Fehlertexte (api.ts, server/claude.ts, Dialogs)

**Aktueller Zustand:** Beispiele: „Das lokale Backend ist nicht erreichbar. Läuft „npm start“?“; „Fehler 502“; „Claude Code meldet einen Fehler: <bis zu 500 Zeichen Rohausgabe>“ als Titel; „Starte einmal „claude“ im Terminal und melde dich an.“

**Problem:** In der installierten App gibt es kein „npm start“. Auf Nicolais PC ist `claude` nicht im PATH; der Anmeldehinweis führt ins Leere. Rohausgabe im Titel ist unlesbar. „Fehler 502“ sagt nichts.

**Empfohlene Lösung:** Fehlerkatalog nach Art (`missing`, `auth`, `limit` – Nutzungslimit mit Freigabezeit, falls bekannt –, `too_long`, `timeout`, `failed`, `invalid`, `offline`, Rückfall `unbekannt` mit Rohtext) mit je einem Satz Ursache + einem Satz Lösung + Knopf (z. B. „Claude-Desktop-App öffnen“, „Einstellungen“, „Erneut versuchen“). Rohausgabe nur unter „Technische Details“ mit „Kopieren“. Anmeldehinweis nennt den gefundenen CLI-Pfad.

**Begründung:** Nielsen H9 und NN/g Error-Message-Guidelines: Problem in Nutzersprache, konkrete Lösung, keine Schuldzuweisung.

**Erwarteter Nutzen:** Selbsthilfe ohne Rückfrage beim Entwickler.

**Abhängigkeiten:** Synergie: UX-063, UX-036

**Risiken:** Keins.

**Evidenz:** Code src/ui/api.ts Zeile 23, server/claude.ts Zeile 110–111; eigene Messung offline.mjs („Fehler 502“); Gegenreview: ein simulierter Limit-Fehler im Format von server/claude.ts Zeile 111 erscheint als roher englischer Titel mit request_id (img/11-rohe-fehlermeldung.jpg; Antwort per Playwright-Route nachgestellt, echter CLI-Text nicht geprüft).

**Akzeptanzkriterien:**

- [ ] Kein Text der Oberfläche enthält „npm“, „Backend“ oder einen HTTP-Statuscode; kein Fehlertitel enthält englische Rohausgabe oder `request_id` (nur unter „Technische Details“).
- [ ] Jede Fehlerart hat einen Text mit Lösungsweg und mindestens einen Aktionsknopf.

### UX-013 – Beim Schließen nichts verlieren

- **Empfehlungsklasse:** P1 – Sehr empfohlen
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Electron-Hülle, automatische Sicherung

**Aktueller Zustand:** Kein `close`-Handler. Die Sicherung ist um 800 ms entprellt; schließt man direkt nach einer Änderung, kann der letzte Schritt fehlen. Es gibt keine Rückfrage.

**Problem:** Letzte Maßänderung oder ein frisch generiertes Modell kann beim schnellen Schließen fehlen; laufende Generierung wird kommentarlos verworfen.

**Empfohlene Lösung:** `close` abfangen: ausstehende Sicherung sofort schreiben (synchron über IPC), dann schließen. Läuft eine Generierung: Dialog „Claude erstellt gerade ein Modell. Trotzdem beenden?“ (Beenden / Abbrechen). Keine „Speichern?“-Frage, solange die Sicherung verlässlich ist (UX-002).

**Begründung:** Windows-Konvention: keine Daten beim Schließen verlieren; Fluent-Dialogrichtlinien.

**Erwarteter Nutzen:** Verlässliches Schließen.

**Abhängigkeiten:** Ersetzt durch: UX-011; Synergie: UX-002

**Risiken:** Keins.

**Evidenz:** Code electron/main.ts (kein close-Handler), actions.ts `scheduleAutosave` (800 ms).

**Akzeptanzkriterien:**

- [ ] Maß ändern und innerhalb von 100 ms schließen: Nach Neustart ist die Änderung da.
- [ ] Schließen während einer Generierung fragt nach.

### UX-066 – KI-Ergebnis an Bauteil und Stand binden

- **Empfehlungsklasse:** P1 – Sehr empfohlen
- **Aufwand:** Medium
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Generierung während der Wartezeit (actions.send, Projektmenü, Drop, Rückgängig, Einfügen)

**Aktueller Zustand:** Nur Strg+N prüft, ob Claude gerade arbeitet. Vorlage (Projektmenü/Dialog), Öffnen, Strg+O, Import, Drop, Rückgängig, „Zurück zu hier“, Einfügen und Entfernen bleiben aktiv. `send()` schreibt die Antwort später in den Verlauf, der dann gerade offen ist.

**Problem:** Im Gegenreview beobachtet: U-Halter, Änderung „Langlöcher“ gesendet, während der Wartezeit Vorlage „Abstandshalter“ geladen → danach heißt das Bauteil „Abstandshalter“, enthält aber die Geometrie des U-Halters; die Kamera bleibt auf 12 mm eingepasst; „Vorher zeigen“ vergleicht mit dem fremden Teil. Ein normaler Ablauf erzeugt ein vermischtes Dokument.

**Empfohlene Lösung:** Jede Generierung trägt Dokument-ID und Stand-ID, auf denen sie aufbaut. Passt das bei der Antwort nicht mehr (anderes Bauteil, Rückgängig, „Zurück zu hier“), wird nichts überschrieben, sondern ein Eintrag „Ergebnis für „U-Halter“ liegt bereit“ mit „Als neues Bauteil öffnen“ / „Trotzdem anwenden“. Maßänderungen während der Wartezeit werden nach dem Ergebnis als eigene Stände neu angewandt, wenn die Parameter-ID noch existiert. Bis die Bindung steht: dokumentwechselnde Aktionen während der Generierung wie Strg+N sperren mit Hinweis. Nach einer KI-Änderung einpassen, wenn sich die Hüllbox um mehr als 30 % ändert.

**Begründung:** Fehlervermeidung (Nielsen H5); Datenintegrität. Ersetzt die Sperre aus UX-014, die nur einen von acht Wegen schließt.

**Erwarteter Nutzen:** Keine vermischten Bauteile; man kann während der Wartezeit sinnvoll weiterarbeiten.

**Abhängigkeiten:** Ersetzt: UX-014; Synergie: UX-030, UX-011, UX-028

**Risiken:** Mehr Zustände → nur mit testbarer Befehlsschicht (UX-030) robust.

**Evidenz:** Gegenreview rev/walk1.json, rev/walk3.json, Screenshots img/10-ki-ergebnis-im-falschen-bauteil.jpg; Code `send()`, `loadTemplate`, `open`, `importFile`, `restoreEntry`, `undo` ohne Prüfung von `busy`.

**Akzeptanzkriterien:**

- [ ] E2E: Änderung senden, in der Wartezeit Vorlage/Projekt/Import laden → kein Stand des neuen Bauteils enthält Geometrie aus der Anfrage.
- [ ] E2E: Änderung senden, in der Wartezeit Strg+Z → Ergebnis wird als Angebot gezeigt, nicht auf den älteren Stand geschrieben.
- [ ] Nach einer KI-Änderung mit > 30 % Größenänderung ist das ganze Teil im Bild.

### UX-009 – App-Zoom (Strg + / − / 0) wiederherstellen

- **Empfehlungsklasse:** P1 – Sehr empfohlen
- **Aufwand:** Medium
- **Maßnahmenart:** Hinzufügen
- **Betroffener Bereich:** Electron-Hülle (electron/main.ts), Layout unter 1000 CSS-px

**Aktueller Zustand:** `win.removeMenu()` entfernt mit dem Menü auch die Standard-Zoomkürzel von Electron. Alle Schriftgrößen sind in px fest. Es gibt keine Möglichkeit, die Oberfläche zu vergrößern.

**Problem:** Bei 125 % Windows-Skalierung ist der Fließtext 13 px CSS ≈ 16 Gerätepixel, die Nebenschrift 11–12 px. Wer größer lesen will (Abstand zum Monitor, Werkstatt), hat keinen Weg. WCAG 1.4.4 (Text auf 200 %) ist nicht erfüllbar.

**Empfohlene Lösung:** Eigene Tastenkürzel im Renderer oder `before-input-event`: Strg+Plus/Minus/0 und Strg+Mausrad → `webContents.setZoomFactor` in Stufen 80–200 %, Wert gespeichert. Einstellung „Größe der Oberfläche“ zusätzlich im Einstellungsdialog. Weil 150 % bei 1426 px nur etwa 950 CSS-px Layoutbreite ergeben, braucht es eine Regel für schmale Layouts: unter 1100 CSS-px werden Verlauf und Bauteil-Spalte zu Überlagerungen (Erweiterung von UX-035).

**Begründung:** WCAG 1.4.4 Resize Text (über WCAG2ICT auf Desktop-Software übertragbar); Windows-Nutzer erwarten Strg+Mausrad-Zoom in Chromium-basierten Apps.

**Erwarteter Nutzen:** Lesbarkeit nach Bedarf; Barrierefreiheit.

**Abhängigkeiten:** Synergie: UX-016; Optional abhängig: UX-035, UX-055

**Risiken:** Layout bei 200 % prüfen (Mindestfenster).

**Evidenz:** Code electron/main.ts (`removeMenu`), styles.css (alle Größen in px); Test mit `font-size: 200%` am Root ohne Wirkung (18-text-200.png).

**Akzeptanzkriterien:**

- [ ] Strg+Plus vergrößert die gesamte Oberfläche, Strg+0 setzt zurück, der Wert bleibt nach Neustart.
- [ ] Bei 150 % Zoom und 1426 px Fensterbreite ist nichts abgeschnitten.

### UX-006 – Importierte Netze ohne CSG skalieren und drehen

- **Empfehlungsklasse:** P1 – Sehr empfohlen
- **Aufwand:** Medium
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Geometrie mit mesh-Knoten (geometry.ts, evalWorker.ts)

**Aktueller Zustand:** Jede Maßänderung an einem importierten Netz läuft durch die komplette JSCAD-Auswertung im Web Worker – auch wenn nur skaliert oder gedreht wird.

**Problem:** Gemessen: Kugel mit 156 240 Dreiecken – Import 30 s, jede einzelne Größenänderung 21 s. Mit 230 520 Dreiecken bricht schon der Import am 30-s-Limit ab. Die Kernfunktion „Import auf Maß skalieren“ ist für typische Downloads damit nicht praxistauglich.

**Empfohlene Lösung:** Fast Path: Besteht die Geometrie nur aus `mesh` mit `size`/`scale`/`rotate` (und `translate`), werden die Dreiecke direkt per Matrix transformiert (Millisekunden), ohne CSG. CSG nur, wenn Bohrungen/Booleans hinzukommen; dann das Netz einmal in JSCAD-Geometrie umwandeln und zwischenspeichern, Transformationen danach als Matrix anwenden.

**Begründung:** Rückmeldung unter 0,1 s bzw. 1 s für direkte Manipulation (NN/g Response Times). Der Großteil der Rechenzeit ist hier unnötig.

**Erwarteter Nutzen:** Skalieren großer Importe in Echtzeit; weniger Abbrüche.

**Abhängigkeiten:** Voraussetzung für: UX-007

**Risiken:** Zwei Rechenwege müssen dieselben Dreiecke liefern → Vergleichstest.

**Evidenz:** Eigene Messung probe3.mjs (g150.stl: 29,7 s Import, 21,5 s Maßänderung; gross.stl: Abbruch nach 31 s).

**Akzeptanzkriterien:**

- [ ] Netz mit 500 000 Dreiecken: Import < 3 s, Größenänderung < 200 ms auf dem Cloud-Container.
- [ ] Unit-Test: Fast Path und CSG-Pfad liefern bis 1e-4 mm gleiche Hüllbox und Dreiecksanzahl.

### UX-008 – Druckerprofil mit Druckraum und Druckplatte

- **Empfehlungsklasse:** P1 – Sehr empfohlen
- **Aufwand:** Medium
- **Maßnahmenart:** Hinzufügen
- **Betroffener Bereich:** Einstellungen, Modellansicht (Druckplatte), Druckbarkeit (checks.ts)

**Aktueller Zustand:** Es gibt kein Druckerprofil. Das Raster heißt „Druckplatte“, hat aber keine reale Größe. Die Druckbarkeitsprüfung kennt keinen Druckraum.

**Problem:** Gemessen: ein Teil mit 400 × 400 × 400 mm meldet „2 Hinweise“ (Auflage, Überhang), aber nichts zur Größe – auf keinem aktuellen Bambu-Drucker druckbar (A1 mini 180³, A1/P1S/X1C 256³, H2D 350 × 320 × 325). Nicolais Tannenbaum-Import war 404 × 404 × 180 mm.

**Empfohlene Lösung:** Einstellungen → „Drucker“: Auswahl (Bambu A1 mini, A1, P1S/P1P, P2S, X1C, H2D, H2S, eigener) mit Druckraum und Düse. Die Modellansicht zeigt die echte Plattengröße mit Rand; Teile, die nicht passen, werden rot umrandet; neue Prüfung „Passt in den Druckraum“ (mit Vorschlag „um Z drehen“ / „Diagonale passt“). Düse und Zugaben kommen aus einer Quelle (Druckerprofil plus Toleranzen, siehe UX-068).

**Begründung:** Branchenstandard in jedem Slicer; die Prüfung ist billig und verhindert einen Fehler, der sonst erst im Slicer auffällt.

**Erwarteter Nutzen:** Weniger Hin und Her mit Bambu Studio; realistische Größenwahrnehmung im Viewport.

**Abhängigkeiten:** Synergie: UX-015, UX-047, UX-068

**Risiken:** Druckraumangaben müssen gepflegt werden (Quellen in 02-industry-research.md).

**Evidenz:** Eigene Messung probe3.mjs (400 mm ohne Warnung); Druckraumtabelle in 02-industry-research.md; Projekt-Memory (Tannenbaum 404 × 404 × 180 mm).

**Akzeptanzkriterien:**

- [ ] Mit Profil „P1S“ meldet ein 300 mm langes Teil „Passt nicht in den Druckraum (256 × 256 × 256 mm)“.
- [ ] Raster in der Modellansicht entspricht der gewählten Plattengröße.

### UX-005 – Rückfrage als nicht blockierendes Formular

- **Empfehlungsklasse:** P1 – Sehr empfohlen
- **Aufwand:** Medium
- **Maßnahmenart:** Ersetzen, Vereinfachen
- **Betroffener Bereich:** Rückfragen von Claude (HistoryPanel QuestionCard, PromptStrip, actions.send)

**Aktueller Zustand:** Stellt Claude eine Rückfrage, wird die Eingabezeile still in einen Antwortmodus geschaltet (nur Platzhalter „Antwort auf die Rückfrage“). Jeder Text gilt als Antwort, bis „Verwerfen“ gedrückt wird. Die Frage steht im Verlauf, der bei Fenstern unter 1200 px zu ist.

**Problem:** Gemessen: Rückfrage zu einem neuen Gehäuse offen, danach Änderung für das aktuelle Teil eingetippt → wurde als Antwort gesendet und hat das aktuelle Bauteil durch ein neues ersetzt. Das ist ein versteckter Modus – genau die Modusfalle, die das erste Audit beseitigen wollte. Mehrere Fragen werden per Text in die Eingabezeile zusammengeklebt („…; Frage: Antwort“).

**Empfohlene Lösung:** Die Rückfrage erscheint als eigene Karte über der Eingabezeile (nicht nur im Verlauf): pro Frage ein Feld mit den Vorschlagsoptionen als Chips plus Freitext, Knöpfe „Mit diesen Antworten erstellen“, „Claude soll Werte vorschlagen“, „Verwerfen“. Die Eingabezeile bleibt die Eingabezeile für Änderungen am aktuellen Bauteil. Die Karte ist sichtbar unabhängig davon, ob der Verlauf offen ist.

**Begründung:** Moduswechsel ohne deutliche Anzeige verletzen Erwartungskonformität und Fehlertoleranz (ISO 9241-110). Amershi et al. G10: bei Unsicherheit nachfragen – aber die Antwort muss eindeutig zuordenbar sein.

**Erwarteter Nutzen:** Keine Fehlsendungen, schnellere Beantwortung (ein Klick pro Frage), mehrere Fragen gleichzeitig.

**Abhängigkeiten:** Synergie: UX-011; Optional abhängig: UX-030

**Risiken:** Formularkarte braucht Platz über dem Modell; bei 1000 × 640 px als Overlay mit Scrollen.

**Evidenz:** Eigene Messung walk.mjs (Gehäuse-Rückfrage, danach „KAPUTT bitte ändern“ als Antwort gewertet); Code `send()` (Zweig `s.question`), `QuestionCard.pick()`.

**Akzeptanzkriterien:**

- [ ] Während eine Rückfrage offen ist, sendet die Eingabezeile Änderungen an das aktuelle Bauteil.
- [ ] Jede Frage hat ein eigenes Antwortfeld; Antworten werden strukturiert an den Server übergeben.
- [ ] Rückfragekarte ist bei 1000, 1280 und 1426 px Breite ohne Öffnen des Verlaufs sichtbar.

### UX-007 – Große Netze: klare Grenze und „Vereinfachen“ statt Abbruch

- **Empfehlungsklasse:** P1 – Sehr empfohlen
- **Aufwand:** Medium
- **Maßnahmenart:** Hinzufügen, Verbessern
- **Betroffener Bereich:** Import (importers.ts, actions.importFile, Meldungen)

**Aktueller Zustand:** Dauert eine Berechnung länger als 30 s, bricht der Worker ab. Meldung beim Import: „Das importierte Netz ist für diese Änderung zu fein oder nicht sauber geschlossen. Die Vorschau zeigt weiter den letzten gültigen Stand.“

**Problem:** Der Text passt nicht zum Import (es gibt keine „Änderung“ und keine Vorschau; der Nutzer steht auf der Startansicht). Es gibt keinen Weg weiter außer „anderes Programm benutzen“.

**Empfohlene Lösung:** Vor dem Import Dreiecke zählen. Über einer Schwelle (nach UX-006 neu messen, z. B. 300 000): Dialog „Dieses Netz hat 1,2 Mio. Dreiecke. Für Bohrungen und Änderungen wird es vereinfacht (≈ 200 000, Abweichung < 0,05 mm).“ mit „Vereinfachen und importieren“ / „Nur ansehen und skalieren“ / „Abbrechen“. Quadric-Decimation im Worker. Meldungstexte nach Kontext (Import vs. Änderung).

**Begründung:** Fehlermeldungen sollen den Weg zur Lösung zeigen (Nielsen H9). Fachlich: FDM druckt ohnehin nicht feiner als ~0,05 mm.

**Erwarteter Nutzen:** Auch Druckvorlagen aus dem Netz lassen sich bearbeiten.

**Abhängigkeiten:** Voraussetzung: UX-006

**Risiken:** Vereinfachung kann feine Details (Text, Gewinde) glätten → Abweichung anzeigen.

**Evidenz:** Eigene Messung (gross.stl, Meldungstext), Code geomClient.ts Zeitlimit.

**Akzeptanzkriterien:**

- [ ] Import eines 1-Mio.-Dreieck-Netzes endet nie mit Zeitüberschreitung, sondern mit einer Wahl.
- [ ] Keine Meldung erwähnt „Änderung“ oder „Vorschau“, wenn es noch kein Bauteil gibt.

### UX-012 – Qualität der Generierung mit echter CLI messen (Prüfsatz)

- **Empfehlungsklasse:** P1 – Sehr empfohlen
- **Aufwand:** Medium
- **Maßnahmenart:** Hinzufügen
- **Betroffener Bereich:** Tests, Prompt (scripts/acceptance.ts, server/prompt.ts)

**Aktueller Zustand:** E2E-Tests (73) laufen nur gegen eine Attrappe mit festen Antworten. Der Abnahmetest mit echter CLI hat 24 Prüfungen für wenige Teile. Es gibt keine Kennzahl, wie oft ein Prompt beim ersten Mal ein brauchbares Teil liefert.

**Problem:** Der Kern des Produkts ist die Generierung. Studien zu Text-zu-CAD berichten nur 28–65 % brauchbare Ergebnisse. Ob MorphSmith besser oder schlechter liegt, ob Prompt-Änderungen helfen und welche Teilarten scheitern, ist unbekannt. Jede Oberflächenverbesserung ist zweitrangig, solange das unbekannt ist.

**Empfohlene Lösung:** Prüfsatz mit 30–50 realistischen deutschen Prompts (Halter, Winkel, Gehäuse mit Deckel, Clips, Adapter, mit/ohne Skizze), je mit erwarteten Außenmaßen und Pflichtmerkmalen. Skript läuft auf dem PC mit echter CLI, misst Erfolgsquote, Versuche, Dauer, Rückfragequote, Validierungsfehler und schreibt einen Bericht. Vor jeder Prompt- oder Modelländerung ausführen.

**Begründung:** Ohne Messung keine gezielte Verbesserung (ISO 9241-210: Gestaltungslösungen anhand von Evaluierung verfeinern).

**Erwarteter Nutzen:** Belastbare Aussage zur Kernqualität; Prompt-Regressionen werden sichtbar.

**Abhängigkeiten:** Synergie: UX-050

**Risiken:** Kosten/Kontingent pro Lauf; Ergebnisse streuen → mehrere Läufe.

**Evidenz:** Code scripts/acceptance.ts, tests/fake-claude.mjs; Quellenlage in 02-industry-research.md (arXiv 2505.06507).

**Akzeptanzkriterien:**

- [ ] Ein Befehl erzeugt einen Bericht mit Erfolgsquote je Teilart.
- [ ] Erster Bericht liegt im Repo unter docs/; Zielwert wird danach festgelegt.

### UX-011 – Bauteilbibliothek: jedes Bauteil ist ein automatisch gespeichertes Dokument

- **Empfehlungsklasse:** P1 – Sehr empfohlen
- **Aufwand:** Groß
- **Maßnahmenart:** Umstrukturieren, Neuentwickeln, Vereinfachen
- **Betroffener Bereich:** Dokumentmodell, Startansicht, Projektmenü, Speichern

**Aktueller Zustand:** Es gibt genau ein offenes Projekt, eine automatische Sicherung (eine Datei) und einen Einzelplatz für das vorige Bauteil. Speichern erzeugt eine .json-Datei an beliebigem Ort. Strg+Z holt auf der Startansicht ein anderes Projekt zurück.

**Problem:** Das Modell „Datei speichern“ passt nicht zur Arbeitsweise (viele kleine Teile, schnelle Iteration, Export in den Slicer). Es erzeugt Datenverlust (UX-001), widersprüchliche Statustexte („nicht gespeichert, automatisch gesichert“) und eine Sonderlogik, bei der Rückgängig die Dokumentgrenze überschreitet.

**Empfohlene Lösung:** Lokale Bibliothek in `%APPDATA%\MorphSmith\bauteile\` (eine Datei pro Bauteil, automatisch gespeichert bei jeder Änderung). Startansicht zeigt oben „Zuletzt bearbeitet“ als Raster mit Vorschaubild, Name, Datum (Suche ab 20 Einträgen). „Neues Bauteil“ legt immer ein neues Dokument an; nichts wird ersetzt. „Speichern unter …“ wird zu „Als Datei exportieren …“; „Öffnen“ importiert eine Datei in die Bibliothek. Löschen nur mit Papierkorb (30 Tage). Strg+Z wirkt nur innerhalb des Bauteils. Die Kopfzeile zeigt „Gespeichert · 20:45“. Extern geöffnete Dateien (Öffnen, Doppelklick nach UX-020, Ziehen) werden in die Bibliothek übernommen; der Ursprungspfad bleibt gespeichert, „Als Datei exportieren“ schlägt ihn vor. Aus UX-013 übernommen: ausstehende Sicherung beim Schließen sofort schreiben, Rückfrage beim Schließen während einer Generierung. Generierungen sind an ihr Bauteil gebunden (UX-066).

**Begründung:** So arbeiten Figma, Onshape, Shapr3D und Bambu Studio (Projektliste). Automatisches Speichern entfernt eine ganze Klasse von Fehlern und Entscheidungen (Nielsen H5, H7).

**Erwarteter Nutzen:** Kein Datenverlust, kein Speichern-Dialog, schnelles Wiederfinden alter Teile.

**Abhängigkeiten:** Voraussetzung: UX-030, UX-048; Ersetzt: UX-001, UX-013 (teilweise), UX-026, UX-044, UX-051; Synergie: UX-020, UX-002, UX-066

**Risiken:** Migration: vorhandene autosave.json und zuletzt geöffnete Dateien in die Bibliothek übernehmen. Wer Dateien in Ordnern organisiert, braucht weiter Export/Import.

**Evidenz:** Code actions.ts (`startFresh`, `restorePrevious`, `scheduleAutosave`), TopBar.tsx `savedLabel`; eigene Messung probe2.mjs; Vergleich in 02-industry-research.md (Figma, Onshape).

**Akzeptanzkriterien:**

- [ ] Nach 20 erzeugten, nie manuell gespeicherten Bauteilen sind alle 20 in der Bibliothek, auch nach Neustart.
- [ ] Es gibt keinen Weg, ein Bauteil ohne bewusstes Löschen zu verlieren; Gelöschtes ist 30 Tage wiederherstellbar.
- [ ] Strg+Z auf der Startansicht tut nichts.
- [ ] Vorhandene Sicherung, zuletzt geöffnete Dateien und der Ordner „geschlossen“ aus UX-001 erscheinen nach dem Update in der Bibliothek.
- [ ] Wechselt der Nutzer während einer Generierung das Bauteil, landet das Ergebnis im ursprünglichen Bauteil.
- [ ] Maß ändern und innerhalb von 100 ms schließen: Nach Neustart ist die Änderung da.

### UX-030 – Befehlsschicht aufteilen und testbar machen

- **Empfehlungsklasse:** P1 – Sehr empfohlen
- **Aufwand:** Groß
- **Maßnahmenart:** Umstrukturieren
- **Betroffener Bereich:** Technische Architektur (src/ui/state/actions.ts)

**Aktueller Zustand:** actions.ts (34 KB) vereint Rechnen, Verlauf, Dateien, Generierung, Import, Export, Einstellungen und Meldungen mit modulweiten Variablen (`reqId`, `editTimer`, `abort`, `noticeTimer`). Es gibt keine Unit-Tests für die Befehle; Abläufe sind nur per E2E geprüft.

**Problem:** Mehrere der gefundenen Fehler (Datenverlust, Rückfragemodus, Bearbeiten während Generierung) sind Zustandsfehler an den Nahtstellen dieses Moduls. Ohne Tests bleiben sie unentdeckt, bis ein manueller Durchlauf sie findet.

**Empfohlene Lösung:** Aufteilen in Dokument (Verlauf, Werte, Speichern), Generierung (Anfrage, Abbruch, Rückfrage als expliziter Zustandsautomat: idle → laufend → rückfrage → fertig/fehler), Import, Export, UI-Zustand. Reine Funktionen mit Unit-Tests (Vitest + jsdom), Seiteneffekte über injizierbare Adapter (API, Plattform).

**Begründung:** Die technische Ursache wiederkehrender UX-Fehler beheben (nachweislich UX-001, UX-005, UX-014, UX-066); ohne testbare Zustandsübergänge halten die P1-Korrekturen nicht. Daher P1 aus der Wirkung, nicht aus der Reihenfolge.

**Erwarteter Nutzen:** Weniger Regressionen, sichere Umsetzung von UX-011/UX-005.

**Abhängigkeiten:** Voraussetzung für: UX-011, UX-005, UX-040; Synergie: UX-066

**Risiken:** Umbau ohne Funktionsänderung → E2E als Sicherheitsnetz vorher grün.

**Evidenz:** Code-Analyse actions.ts; tests/ enthält core, server, migrate, cli-detect – keine UI-Befehle.

**Akzeptanzkriterien:**

- [ ] Kein Modul in state/ über 12 KB.
- [ ] Generierung ist ein expliziter Zustandsautomat mit Unit-Tests für alle Übergänge.
- [ ] Unit-Tests für Neues Bauteil, Rückgängig, Rückfrage, Abbruch vorhanden; E2E weiter grün.

### UX-023 – Vorlagenwerte nicht als „von Claude ergänzt“ ausgeben

- **Empfehlungsklasse:** P2 – Empfohlen
- **Aufwand:** Trivial
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Bauteil-Spalte (Inspector Vorschlagsleiste), templates.json

**Aktueller Zustand:** Vorlagen enthalten 7 Parameter mit `source: vorschlag`. Nach „Vorlage U-Halter“ steht oben „3 Werte haben Claude ergänzt“.

**Problem:** Claude war nicht beteiligt. Falsche Herkunftsangaben untergraben das Vertrauen in alle anderen Angaben.

**Empfohlene Lösung:** Vorlagen setzen `source: angegeben`, oder die Leiste unterscheidet die Herkunft: „3 Werte sind Vorschläge der Vorlage“. Herkunft im Verlaufseintrag speichern.

**Begründung:** Ehrliche Systemrückmeldung; Amershi G11 (erklären, warum das System etwas tut).

**Erwarteter Nutzen:** Vertrauen in die Kennzeichnung.

**Abhängigkeiten:** Synergie: UX-038

**Risiken:** Keins.

**Evidenz:** img/02-modell-1426.jpg; grep templates.json (7 × vorschlag).

**Akzeptanzkriterien:**

- [ ] Nach dem Laden einer Vorlage erwähnt kein Text Claude.

### UX-029 – Fähigkeiten und Grenzen von Claude vorab zeigen

- **Empfehlungsklasse:** P2 – Empfohlen
- **Aufwand:** Trivial
- **Maßnahmenart:** Hinzufügen
- **Betroffener Bereich:** Startansicht, Eingabezeile

**Aktueller Zustand:** Startansicht: „Bauteil mit den wichtigen Maßen beschreiben. Fehlende Maße fragt Claude nach oder schlägt sie vor.“ Grenzen (keine Gewinde, keine Einzelkantenrundung, importierte Netze bleiben fest) stehen nur im README.

**Problem:** Nutzer erfahren Grenzen erst durch Fehlschläge nach 60 s Wartezeit.

**Empfohlene Lösung:** Unter der Eingabe eine Zeile „Gut für: Halter, Winkel, Gehäuse, Clips, Adapter. Nicht möglich: echte Gewinde, freie Formen.“ mit „Mehr“ (Popover mit Grenzen und Tipps, welche Maße wichtig sind).

**Begründung:** Amershi G1/G2 (klarmachen, was das System kann und wie gut); PAIR Mental Models.

**Erwarteter Nutzen:** Weniger aussichtslose Anfragen.

**Abhängigkeiten:** –

**Risiken:** Text aktuell halten.

**Evidenz:** README Abschnitt „Grenzen“; StartScreen-Text.

**Akzeptanzkriterien:**

- [ ] Startansicht nennt in einer Zeile mindestens zwei Grenzen.

### UX-069 – Fehler beim Speichern, Exportieren und Öffnen sichtbar; atomar schreiben

- **Empfehlungsklasse:** P2 – Empfohlen
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Desktop-IPC (saveFile, openProject, tempWrite), actions.save/export

**Aktueller Zustand:** `writeFileSync`/`readFileSync` ohne try/catch; `save()`, `exportStl()`, `export3mf()`, `sendToSlicer()` fangen Fehler nicht ab (unbehandelte Promise-Ablehnung, keine Meldung). Geschrieben wird direkt in die Zieldatei.

**Problem:** Bei OneDrive-Sperre, Schreibschutz, „Überwachtem Ordnerzugriff“ oder vollem Laufwerk sieht der Nutzer nichts. Ein Abbruch beim Schreiben hinterlässt eine halbe JSON-Datei, die sich nicht mehr öffnen lässt.

**Empfohlene Lösung:** IPC-Handler geben `{ error }` zurück; Speichern/Export zeigen Ursache und „Speichern unter …“. Schreiben über `datei.tmp` + `rename`. Globaler `unhandledrejection`-Handler meldet unbekannte Fehler einheitlich.

**Begründung:** Nielsen H1 und H9; Datenintegrität.

**Erwarteter Nutzen:** Kein vermeintliches Speichern, keine zerstörten Dateien.

**Abhängigkeiten:** Synergie: UX-002, UX-067, UX-070

**Risiken:** Keins.

**Evidenz:** Gegenreview: electron/ipc.ts, actions.ts (`save`, `export*`, `sendToSlicer`); Screenshot rev/shots/12-oeffnen-kaputt.png. ★ Fehlerfall nicht in der .exe ausgelöst.

**Akzeptanzkriterien:**

- [ ] ★ Speichern auf eine schreibgeschützte Datei zeigt binnen 1 s eine Fehlermeldung mit „Speichern unter …“; der Status bleibt „geändert“.
- [ ] Ein beim Schreiben beendeter Prozess hinterlässt die alte Datei lesbar.

### UX-070 – Fehlerseite statt weißer Seite

- **Empfehlungsklasse:** P2 – Empfohlen
- **Aufwand:** Minimal
- **Maßnahmenart:** Hinzufügen
- **Betroffener Bereich:** React-Wurzel (main.tsx), Electron-Renderer

**Aktueller Zustand:** `<App />` ohne Error Boundary, kein `unhandledrejection`-/`error`-Handler, kein `render-process-gone` in Electron.

**Problem:** Ein Renderfehler (z. B. ungewöhnliche Modelldaten aus Claude oder einem alten Projekt) ergibt eine leere Seite; F5 gibt es in der .exe nicht. Kommt der Fehler aus der automatischen Sicherung, stürzt die App bei jedem Start erneut ab.

**Empfohlene Lösung:** Error Boundary um die Werkbank: „Etwas ist schiefgelaufen. Dein Bauteil ist gesichert.“ mit „Neu laden“, „Ohne Wiederherstellung starten“, „Fehlerbericht kopieren“; Hinweis, falls eine laufende Änderung dabei abgebrochen wurde. Scheitert die Wiederherstellung zweimal in Folge, wird beim nächsten Start gefragt statt geladen. Electron lädt bei `render-process-gone` neu.

**Begründung:** Branchenstandard für Desktop-Apps; Fehlertoleranz (ISO 9241-110).

**Erwarteter Nutzen:** Kein Totalausfall, keine Absturzschleife.

**Abhängigkeiten:** Synergie: UX-069, UX-003

**Risiken:** Keins.

**Evidenz:** Gegenreview: src/ui/main.tsx, App.tsx (`restoreAutosave` beim Start), electron/main.ts (grep ohne Treffer).

**Akzeptanzkriterien:**

- [ ] Ein künstlicher Fehler im Inspector zeigt die Fehlerseite; „Neu laden“ stellt das Bauteil wieder her.
- [ ] Eine Sicherung, die beim Rendern einen Fehler auslöst, führt beim zweiten Start nicht wieder zum Absturz.

### UX-068 – Eine Quelle für Bohrungsmaße (Toleranzprofil gilt auch beim Einfügen)

- **Empfehlungsklasse:** P2 – Empfohlen
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Einstellungen → Toleranzen, Einfügen (holes.ts), Prompt

**Aktueller Zustand:** Claude bekommt „Durchgangsloch = Nenndurchmesser + Zugabe“ (Standard 0,3 → M3 3,3 mm). Eingefügte Normbohrungen nutzen feste ISO-273-Werte (M3 3,4 mm) und lesen die Einstellung nie.

**Problem:** Dieselbe M3-Bohrung ist je nach Weg 3,3 oder 3,4 mm. Wer nach einem Probedruck die Zugabe ändert, bekommt beim Einfügen weiter den alten Wert – falsche Passungen, die erst nach dem Druck auffallen.

**Empfohlene Lösung:** `holeDefaultDiameter` berechnet Durchgang = Nenn + Zugabe, Taschen + Passung; ohne Profil ISO-Werte. Der Hinweis im Einfügen-Ausklapper nennt die Herkunft („Norm M3 + 0,3 mm Zugabe aus den Einstellungen“). Mit UX-008 wandern die Werte ins Druckerprofil.

**Begründung:** Konsistenz (Nielsen H4); eine globale Einstellung muss global wirken.

**Erwarteter Nutzen:** Vorhersehbare Passungen.

**Abhängigkeiten:** Synergie: UX-008, UX-047

**Risiken:** Bestehende Projekte behalten ihre gespeicherten Durchmesser.

**Evidenz:** Gegenreview: src/core/holes.ts (HOLE_TABLE), server/prompt.ts Zeile 132, Dialogs.tsx („Zugabe Schraubenloch“), Stage.tsx InsertFlyout.

**Akzeptanzkriterien:**

- [ ] Mit Zugabe 0,3 hat eine eingefügte M3-Durchgangsbohrung Ø 3,3 mm, mit 0,15 Ø 3,15 mm.
- [ ] Claude und Einfügen erzeugen bei gleichem Profil denselben Durchmesser (Test mit Fake-CLI und `placeElement`).

### UX-014 – Maße während einer KI-Änderung nicht stillschweigend verlieren

- **Empfehlungsklasse:** P2 – Empfohlen
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Bauteil-Spalte während Generierung

**Aktueller Zustand:** Während Claude rechnet, bleiben alle Maßfelder editierbar. Das Ergebnis basiert auf den Werten zum Sendezeitpunkt und wird darübergelegt.

**Problem:** Was der Nutzer in den 20–90 s Wartezeit ändert, ist danach im Modell nicht mehr wirksam (steht nur noch weiter oben im Verlauf). Kein Hinweis.

**Empfohlene Lösung:** Geht in UX-066 auf (Ergebnis an Bauteil und Stand binden; Maßänderungen in der Wartezeit werden danach als eigene Stände neu angewandt). Nur falls UX-066 nicht kommt: Variante A: Maßfelder während einer Änderung schreibgeschützt mit Hinweis „Claude ändert das Bauteil – Maße sind danach wieder bearbeitbar“. Ansehen, Messen, Schnitt bleiben möglich. Variante B: Änderungen während der Wartezeit merken und nach dem Ergebnis automatisch erneut anwenden, wenn die Parameter-ID noch existiert (mit Eintrag im Verlauf).

**Begründung:** Fehlervermeidung (Nielsen H5). Variante A ist einfach und ehrlich.

**Erwarteter Nutzen:** Keine verlorenen Eingaben.

**Abhängigkeiten:** Ersetzt durch: UX-066; Synergie: UX-028

**Risiken:** A schränkt kurz ein; bei Neuerstellung nicht nötig.

**Evidenz:** Eigene Messung walk.mjs („Inspector während busy editierbar = true“), Code `send()` (`values` beim Senden).

**Akzeptanzkriterien:**

- [ ] Während einer KI-Änderung lässt sich kein Maß verändern ODER jede währenddessen gemachte Änderung ist im Ergebnis enthalten.
- [ ] Der Zustand ist sichtbar erklärt.

### UX-019 – Verlaufsaktionen sichtbar statt nur bei Hover

- **Empfehlungsklasse:** P2 – Empfohlen
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Verlauf (HistoryPanel, styles.css .e-acts)

**Aktueller Zustand:** „Zurück zu hier“ und „Vorher zeigen“ haben `opacity: 0`, solange der Eintrag nicht aktuell, nicht gehovert und nicht fokussiert ist. Der unsichtbare Platz bleibt reserviert (Lücken im Verlauf, img/04-verlauf-nach-ki-aenderung.jpg).

**Problem:** Die wichtigste Verlaufsfunktion ist ohne Maus-Hover nicht auffindbar; leere Flächen wirken wie Layoutfehler.

**Empfohlene Lösung:** Eintrag anklickbar machen (Auswahl, Hervorhebung). Der ausgewählte Eintrag zeigt seine Aktionen, die anderen nicht (auch kein reservierter Platz). Tastatur: Verlauf als Liste mit Pfeiltasten, Enter = „Zurück zu hier“.

**Begründung:** NN/g: Hover-only-Bedienelemente sind schlecht auffindbar; Tastaturbedienung (WCAG 2.1.1).

**Erwarteter Nutzen:** Auffindbarkeit, ruhigeres Layout.

**Abhängigkeiten:** Synergie: UX-042

**Risiken:** Keins.

**Evidenz:** styles.css Zeile 144; Screenshot img/04-verlauf-nach-ki-aenderung.jpg.

**Akzeptanzkriterien:**

- [ ] Ohne Hover ist für den ausgewählten Eintrag „Zurück zu hier“ sichtbar.
- [ ] Keine leeren Flächen unter Verlaufseinträgen.
- [ ] Pfeiltasten wechseln den Eintrag.

### UX-027 – Meldungen mit Aktion bleiben, bis sie erledigt sind

- **Empfehlungsklasse:** P2 – Empfohlen
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Meldungsleiste (NoticeBar, actions.notify)

**Aktueller Zustand:** Meldungen verschwinden nach 3,5 s (Info) bzw. 9 s (Fehler/Aktion), auch solche mit „„Winkel“ zurückholen“. Position mittig unten über dem Modell bzw. über den Vorlagen.

**Problem:** Die einzige Rettung nach versehentlichem „Neu“ verschwindet nach 9 s. Die Meldung verdeckt Modell und Vorlagenkarten (img/01-start-1426.jpg).

**Empfohlene Lösung:** Meldungen mit Aktion bleiben bis zum Schließen oder bis zur nächsten Aktion am Bauteil; reine Bestätigungen 5 s, pausieren bei Hover/Fokus. Position unten links im Modellbereich (nicht über der Mitte), Stapel von max. 3 (Pflicht, sonst verdrängt die nächste Meldung die Rettungsaktion).

**Begründung:** WCAG 2.2.1 Timing Adjustable; NN/g zu Toasts mit Aktionen.

**Erwarteter Nutzen:** Rettungsaktionen bleiben erreichbar; weniger Verdeckung.

**Abhängigkeiten:** Synergie: UX-011

**Risiken:** Keins.

**Evidenz:** Code actions.ts `notify` (Timeouts), img/01-start-1426.jpg.

**Akzeptanzkriterien:**

- [ ] Eine Meldung mit Aktionsknopf ist nach 60 s noch sichtbar und wird von einer folgenden Meldung nicht verdrängt (Stapel).
- [ ] Eine erfolgreiche Folgeaktion ersetzt eine veraltete Fehlermeldung derselben Art.
- [ ] Speichern der Einstellungen gibt eine Rückmeldung.
- [ ] Meldungen verdecken nicht die Mitte des Modells.

### UX-017 – Windows-Kontrastdesigns unterstützen

- **Empfehlungsklasse:** P2 – Empfohlen
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Designsystem (Fokus, Rahmen)

**Aktueller Zustand:** Fokus wird nur per `box-shadow` gezeichnet (`outline: none`). Kein `@media (forced-colors: active)`.

**Problem:** In Windows-Kontrastdesigns rendert Chromium keine box-shadows → Fokus unsichtbar, Auswahlzustände (Petrol-Hintergrund) verschwinden.

**Empfohlene Lösung:** Fokus als `outline: 2px solid` mit `outline-offset` (box-shadow nur zusätzlich). `@media (forced-colors: active)`: Systemfarben für aktive Werkzeuge, Segment-Auswahl, Maßfehler; SVG-Icons mit `currentColor`.

**Begründung:** WCAG 2.4.7 Focus Visible, 1.4.11 Non-text Contrast; Windows-Barrierefreiheit.

**Erwarteter Nutzen:** Bedienbar für Nutzer von Kontrastdesigns.

**Abhängigkeiten:** –

**Risiken:** Keins.

**Evidenz:** styles.css Zeile 37 (`:focus-visible { outline: none; box-shadow: … }`), keine forced-colors-Regel (grep).

**Akzeptanzkriterien:**

- [ ] In Chromium mit `forced-colors: active` (Playwright-Emulation) ist der Fokus auf allen Knöpfen sichtbar.
- [ ] Aktives Werkzeug ist im Kontrastdesign unterscheidbar.

### UX-018 – Klickziele mindestens 24 × 24 px

- **Empfehlungsklasse:** P2 – Empfohlen
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Komponenten (Chips, Plakette, kleine Knöpfe)

**Aktueller Zustand:** Gemessen: Maßfelder wirken 93 × 28 px groß, klickbar ist aber nur das innere Eingabefeld mit 64 × 19 px (Klick auf Rahmen oder „mm“ fokussiert nicht); Druckbar-Plakette 86 × 22 px; Beispiel-Chips 25 px; Elemente-Löschen 14-px-Symbol.

**Problem:** WCAG 2.2 2.5.8 verlangt 24 × 24 px (oder ausreichenden Abstand). Kleine Ziele kosten Zeit und erzeugen Fehlklicks (Fitts).

**Empfohlene Lösung:** Ganzer Maßfeld-Rahmen fokussiert das Feld (`<label>` bzw. Klick → focus). Mindesthöhe 24 px für alle interaktiven Elemente (Chips 28 px, Plakette 24 px), Trefferfläche bei Symbolknöpfen per Padding auf ≥ 28 px.

**Begründung:** WCAG 2.2 Target Size (Minimum).

**Erwarteter Nutzen:** Weniger Fehlklicks.

**Abhängigkeiten:** Synergie: UX-016

**Risiken:** Leicht mehr Platzbedarf.

**Evidenz:** Eigene Messung walk.mjs („Kleinste Klickziele“), korrigiert durch Gegenreview (rev/m4.mjs: Klick auf Rahmen → activeElement = BODY).

**Akzeptanzkriterien:**

- [ ] Automatischer Test: keine sichtbare Trefferfläche unter 24 × 24 px (außer Inline-Links im Fließtext).
- [ ] Klick auf „mm“ oder den Rand eines Maßfelds setzt den Fokus ins Feld.

### UX-021 – Fenstergröße an den Arbeitsbereich anpassen und merken

- **Empfehlungsklasse:** P2 – Empfohlen
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Electron-Hülle

**Aktueller Zustand:** Startgröße fest 1440 × 900, keine Speicherung von Größe/Position/Maximiert.

**Problem:** Bei 1920 × 1080 und 125 % ist der Arbeitsbereich etwa 1536 × 824 logische Pixel – 900 px Höhe passen nicht, das Fenster ragt unter die Taskleiste (Annahme, auf dem PC zu prüfen). Jeder Start beginnt wieder mit derselben Größe.

**Empfohlene Lösung:** Startgröße = min(1440 × 900, 90 % des Arbeitsbereichs von `screen.getDisplayNearestPoint`), zentriert. Größe, Position und Maximiert-Zustand speichern und beim Start wiederherstellen (prüfen, ob der Monitor noch existiert).

**Begründung:** Windows-Konvention; Mehrmonitorbetrieb.

**Erwarteter Nutzen:** Kein Nachjustieren nach jedem Start.

**Abhängigkeiten:** –

**Risiken:** Keins.

**Evidenz:** Code electron/main.ts (`width: 1440, height: 900`); Rechnung 1080/1,25 = 864 minus Taskleiste.

**Akzeptanzkriterien:**

- [ ] Bei 1536 × 824 Arbeitsbereich startet das Fenster vollständig sichtbar.
- [ ] Maximiert geschlossen → maximiert gestartet.

### UX-026 – Startansicht: Weitermachen vor Neubeginnen

- **Empfehlungsklasse:** P2 – Empfohlen
- **Aufwand:** Minimal
- **Maßnahmenart:** Umstrukturieren
- **Betroffener Bereich:** Startansicht (PromptStrip StartScreen)

**Aktueller Zustand:** Reihenfolge: Marke, Überschrift, Eingabe, 3 Beispiel-Chips, 8 Vorlagen, „Vorhandenes öffnen“, „Zuletzt bearbeitet“ (max. 5, nur Desktop). Höhe 948 px bei 732 px sichtbarem Bereich; „Zuletzt bearbeitet“ liegt unter dem Falz.

**Problem:** Für einen wiederkehrenden Nutzer ist „Weiterarbeiten“ die häufigste Aufgabe, steht aber ganz unten. Die Marke steht doppelt (Kopfzeile und über der Überschrift).

**Empfohlene Lösung:** Kurzfristig: „Zuletzt bearbeitet“ direkt unter die Eingabe (horizontale Leiste mit Vorschaubild), Vorlagen danach, Beispiel-Chips nur bei leerer Liste. Zweite Markennennung entfernen. Langfristig vollständig in UX-011 (Bibliothek als Startansicht).

**Begründung:** Häufigkeit bestimmt Position (Informationsarchitektur); NN/g Empty States.

**Erwarteter Nutzen:** Weniger Scrollen, schnelleres Weitermachen.

**Abhängigkeiten:** Ersetzt durch: UX-011

**Risiken:** Keins.

**Evidenz:** Messung walk.mjs (`start scrollHeight` 948/732), img/01-start-1426.jpg.

**Akzeptanzkriterien:**

- [ ] Bei 1426 × 780 ist mindestens ein zuletzt bearbeitetes Bauteil ohne Scrollen sichtbar.

### UX-031 – Übergabe an Bambu Studio absichern

- **Empfehlungsklasse:** P2 – Empfohlen
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Slicer-Übergabe (actions.sendToSlicer, ipc.ts openWith)

**Aktueller Zustand:** MorphSmith schreibt eine 3MF in den Temp-Ordner und startet die Slicer-EXE mit dem Pfad. Erfolg wird gemeldet, sobald der Prozess gestartet ist.

**Problem:** Laut Bambu-Issue #4223 und Autodesk-Forum geht die Datei bei bereits laufender Bambu-Instanz teils verloren. MorphSmith meldet trotzdem „An Bambu Studio übergeben“. Temp-Dateien mit gleichem Namen werden überschrieben.

**Empfohlene Lösung:** Eindeutiger Dateiname (Name + Stand + Zeit). Läuft der Slicer schon (Prozessliste), Hinweis in der Erfolgsmeldung: „Falls Bambu Studio die Datei nicht zeigt: Im Explorer zeigen“ (Knopf). Meldung „An Bambu Studio gesendet“ statt „übergeben“. Auf dem PC mit laufender Instanz testen.

**Begründung:** Ehrliche Statusmeldung (Nielsen H1); bekannter Fehler des Zielprogramms.

**Erwarteter Nutzen:** Nutzer findet die Datei immer.

**Abhängigkeiten:** Synergie: UX-062

**Risiken:** Prozessprüfung unter Windows.

**Evidenz:** Recherche 02-industry-research.md (GitHub #4223); Code ipc.ts `openWith`, `tempWrite`.

**Akzeptanzkriterien:**

- [ ] Bei laufendem Slicer zeigt die Meldung „Im Explorer zeigen“.
- [ ] Zwei Übergaben hintereinander erzeugen zwei verschiedene Dateien.

### UX-047 – Druckregeln fachlich ergänzen

- **Empfehlungsklasse:** P2 – Empfohlen
- **Aufwand:** Medium
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Druckbarkeit (checks.ts)

**Aktueller Zustand:** Prüfungen: zusammenhängend, Auflage, Überhang > 45° (Fläche), dünnste Stelle (Strahltest gegen 2 × Düse).

**Problem:** Die Überhangprüfung meldet Decken horizontaler Bohrungen (druckbar bis ~Ø 8 mm) und jede waagerechte Unterseite, also auch kurze Brücken, als Überhang → Fehlalarme, die die Plakette „Druckbar“ entwerten. Elefantenfuß (Fase an der Unterkante bei Passungen) und Mindestgröße von Details fehlen.

**Empfohlene Lösung:** Bohrungsdecken bis Ø 8 mm und Brücken bis ca. 10 mm Spannweite aus der Überhangfläche herausrechnen; längere Brücken als eigener Hinweis. Neue Hinweise: Passflächen ohne Fase am Boden (Info), Details < Düse. Jede Meldung mit einem Satz Abhilfe.

**Begründung:** Druckregeln aus Prusa-KB, Hubs, Bambu-Wiki (02-industry-research.md). P2, weil Fehlalarme den Kernnutzen „druckbar“ entwerten.

**Erwarteter Nutzen:** Nützlichere Hinweise.

**Abhängigkeiten:** Synergie: UX-008, UX-015, UX-068

**Risiken:** Heuristiken → Hinweis, nie Blockade.

**Evidenz:** Code checks.ts; Recherche 02 Abschnitt B.8.

**Akzeptanzkriterien:**

- [ ] Eine waagerechte M4-Bohrung erzeugt keinen Überhang-Hinweis.
- [ ] Eine 8 mm lange Brücke erzeugt keinen Überhang-Hinweis, eine 20-mm-Brücke einen Brücken-Hinweis mit Abhilfe.

### UX-028 – Manuell geänderte Maße bei KI-Änderungen schützen

- **Empfehlungsklasse:** P2 – Empfohlen
- **Aufwand:** Medium
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** KI-Änderung (actions.send, diff.ts, Verlauf)

**Aktueller Zustand:** Bei einer Änderung schickt die App die aktuellen Werte mit. Nur gesperrte Werte werden danach erzwungen; alle anderen übernimmt die App so, wie Claude sie zurückgibt. Die Änderungsliste zeigt Unterschiede („Länge 90 → 70 mm“).

**Problem:** Ob Claude manuell eingestellte Werte beibehält, hängt vom Modell ab (mit der Attrappe wurden sie zurückgesetzt; mit echter CLI nicht geprüft). Ein zurückgesetztes Maß fällt nur auf, wenn man die Liste liest. Das Schloss als Schutz muss man vorher kennen.

**Empfohlene Lösung:** Werte, die der Nutzer seit der letzten KI-Antwort von Hand geändert hat, gelten für die nächste Anfrage automatisch als gesperrt, außer der Prompt nennt das Maß. Ändert Claude trotzdem einen Wert, den der Nutzer gesetzt hat, wird das im Verlaufseintrag hervorgehoben mit „Meine Werte wiederherstellen“ (ein Klick).

**Begründung:** Amershi G9 (effiziente Korrektur), Nielsen H3; schützt die Eingaben des Nutzers.

**Erwarteter Nutzen:** Weniger Nacharbeit nach KI-Änderungen.

**Abhängigkeiten:** Synergie: UX-014, UX-012

**Risiken:** Heuristik „Prompt nennt das Maß“ kann irren → Wiederherstellen-Knopf als Netz.

**Evidenz:** Code `send()` (keptLocked), walk.mjs Änderungsliste; offen: Verhalten echter CLI (UX-012).

**Akzeptanzkriterien:**

- [ ] Nach manueller Änderung von Länge und einer KI-Änderung „Bohrungen als Langloch“ bleibt Länge erhalten.
- [ ] Ein Prompt „alles 20 % größer“ ändert auch automatisch geschützte Werte oder fragt nach.
- [ ] Automatisch geschützte Werte sind im Feld mit eigenem Symbol (anders als das Schloss) sichtbar.
- [ ] Wird ein Nutzerwert geändert, gibt es im Verlaufseintrag „Meine Werte wiederherstellen“.

### UX-024 – Elemente ohne Maus platzieren

- **Empfehlungsklasse:** P2 – Empfohlen
- **Aufwand:** Medium
- **Maßnahmenart:** Hinzufügen
- **Betroffener Bereich:** Einfügen (Stage InsertFlyout, place.ts)

**Aktueller Zustand:** Bohrungen, Taschen und Zapfen lassen sich nur per Klick oder Ziehen auf eine Fläche platzieren. Danach sind Position und Ø als Maße editierbar.

**Problem:** WCAG 2.1.1 / 2.5.7: keine Tastatur- oder Nicht-Ziehen-Alternative. Auch für Mausnutzer fehlt „mittig auf Fläche X“ als präziser Weg; Klick trifft selten exakt die Mitte.

**Empfohlene Lösung:** Im Einfügen-Ausklapper: „Fläche“ als Auswahl (Oben, Unten, Vorne, Hinten, Links, Rechts bzw. benannte Flächen aus place.ts) + Abstand zur Flächenmitte X/Y + „Einfügen“. Klick auf das Modell füllt diese Felder nur vor. Enter fügt ein.

**Begründung:** WCAG 2.1.1 Keyboard, 2.5.7 Dragging Movements; Präzision wie in CAD (Bemaßung statt Augenmaß).

**Erwarteter Nutzen:** Präzise, schnellere Platzierung; Tastaturbedienung.

**Abhängigkeiten:** Synergie: UX-041, UX-025

**Risiken:** Benennung von Flächen bei komplexen Teilen (Liste mit Hervorhebung beim Hover).

**Evidenz:** README „Elemente platzieren geht nur mit der Maus“; Nachaudit offen; Code place.ts.

**Akzeptanzkriterien:**

- [ ] Eine M3-Durchgangsbohrung lässt sich nur mit Tastatur mittig auf die Oberseite setzen.
- [ ] Bei Mausklick stehen die berechneten Werte vor dem Einfügen in den Feldern.

### UX-015 – Druckbarkeitsbefunde im Modell zeigen

- **Empfehlungsklasse:** P2 – Empfohlen
- **Aufwand:** Medium
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Druckbarkeit (checks.ts, Viewer)

**Aktueller Zustand:** Befunde stehen als Text unten in der Bauteil-Spalte („Dünnste Stelle 0,6 mm – unter 0,8 mm“, „Überhänge … ca. 312 mm²“). `minWallThickness` kennt die Position (`at`), sie wird nicht genutzt.

**Problem:** Der Nutzer weiß nicht, wo die dünne Stelle oder der Überhang ist, und muss raten, welches Maß er ändern soll.

**Empfohlene Lösung:** Klick auf einen Befund markiert die Stelle im Modell (Pin an `at`, Überhangflächen eingefärbt, Kamera fährt hin). Optional „Überhänge einfärben“ im Anzeige-Menü dauerhaft.

**Begründung:** Fehlermeldungen sollen auf die Ursache zeigen (Nielsen H9); Slicer färben Überhänge ebenfalls ein.

**Erwarteter Nutzen:** Schnellere Korrektur, Lerneffekt für Druckregeln.

**Abhängigkeiten:** Synergie: UX-008, UX-047, UX-032

**Risiken:** Rechenzeit der Überhangmarkierung bei großen Netzen (Stichprobe nutzen).

**Evidenz:** Code src/core/checks.ts (`at` wird berechnet), Inspector.tsx (nur Text).

**Akzeptanzkriterien:**

- [ ] Klick auf „Dünnste Stelle“ zeigt einen Marker an der gemeldeten Koordinate.
- [ ] Überhangflächen sind bei aktivierter Option farbig.

### UX-022 – Fortschritt der Generierung in Phasen statt nur Sekunden

- **Empfehlungsklasse:** P2 – Empfohlen
- **Aufwand:** Medium
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Generierung (server generate.ts, Busy-Anzeige)

**Aktueller Zustand:** Anzeige „Claude erstellt das Modell · 12 s, meist 20 bis 90 s“. Der Server kennt die Phasen (Aufruf 1, Antwort abgelehnt, Korrekturaufruf 2, fertig) und schreibt sie nur ins Log.

**Problem:** Bei 60–90 s weiß der Nutzer nicht, ob etwas hängt; eine Korrekturrunde verdoppelt die Zeit unsichtbar.

**Empfohlene Lösung:** Server streamt Phasen (Server-Sent Events oder chunked JSON): „Claude entwirft“ → „Antwort wird geprüft“ → „Korrektur angefordert (2/2): <ein Satz Grund>“ → „Geometrie wird berechnet“. Anzeige als Schrittliste mit Zeit pro Schritt.

**Begründung:** NN/g Progress Indicators: über 10 s Fortschritt mit Struktur statt Spinner.

**Erwarteter Nutzen:** Vertrauen, weniger unnötige Abbrüche.

**Abhängigkeiten:** Synergie: UX-003, UX-037

**Risiken:** Streaming durch Electron-Backend testen.

**Evidenz:** Server-Log be.log („Antwort abgelehnt … Claude-Aufruf 2“), HistoryPanel `Busy`.

**Akzeptanzkriterien:**

- [ ] Bei einer Korrekturrunde zeigt die Oberfläche „Korrektur 2/2“ mit Grund.
- [ ] Jede Phase hat eine eigene Zeitangabe.

### UX-016 – Typografie an Windows anpassen: Text 14 px, Minimum 12 px

- **Empfehlungsklasse:** P2 – Empfohlen
- **Aufwand:** Medium
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Designsystem (styles.css Tokens)

**Aktueller Zustand:** Skala 11/12/13/15/20 px; Fließtext 13 px. Gezählt auf dem Modellbildschirm: 59 Textelemente 13 px, 40 × 12 px, 4 × 11 px (Zeitstempel, Zähler, Kürzel).

**Problem:** Fluent 2 sieht 14 px als Body vor, 12 px als Caption-Minimum. 11 px ist für Zeitstempel und Tastenkürzel unter dem Minimum. Die Dichte wirkt professionell, die Lesbarkeit ist bei 125 % aber knapp.

**Empfohlene Lösung:** Skala 12/14/16/20/28 (Caption/Body/Subtitle/Title/Display) wie Fluent 2; 11 px entfällt. Maßzeilen bleiben 32 px hoch (Zeilenhöhe anpassen). In rem definieren (UX-055).

**Begründung:** Microsoft Fluent 2 Typografie (Body 14/20); etablierte Konvention, keine harte Pflicht.

**Erwarteter Nutzen:** Bessere Lesbarkeit ohne Zoom.

**Abhängigkeiten:** Synergie: UX-009, UX-055, UX-046

**Risiken:** Weniger Platz in 300-px-Spalte → zusammen mit UX-046 umsetzen.

**Evidenz:** Eigene Zählung walk.mjs („Schriftgrößen“), styles.css Zeile 13, Quelle Fluent 2 in 02-industry-research.md.

**Akzeptanzkriterien:**

- [ ] Keine Schrift unter 12 px; Fließtext 14 px.
- [ ] Screenshots bei 1426 × 780 zeigen keine neu abgeschnittenen Texte.

### UX-020 – Eigene Dateiendung, Dateizuordnung und Öffnen per Doppelklick

- **Empfehlungsklasse:** P2 – Empfohlen
- **Aufwand:** Medium
- **Maßnahmenart:** Hinzufügen
- **Betroffener Bereich:** Dateien (electron-builder, ipc.ts, main.ts)

**Aktueller Zustand:** Projekte sind `.json`. Keine Dateizuordnung, Doppelklick öffnet einen Texteditor. Ein zweiter Start wird nur in den Vordergrund geholt, ein übergebener Pfad ignoriert.

**Problem:** Projekte sind im Explorer nicht als MorphSmith-Dateien erkennbar; STL/3MF lassen sich nicht per „Öffnen mit“ in MorphSmith importieren.

**Empfohlene Lösung:** Endung `.morph` (Inhalt bleibt kompatibel; `.json` weiter lesbar), `fileAssociations` im Installer für `.morph`, optional „Öffnen mit“ für .stl/.3mf/.step. `second-instance` und `process.argv` werten Pfade aus.

**Begründung:** Windows-Konvention; Betriebssystemintegration.

**Erwarteter Nutzen:** Schneller Zugriff, Wiedererkennbarkeit.

**Abhängigkeiten:** Synergie: UX-011, UX-048, UX-033

**Risiken:** Zuordnung für .stl/.3mf nicht als Standard setzen (gehört dem Slicer).

**Evidenz:** package.json (keine fileAssociations), electron/main.ts `second-instance`.

**Akzeptanzkriterien:**

- [ ] Doppelklick auf eine .morph-Datei öffnet sie in MorphSmith, auch wenn die App schon läuft.

### UX-032 – Druckbarkeits-Plakette funktioniert auch ohne Bauteil-Spalte

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Trivial
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Modellansicht (Stage Readout)

**Aktueller Zustand:** Klick auf die Plakette scrollt zur Druckbarkeit in der Bauteil-Spalte.

**Problem:** Ist die Spalte ausgeblendet, passiert nichts (gemessen). Totes Bedienelement.

**Empfohlene Lösung:** Plakette öffnet ein Popover mit den Befunden (und, mit UX-015, Klick auf Befund zeigt die Stelle). Bei offener Spalte zusätzlich dorthin scrollen.

**Begründung:** Jedes Bedienelement muss eine sichtbare Wirkung haben (Nielsen H1).

**Erwarteter Nutzen:** Befunde ohne Spaltenwechsel.

**Abhängigkeiten:** Synergie: UX-015

**Risiken:** Keins.

**Evidenz:** walk.mjs („Plakette ohne Inspector bewirkt = false“).

**Akzeptanzkriterien:**

- [ ] Mit ausgeblendeter Bauteil-Spalte zeigt Klick auf die Plakette die Befunde.

### UX-034 – Verlauf bei Nicolais Fensterbreite standardmäßig zeigen

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Trivial
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Layout (store.ts historyOpen)

**Aktueller Zustand:** Der Verlauf ist erst ab 1440 px Fensterbreite standardmäßig offen. Nicolais Fenster hat etwa 1426 px.

**Problem:** Der Verlauf geht je nach Einstieg mal auf, mal nicht: Nach einer KI-Generierung öffnet `send()` ihn ab 1200 px automatisch (ohne das zu speichern), nach Vorlage, Öffnen und Import bleibt er bei 1426 px zu. Uneinheitliches Verhalten; „Zurück zu hier“ und Vergleich sind dann versteckt, obwohl genug Platz ist (Modell hätte 866 px).

**Empfohlene Lösung:** Eine Regel für alle Einstiege: ab 1360 px offen (Modell ≥ 800 px), darunter zu; jede manuelle Wahl wird gespeichert und hat Vorrang; kein stilles automatisches Öffnen.

**Begründung:** Konkreter Nutzungskontext; Sichtbarkeit zentraler Funktionen.

**Erwarteter Nutzen:** Verlauf ohne Suchen.

**Abhängigkeiten:** Synergie: UX-058

**Risiken:** Keins.

**Evidenz:** store.ts `window.innerWidth >= 1440`; walk.mjs („historyOpen default @1426 = false“).

**Akzeptanzkriterien:**

- [ ] Bei 1426 px Breite und leerem Speicher ist der Verlauf nach Vorlage, Import, Öffnen und Generierung gleichermaßen offen.

### UX-043 – Feste Primäraktion für den Export

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Trivial
- **Maßnahmenart:** Vereinfachen
- **Betroffener Bereich:** Kopfzeile (TopBar Export)

**Aktueller Zustand:** Die Primäraktion wechselt mit dem zuletzt genutzten Format: nach einem einzigen STL-Export heißt der Knopf „STL exportieren“ statt „An Bambu Studio“.

**Problem:** Der wichtigste Knopf ändert Beschriftung und Verhalten abhängig von einer früheren Nebenaktion (Erwartungskonformität, ISO 9241-110).

**Empfohlene Lösung:** Mit erkanntem Slicer ist die Primäraktion immer „An <Slicer>“; STL und 3MF speichern stehen im Menü. Ohne Slicer: „3MF speichern“ (Einheit enthalten) als Primäraktion.

**Begründung:** Vorhersehbarkeit; 3MF statt STL vermeidet Einheitenfehler (STL ist einheitenlos).

**Erwarteter Nutzen:** Ein Knopf, ein Verhalten.

**Abhängigkeiten:** –

**Risiken:** Wer oft STL braucht: Strg+E bleibt.

**Evidenz:** Code TopBar.tsx (`dk.lastExport`).

**Akzeptanzkriterien:**

- [ ] Nach einem STL-Export bleibt die Primäraktion „An Bambu Studio“.
- [ ] Das Tastenkürzel folgt der Primäraktion (Strg+E = Primäraktion, Strg+Umschalt+E = STL) und die Kürzelübersicht sagt das.

### UX-053 – „Ändern“ ohne verfügbare Claude-CLI deaktivieren

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Trivial
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Eingabezeile

**Aktueller Zustand:** Auf der Startansicht ist „Erstellen“ ohne CLI deaktiviert, in der Eingabezeile ist „Ändern“ aktiv und scheitert erst nach dem Senden.

**Problem:** Inkonsistent; Fehler erst nach dem Absenden.

**Empfohlene Lösung:** Gleiche Logik wie auf der Startansicht, Tooltip „Claude-CLI nicht gefunden – Einstellungen öffnen“.

**Begründung:** Konsistenz, Fehlervermeidung.

**Erwarteter Nutzen:** Keine aussichtslosen Sendungen.

**Abhängigkeiten:** Ersetzt durch: UX-036

**Risiken:** Keins.

**Evidenz:** PromptStrip.tsx (`cliReady` nur im StartScreen).

**Akzeptanzkriterien:**

- [ ] Ohne CLI ist „Ändern“ deaktiviert und erklärt warum.

### UX-054 – Rückgängig nennt den Schritt

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Trivial
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Kopfzeile (Rückgängig/Wiederholen)

**Aktueller Zustand:** Tooltip „Rückgängig Strg+Z“.

**Problem:** Man weiß nicht, was zurückgenommen wird – besonders, wenn Strg+Z ein ganzes Bauteil zurückholt.

**Empfohlene Lösung:** Tooltip „Rückgängig: Länge 90 mm“ / „Wiederholen: Langlöcher“ (Titel des Verlaufseintrags).

**Begründung:** Apple HIG Undo, Windows-Konvention in Office („Rückgängig: Eingabe“).

**Erwarteter Nutzen:** Sicherheit beim Zurücknehmen.

**Abhängigkeiten:** –

**Risiken:** Keins.

**Evidenz:** TopBar.tsx.

**Akzeptanzkriterien:**

- [ ] Tooltip nennt den Titel des betroffenen Verlaufseintrags.

### UX-042 – Stände im Verlauf nummerieren

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Trivial
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Verlauf

**Aktueller Zustand:** Exporteinträge nennen „Stand 4“, die Zustände selbst tragen keine Nummer. Kopfzeile „5 Stände“.

**Problem:** „Stand 4“ ist nicht auffindbar; Bezug Export ↔ Zustand geht verloren.

**Empfohlene Lösung:** Jeder Zustandseintrag zeigt seine Nummer („#4“) vor dem Titel.

**Begründung:** Konsistente Benennung; Nachvollziehbarkeit von Exporten (Onshape-Forum zu Exporten aus zurückgerollten Ständen).

**Erwarteter Nutzen:** Klarer Bezug, was exportiert wurde.

**Abhängigkeiten:** Synergie: UX-019

**Risiken:** Keins.

**Evidenz:** Code actions.ts `exportMark`, HistoryPanel Entry.

**Akzeptanzkriterien:**

- [ ] Jeder Zustand im Verlauf hat eine sichtbare Nummer, die zu „Stand N“ in Exporteinträgen passt.

### UX-044 – Speicherstand eindeutig formulieren

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Trivial
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Kopfzeile (savedLabel)

**Aktueller Zustand:** „nicht gespeichert, automatisch gesichert“ / „geändert“ / „gespeichert“.

**Problem:** Widersprüchlich: gespeichert oder nicht? Der Nutzer kann nicht einschätzen, ob er etwas tun muss.

**Empfohlene Lösung:** Bis UX-011: „Nur automatisch gesichert – Speichern“ (Klick = Speichern unter) bzw. „Gespeichert in U-Halter.json“ / „Änderungen seit dem Speichern“.

**Begründung:** Klare Statusangabe mit Handlungsoption.

**Erwarteter Nutzen:** Weniger Unsicherheit.

**Abhängigkeiten:** Ersetzt durch: UX-011

**Risiken:** Keins.

**Evidenz:** TopBar.tsx `savedLabel`; Screenshots.

**Akzeptanzkriterien:**

- [ ] Der Text sagt ohne Widerspruch, ob eine Datei existiert und ob sie aktuell ist.

### UX-033 – Fenstertitel nennt Bauteil und Änderungsstand

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Trivial
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Electron-Hülle, App.tsx

**Aktueller Zustand:** Fenster- und Taskleistentitel immer „MorphSmith“.

**Problem:** Windows-Konvention „Dokument – Programm“ fehlt; in der Taskleiste und beim Alt+Tab ist nicht erkennbar, welches Teil offen ist.

**Empfohlene Lösung:** `document.title = "U-Halter – MorphSmith"` (Electron übernimmt ihn), bei ungesicherten Änderungen (falls es die nach UX-011 noch gibt) mit „•“.

**Begründung:** Windows-Titelleistenkonvention.

**Erwarteter Nutzen:** Orientierung.

**Abhängigkeiten:** Synergie: UX-011

**Risiken:** Keins.

**Evidenz:** walk.mjs (`document.title` = „MorphSmith“).

**Akzeptanzkriterien:**

- [ ] Fenstertitel ändert sich mit dem Bauteilnamen.

### UX-045 – Zahlenfeld: Text überlappt Einheit nicht

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Trivial
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Maßfelder (styles.css .num)

**Aktueller Zustand:** Bei Fokus/Fehler überlappt der eingegebene Text die Einheit „mm“; der rote Rahmen ist rechts angeschnitten (img/03-ungueltige-eingabe.jpg).

**Problem:** Unsauberes Erscheinungsbild genau im Fehlerzustand.

**Empfohlene Lösung:** Einheit als eigenes Flex-Element mit festem Abstand, Eingabe mit `padding-right` und `text-overflow: ellipsis`; Fokusrahmen um die gesamte Gruppe.

**Begründung:** Visuelle Qualität in allen Zuständen.

**Erwarteter Nutzen:** Sauberer Fehlerzustand.

**Abhängigkeiten:** –

**Risiken:** Keins.

**Evidenz:** Screenshot img/03-ungueltige-eingabe.jpg.

**Akzeptanzkriterien:**

- [ ] Mit „abc“ und mit „1234,567“ überlappt kein Text die Einheit.

### UX-036 – Claude-Status wirklich live

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Eingabezeile (CliStatusButton, refreshCli)

**Aktueller Zustand:** Der Status wird beim Start und nach bestimmten Fehlern geprüft.

**Problem:** Gemessen: Backend gestoppt → Anzeige bleibt „Claude bereit“, erst das Senden scheitert („Fehler 502“).

**Empfohlene Lösung:** Erreichbarkeit des lokalen Dienstes billig prüfen (ohne CLI-Start) bei Fensterfokus und nach jedem Fehler; CLI-Zustand aus dem Ergebnis des letzten Aufrufs ableiten, `auth status` höchstens alle 10 min. „Ändern“ in der Eingabezeile wird wie „Erstellen“ deaktiviert, wenn Claude nicht bereit ist (übernimmt UX-053).

**Begründung:** Nielsen H1.

**Erwarteter Nutzen:** Probleme vor dem Senden sichtbar.

**Abhängigkeiten:** Synergie: UX-010; Ersetzt: UX-053

**Risiken:** `/api/status` startet heute zwei CLI-Prozesse (je bis 15 s) – deshalb nicht bei jedem Fokus die CLI befragen.

**Evidenz:** offline.mjs; server/app.ts `/api/status` (Gegenreview).

**Akzeptanzkriterien:**

- [ ] Nach einem fehlgeschlagenen Aufruf zeigt der Status innerhalb von 2 s den echten Zustand.

### UX-039 – Tippen in Maßfeldern nicht Zeichen für Zeichen rechnen

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Maßfelder (Inspector ParamRow, actions.editParam)

**Aktueller Zustand:** Jede Eingabe löst nach 40 ms Entprellung eine Berechnung und ggf. einen Verlaufseintrag aus (zusammengefasst über 1,5 s).

**Problem:** Beim Tippen von „0,5“ entsteht kurz „0“ → Grenzfehler „mindestens …“ blitzt auf; beim Tippen von „120“ springt das Modell über 1 und 12. Typischer Tastenabstand ist 150–250 ms, 40 ms entprellt nicht.

**Empfohlene Lösung:** Bei Texteingabe 300 ms Entprellung oder Übernahme bei Enter/Tab/Fokusverlust; Pfeiltasten und Regler bleiben sofort. Fehlermeldungen erst nach der Entprellung.

**Begründung:** Stabile Rückmeldung ohne Flackern; Fehler erst zeigen, wenn die Eingabe fertig ist (NN/g Inline-Validierung).

**Erwarteter Nutzen:** Ruhigere Vorschau, weniger falsche Fehlermeldungen.

**Abhängigkeiten:** –

**Risiken:** Gefühlte Verzögerung → 300 ms ist unter der 1-s-Grenze.

**Evidenz:** Code actions.ts `editParam` (40 ms), walk.mjs (Tippen mit 200 ms Abstand).

**Akzeptanzkriterien:**

- [ ] Tippen von „0,5“ mit 150 ms Tastenabstand zeigt keine Fehlermeldung.
- [ ] Pfeiltasten aktualisieren in < 100 ms.

### UX-038 – „Vorschläge übernehmen“ entfernen

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Minimal
- **Maßnahmenart:** Entfernen, Vereinfachen
- **Betroffener Bereich:** Bauteil-Spalte (Vorschlagsleiste)

**Aktueller Zustand:** Leiste „3 Werte haben Claude ergänzt so markiert“ mit Knopf „Vorschläge übernehmen“; der Knopf erzeugt einen Verlaufsstand, der nur die Markierung entfernt.

**Problem:** Unklar, was „übernehmen“ ändert (die Werte sind schon aktiv). Ein eigener Schritt ohne Wirkung auf die Geometrie. Die Leiste ist das auffälligste Element der Spalte.

**Empfohlene Lösung:** Knopf entfernen. Ein Vorschlag wird automatisch „angegeben“, sobald man das Feld ändert oder bestätigt (Enter). Die Markierung bleibt als gepunktete Unterstreichung; die Leiste wird eine Zeile Text ohne Hintergrundfarbe, die verschwindet, wenn es keine Vorschläge mehr gibt.

**Begründung:** Funktion ohne Wirkung entfernen (Masterprompt: keine unnötigen Elemente).

**Erwarteter Nutzen:** Ruhigere Spalte, ein Begriff weniger.

**Abhängigkeiten:** Synergie: UX-023

**Risiken:** Wer Vorschläge pauschal bestätigen will, verliert einen Klick → selten.

**Evidenz:** Code `acceptSuggestions()`, Inspector.tsx sugg-bar; img/02-modell-1426.jpg.

**Akzeptanzkriterien:**

- [ ] Kein Knopf „Vorschläge übernehmen“ mehr; Ändern eines Vorschlagswertes entfernt dessen Markierung.

### UX-035 – Verlauf als Überlagerung bei kleinen Fenstern sauber schließen

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Layout < 1200 px

**Aktueller Zustand:** Unter 1200 px legt sich der Verlauf über das Modell. Er verdeckt Maßanzeige, Werkzeugleiste und die Hälfte der Eingabezeile (img/07-verlauf-ueberdeckt-1000x640.jpg) und bleibt offen.

**Problem:** Bei 1000 × 640 ist die Eingabe abgeschnitten („…hrungen durch“), die Werkzeuge sind verdeckt.

**Empfohlene Lösung:** Überlagerung schließt bei Klick ins Modell, bei Esc und beim Fokus in der Eingabezeile; die Eingabezeile wird nie überdeckt (Überlagerung endet über ihr). Schatten/Abdunklung zeigt, dass es eine Überlagerung ist.

**Begründung:** WCAG 2.4.11 Focus Not Obscured; Konvention für Seitenleisten-Overlays.

**Erwarteter Nutzen:** Kleine Fenster bleiben bedienbar.

**Abhängigkeiten:** Optional abhängig: UX-034

**Risiken:** Keins.

**Evidenz:** Screenshot img/07-verlauf-ueberdeckt-1000x640.jpg.

**Akzeptanzkriterien:**

- [ ] Bei 1000 × 640 ist die Eingabezeile bei offenem Verlauf vollständig sichtbar.
- [ ] Esc schließt die Überlagerung.

### UX-037 – Fertig-Signal, wenn MorphSmith im Hintergrund ist

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Minimal
- **Maßnahmenart:** Hinzufügen
- **Betroffener Bereich:** Generierung, Electron

**Aktueller Zustand:** Ist das Fenster nicht im Vordergrund, merkt man das Ende einer 60-s-Generierung nicht.

**Problem:** Bei 20–90 s Wartezeit wechselt man naheliegend in andere Programme (Bambu Studio, Browser).

**Empfohlene Lösung:** Bei Ende im Hintergrund: Taskleisten-Symbol blinkt (`flashFrame`) und Fortschritt in der Taskleiste (`setProgressBar`, unbestimmt während der Generierung); optional Windows-Benachrichtigung (Einstellung).

**Begründung:** NN/g zu langen Wartezeiten: auffällige Abschlussmeldung.

**Erwarteter Nutzen:** Kein Nachschauen.

**Abhängigkeiten:** Synergie: UX-022

**Risiken:** Benachrichtigungen nicht standardmäßig an.

**Evidenz:** Recherche 02 (NN/g Long Waits); Code ohne flashFrame/setProgressBar.

**Akzeptanzkriterien:**

- [ ] Ende einer Generierung bei unfokussiertem Fenster lässt das Taskleistensymbol blinken.

### UX-051 – Wiederherstellung beim Start mit sichtbarem Ladezustand

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Start (restoreAutosave)

**Aktueller Zustand:** Die Sicherung wird im Hintergrund geladen; bei Netzen dauert das Sekunden. Währenddessen ist die Startansicht bedienbar.

**Problem:** Beobachtet: Kopfzeile zeigt schon den Titel der Sicherung („mittel“, „nicht gespeichert“), Mitte zeigt die Startansicht. Wer jetzt importiert oder generiert, erzeugt einen Wettlauf.

**Empfohlene Lösung:** Bis UX-011: „Letzte Sitzung wird wiederhergestellt …“ als Ladezustand in der Mitte, Titel erst nach Erfolg setzen; Eingaben bis dahin gesperrt.

**Begründung:** Nielsen H1; keine widersprüchlichen Zustände.

**Erwarteter Nutzen:** Keine Mischzustände.

**Abhängigkeiten:** Ersetzt durch: UX-011

**Risiken:** Keins.

**Evidenz:** Screenshot img/09-import-abbruch-230k.jpg (Titel „mittel“ über Startansicht).

**Akzeptanzkriterien:**

- [ ] Während der Wiederherstellung ist ein Ladezustand sichtbar; Titel und Mitte widersprechen sich nie.

### UX-046 – Lange Maßnamen lesbar machen

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Bauteil-Spalte

**Aktueller Zustand:** Namen werden mit Auslassung gekürzt („Laschenbreite (entla…“), voller Name nur im Tooltip.

**Problem:** Bei Claude-generierten Namen ist der gekürzte Teil oft der unterscheidende („…entlang der Wand“ vs. „…quer“).

**Empfohlene Lösung:** Zweizeilige Namen zulassen (max. 2 Zeilen, dann Auslassung), Feld bleibt rechts. Der Prompt bittet Claude um Namen ≤ 24 Zeichen mit Details im `hint`.

**Begründung:** Erkennen statt Erinnern (Nielsen H6).

**Erwarteter Nutzen:** Eindeutige Zuordnung.

**Abhängigkeiten:** Synergie: UX-016, UX-058

**Risiken:** Spalte wird etwas länger.

**Evidenz:** img/02-modell-1426.jpg („Laschenbreite (entla…“).

**Akzeptanzkriterien:**

- [ ] Kein Maßname mit ≤ 40 Zeichen wird bei 300 px Spaltenbreite gekürzt.

### UX-064 – Maßfelder mit Spinbutton-Semantik

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Maßfelder (ParamRow)

**Aktueller Zustand:** Textfelder mit `inputMode=decimal`; ↑/↓ (Umschalt × 10) und Esc bei Fehler funktionieren; keine Rolle, keine Grenzen für Hilfstechnik, kein Bild-auf/ab, Pos1/Ende.

**Problem:** Screenreader kennen Einheit und Grenzen nicht; erfahrene Nutzer erwarten Bild auf/ab für große Schritte.

**Empfohlene Lösung:** `role=spinbutton` mit `aria-valuemin/max/now` und `aria-valuetext="70 Millimeter"`; Bild auf/ab = × 10, Pos1/Ende = Grenzen; Strg+↑ = × 0,1.

**Begründung:** WAI-ARIA APG Spinbutton.

**Erwarteter Nutzen:** Zugänglichkeit, schnellere Tastaturbedienung.

**Abhängigkeiten:** Synergie: UX-039

**Risiken:** Keins.

**Evidenz:** Inspector.tsx ParamRow.

**Akzeptanzkriterien:**

- [ ] Screenreader liest „Länge, 70 Millimeter, Minimum 30, Maximum 200“.
- [ ] Bild auf erhöht um 10 Schritte.

### UX-049 – Einstellungen: Modellauswahl und „Verbindung testen“

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Einstellungsdialog

**Aktueller Zustand:** Modell ist ein Freitextfeld („z. B. opus oder sonnet“); ein Tippfehler fällt erst bei der nächsten Generierung auf.

**Problem:** Fehleingaben führen zu einem Fehler nach dem Senden.

**Empfohlene Lösung:** Auswahl „Standard der CLI / Opus / Sonnet / Haiku / eigener Wert“. Knopf „Verbindung testen“ (kurzer Aufruf, zeigt Version, Anmeldung, Antwortzeit).

**Begründung:** Fehlervermeidung durch Auswahl statt Freitext (Nielsen H5).

**Erwarteter Nutzen:** Weniger Fehlkonfiguration.

**Abhängigkeiten:** –

**Risiken:** Aliase können sich ändern → „eigener Wert“ bleibt.

**Evidenz:** Dialogs.tsx SettingsDialog.

**Akzeptanzkriterien:**

- [ ] Ungültiger Modellname wird beim Testen gemeldet, nicht erst bei der Generierung.

### UX-050 – Generierungsprotokoll lokal einsehbar

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Minimal
- **Maßnahmenart:** Hinzufügen
- **Betroffener Bereich:** Server, Einstellungen

**Aktueller Zustand:** Phasen, Dauer, Versuche und Validierungsfehler stehen nur in der Konsole des Hauptprozesses (in der installierten App unsichtbar).

**Problem:** Bei Problemen mit der echten CLI gibt es keine Daten zur Fehlersuche.

**Empfohlene Lösung:** Pro Generierung eine Zeile in `generations.log` (Zeit, Dauer, Versuche, Status, Fehlerart, Promptlänge – ohne Prompttext, wenn nicht gewünscht). Einstellungen → „Protokoll öffnen“.

**Begründung:** Fehlersuche und Grundlage für UX-012 im Alltag.

**Erwarteter Nutzen:** Belastbare Daten aus echter Nutzung.

**Abhängigkeiten:** Synergie: UX-012, UX-010

**Risiken:** Datenschutz: nur lokal, Prompttext optional.

**Evidenz:** server/app.ts (console.log), be.log.

**Akzeptanzkriterien:**

- [ ] Nach drei Generierungen enthält das Protokoll drei Zeilen mit Dauer und Versuchen.

### UX-071 – „Vorher zeigen“ vergleicht genau diesen Schritt

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Minimal
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Verlauf, Vergleich (compareEntry, CompareBar)

**Aktueller Zustand:** `compareEntry` legt den Stand vor dem Eintrag über den aktuellen Stand, nicht über den Eintrag selbst. Der Vergleich bleibt nach weiteren Maßänderungen aktiv. Angeboten nur für KI-, Element- und Entfernen-Einträge.

**Problem:** Bei älteren Einträgen enthält „Jetzt“ alle späteren Änderungen; die Legende „Jetzt/Vorher“ behauptet einen Schritt-Vergleich, den sie nicht zeigt, und veraltet still.

**Empfohlene Lösung:** Vergleich als Paar „Stand n−1 ↔ Stand n“ (mit Nummern aus UX-042). Ist n nicht aktuell, wird n vorübergehend gezeigt mit „Ansicht von Stand n – Zurück zu aktuell“. Jede Änderung am Bauteil beendet den Vergleich.

**Begründung:** Korrekte Darstellung (Nielsen H1); der Vergleich ist eine Stärke der App und muss stimmen.

**Erwarteter Nutzen:** Verlässlicher Vorher-Nachher-Vergleich.

**Abhängigkeiten:** Synergie: UX-042, UX-019

**Risiken:** Keins.

**Evidenz:** Gegenreview: actions.ts `compareEntry`, `editParam` (setzt `compare` nicht zurück), HistoryPanel `comparable`; rev/walk1.json, rev/shots/07.

**Akzeptanzkriterien:**

- [ ] „Vorher zeigen“ an einem älteren KI-Eintrag zeigt genau die Stände vor und nach diesem Eintrag, mit Nummern.
- [ ] Eine Maßänderung während des Vergleichs beendet ihn.

### UX-041 – 3D-Ansicht per Tastatur steuern

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Minimal
- **Maßnahmenart:** Hinzufügen
- **Betroffener Bereich:** Viewer

**Aktueller Zustand:** Drehen, Verschieben und Zoomen nur mit Maus; Tastatur nur für Ansichten 1–4 und F.

**Problem:** WCAG 2.1.1; außerdem fehlt feines Drehen in Schritten.

**Empfohlene Lösung:** Bei Fokus auf der Ansicht (fokussierbar, `aria-label`): Pfeiltasten drehen in 15°-Schritten, Umschalt+Pfeile verschieben, +/− zoomen. Kurze Hilfe im Kürzel-Dialog.

**Begründung:** WCAG 2.1.1; APG Keyboard Interface.

**Erwarteter Nutzen:** Barrierefreiheit, präzise Ansichten.

**Abhängigkeiten:** –

**Risiken:** Konflikte mit globalen Kürzeln → nur bei Fokus auf der Ansicht.

**Evidenz:** Code Viewer.tsx (keine Tastaturereignisse).

**Akzeptanzkriterien:**

- [ ] Mit fokussierter Ansicht dreht Pfeil links das Modell um 15°.

### UX-052 – Begriffe vereinheitlichen

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Minimal
- **Maßnahmenart:** Vereinfachen
- **Betroffener Bereich:** UX Writing (gesamte Oberfläche)

**Aktueller Zustand:** Gleiches Ding, mehrere Namen: „Projekt“ (Menü, Datei), „Bauteil“ (Spalte, Neues Bauteil), „Modell“ (Mitte, „Claude ändert das Modell“), „Teil“ (Hinweise). Werkzeug „Drehen und Verschieben“, Kürzelliste „Drehen“.

**Problem:** Unklar, ob „Projekt“ mehr als ein Bauteil enthalten kann; „Modell“ wird auch für das Claude-Modell (Einstellungen) benutzt.

**Empfohlene Lösung:** Glossar: Bauteil = das Dokument; Ansicht = die 3D-Mitte; Maße; Verlauf; Projektmenü heißt „Datei“ (Windows-Konvention) oder „Bauteil“. „KI-Modell“ in den Einstellungen. Glossar in docs/ und als Lint-Liste für Texte.

**Begründung:** Konsistenz und Standards (Nielsen H4).

**Erwarteter Nutzen:** Weniger Interpretationsaufwand.

**Abhängigkeiten:** –

**Risiken:** Keins.

**Evidenz:** TopBar.tsx, Stage.tsx, HistoryPanel.tsx, Dialogs.tsx (Texte).

**Akzeptanzkriterien:**

- [ ] Ein Glossar existiert; die Oberfläche benutzt für das Dokument nur noch ein Wort.

### UX-025 – Bohrungsmuster und Spiegeln

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Medium
- **Maßnahmenart:** Hinzufügen
- **Betroffener Bereich:** Einfügen, Elemente (place.ts)

**Aktueller Zustand:** Jedes Element wird einzeln platziert. Symmetrische Paare (Laschenbohrungen, Montagelöcher) brauchen zwei Klicks und zwei unabhängige Positionsmaße.

**Problem:** Das Nachaudit nennt es selbst als Restproblem. Unabhängige Maße laufen bei Größenänderungen auseinander; Symmetrie geht verloren.

**Empfohlene Lösung:** Beim Einfügen Option „Anordnung“: Einzeln / Gespiegelt (an Flächenmitte X oder Y) / Reihe (Anzahl, Abstand) / Raster. Ergebnis ist ein Element mit gemeinsamen Maßen (Abstand, Anzahl), das in der Bauteil-Spalte als eine Gruppe erscheint.

**Begründung:** Muster und Spiegeln sind Grundfunktionen jedes CAD (Fusion, Onshape, Tinkercad). P3 statt P2: neue Funktion ohne Beobachtung echten Bedarfs; Claude erzeugt Muster heute schon per Prompt.

**Erwarteter Nutzen:** Halb so viele Schritte, Symmetrie bleibt erhalten.

**Abhängigkeiten:** Optional abhängig: UX-024

**Risiken:** Modellformat erweitern (Muster als Knoten oder als expandierte Kinder mit gemeinsamen Parametern).

**Evidenz:** docs/ux-nachaudit.md („symmetrische Bohrungspaare brauchen zwei Klicks“); Vorlagen Montageplatte/U-Halter.

**Akzeptanzkriterien:**

- [ ] Zwei gespiegelte Bohrungen entstehen mit einem Klick und haben einen gemeinsamen Abstandsparameter.
- [ ] Reihe mit 4 Bohrungen hat Parameter „Anzahl“ und „Abstand“.

### UX-048 – Kompaktes Projektformat

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Medium
- **Maßnahmenart:** Ersetzen
- **Betroffener Bereich:** Projektdatei (project.ts, importers.ts)

**Aktueller Zustand:** JSON mit vollständigem Verlauf; jeder Eintrag hält alle Werte; Netze als Float32-Base64 ohne Indizes.

**Problem:** Große Dateien (≈ 48 Byte pro Dreieck plus Verlauf), langsames Speichern/Laden, Grund für das Sicherungslimit (UX-002).

**Empfohlene Lösung:** ZIP-Container (wie 3MF): `model.json` (Verlauf mit nur geänderten Werten), Netze binär und indiziert (`.bin`, Vertex-Dedup), Vorschaubild für Bibliothek/Explorer. Altes JSON weiter lesbar.

**Begründung:** Technische Nachhaltigkeit; Voraussetzung für schnelle Bibliothek.

**Erwarteter Nutzen:** Etwa 3–5× kleinere Dateien, schnellere Sicherung.

**Abhängigkeiten:** Synergie: UX-002, UX-011, UX-020

**Risiken:** Migration/Kompatibilität testen.

**Evidenz:** Code encodeMesh, makeProject; Messung (1,37 MB bei 28 560 Dreiecken).

**Akzeptanzkriterien:**

- [ ] Projekt mit 200 000-Dreieck-Netz ist mindestens 3× kleiner als heute.
- [ ] Alte Dateien öffnen weiterhin.

### UX-055 – Styling auf rem-Tokens und Komponenten-Stile umstellen

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Medium
- **Maßnahmenart:** Umstrukturieren
- **Betroffener Bereich:** Technische Architektur (styles.css)

**Aktueller Zustand:** Eine globale CSS-Datei (29 KB) mit Klassen wie `.p`, `.e`, `.d`, Tokens in px.

**Problem:** Kurze globale Klassennamen kollidieren leicht; px-Tokens verhindern Skalierung über die Schriftgröße; Änderungen an einer Komponente haben schwer absehbare Folgen.

**Empfohlene Lösung:** Tokens in rem (Basis 16 px), Komponentenstile als CSS-Module pro Datei, Tokens bleiben global. Schrittweise, Komponente für Komponente, Screenshots als Vergleich.

**Begründung:** Wartbarkeit; Voraussetzung für saubere Skalierung.

**Erwarteter Nutzen:** Weniger Seiteneffekte bei UI-Änderungen.

**Abhängigkeiten:** Synergie: UX-009, UX-016

**Risiken:** Viel mechanische Arbeit → nur zusammen mit UX-016.

**Evidenz:** src/ui/styles.css.

**Akzeptanzkriterien:**

- [ ] Keine Schriftgröße mehr in px; jede Komponente hat ihr eigenes Stylesheet.

### UX-040 – Auswahl im Modell als Kontext für Folgeprompts

- **Empfehlungsklasse:** P3 – Sinnvoll
- **Aufwand:** Groß
- **Maßnahmenart:** Hinzufügen
- **Betroffener Bereich:** Eingabezeile, Viewer

**Aktueller Zustand:** Folgeprompts beziehen sich auf das ganze Bauteil; Ort wird nur in Worten beschrieben („die rechte Lasche“).

**Problem:** Ortsangaben in Worten sind fehleranfällig und kosten Korrekturrunden zu je 20–90 s.

**Empfohlene Lösung:** Im Werkzeug „Drehen“ wählt ein Klick eine Fläche (Hervorhebung); die Eingabezeile zeigt einen Chip „Fläche: Oberseite Lasche rechts, 16 × 12 mm, z = 3“. Der Prompt bekommt Position, Normale und Größe der Fläche mit. Chip entfernbar.

**Begründung:** Zoo Zookeeper nutzt Auswahl als Kontext; NN/g „Apple picking“ (gezielte Teiländerung).

**Erwarteter Nutzen:** Präzisere Änderungen beim ersten Versuch.

**Abhängigkeiten:** Voraussetzung: UX-030, UX-012; Synergie: UX-024

**Risiken:** Prompt-Format erweitern. Vorbedingung: erst umsetzen, wenn der Prüfsatz aus UX-012 zeigt, dass Prompts mit Ortsbezug messbar scheitern.

**Evidenz:** Recherche 02 (Zoo Text-to-CAD Doku, NN/g Accordion Editing).

**Akzeptanzkriterien:**

- [ ] Mit gewählter Fläche und Prompt „hier eine M4-Senkbohrung“ entsteht die Bohrung auf der gewählten Fläche (Prüfsatz UX-012).

### UX-056 – Kopfzeile der Startansicht entschlacken

- **Empfehlungsklasse:** P4 – Optional
- **Aufwand:** Trivial
- **Maßnahmenart:** Entfernen
- **Betroffener Bereich:** Kopfzeile

**Aktueller Zustand:** Auf der Startansicht zeigt die Kopfzeile deaktiviertes Rückgängig/Wiederholen und einen deaktivierten Export-Knopf.

**Problem:** Drei Bedienelemente ohne Funktion; der graue Export-Knopf zieht Aufmerksamkeit.

**Empfohlene Lösung:** Auf der Startansicht nur Projektmenü (bzw. Bibliothek) und Einstellungen; Export und Rückgängig erscheinen mit dem ersten Bauteil.

**Begründung:** Minimalismus (Nielsen H8).

**Erwarteter Nutzen:** Ruhigerer Einstieg.

**Abhängigkeiten:** Optional abhängig: UX-011

**Risiken:** Layoutsprung beim Wechsel → feste Höhe, nur Inhalt wechselt.

**Evidenz:** Screenshot img/01-start-1426.jpg.

**Akzeptanzkriterien:**

- [ ] Startansicht zeigt keinen deaktivierten Knopf in der Kopfzeile.

### UX-057 – Tastenkürzel-Übersicht gruppiert und lesbar

- **Empfehlungsklasse:** P4 – Optional
- **Aufwand:** Trivial
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Kürzel-Dialog

**Aktueller Zustand:** Zwei Spalten, Tasten links, Beschreibung rechtsbündig mit Umbrüchen (img/08-kuerzel-dialog.jpg).

**Problem:** Schwer zu überfliegen.

**Empfohlene Lösung:** Gruppen „Datei“, „Bearbeiten“, „Werkzeuge“, „Ansicht“, „Eingabe“; Beschreibung linksbündig, Taste rechts.

**Begründung:** Scanbarkeit.

**Erwarteter Nutzen:** Schnelleres Nachschlagen.

**Abhängigkeiten:** –

**Risiken:** Keins.

**Evidenz:** Screenshot img/08-kuerzel-dialog.jpg.

**Akzeptanzkriterien:**

- [ ] Kürzel sind in Gruppen sortiert und linksbündig beschriftet.

### UX-059 – axe-Befund im Einstellungsdialog beheben

- **Empfehlungsklasse:** P4 – Optional
- **Aufwand:** Trivial
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Einstellungsdialog

**Aktueller Zustand:** axe-core meldet `region` (moderat, 1 Knoten) im Einstellungsdialog, hell und dunkel.

**Problem:** Inhalt außerhalb einer Landmark; geringe Auswirkung.

**Empfohlene Lösung:** Dialoginhalt korrekt als `role=dialog` mit Inhalt innerhalb; betroffenes Element (Portal) in den Dialog verschieben.

**Begründung:** Saubere Semantik.

**Erwarteter Nutzen:** axe ohne Befund.

**Abhängigkeiten:** –

**Risiken:** Keins.

**Evidenz:** scripts/ui-check.mjs Ausgabe („light Einstellungen: region(moderate,1)“).

**Akzeptanzkriterien:**

- [ ] ui-check meldet für alle geprüften Ansichten keine Verstöße.

### UX-065 – Werkzeugleiste als Toolbar mit einem Tab-Stopp

- **Empfehlungsklasse:** P4 – Optional
- **Aufwand:** Trivial
- **Maßnahmenart:** Verbessern
- **Betroffener Bereich:** Modellansicht (ToolRail, Ansichtsgruppe)

**Aktueller Zustand:** Werkzeugleiste und Ansichtsgruppe haben `role=toolbar`/`group`, aber jeder Knopf ist ein eigener Tab-Stopp (4 + 6 Stopps bis zur Eingabezeile, gemessen 14 insgesamt).

**Problem:** Lange Tab-Wege; `role=toolbar` verspricht Pfeiltastennavigation, die es nicht gibt.

**Empfohlene Lösung:** Roving tabindex: ein Tab-Stopp pro Leiste, Pfeiltasten wechseln innerhalb.

**Begründung:** WAI-ARIA APG Toolbar.

**Erwarteter Nutzen:** Kürzere Tastaturwege, korrekte Semantik.

**Abhängigkeiten:** –

**Risiken:** Keins.

**Evidenz:** walk.mjs Tab-Liste (14 Stopps bis Eingabezeile).

**Akzeptanzkriterien:**

- [ ] Tab springt in eine Leiste und mit dem nächsten Tab heraus; Pfeiltasten wählen innerhalb.

### UX-062 – Auf Herkunftsdialog von Bambu Studio vorbereiten

- **Empfehlungsklasse:** P4 – Optional
- **Aufwand:** Trivial
- **Maßnahmenart:** Hinzufügen
- **Betroffener Bereich:** Slicer-Übergabe

**Aktueller Zustand:** Bambu Studio zeigt bei 3MF aus Dritt-Apps Hinweise („nicht von Bambu Lab“ / nicht vertrauenswürdig); MorphSmith sagt dazu nichts.

**Problem:** Erstnutzer halten den Dialog für einen Fehler von MorphSmith (auf dem PC zu bestätigen).

**Empfohlene Lösung:** Bei der ersten Übergabe einmaliger Hinweis: „Bambu Studio fragt eventuell, ob es die Datei laden soll – das ist normal.“

**Begründung:** Erwartungen steuern.

**Erwarteter Nutzen:** Weniger Verunsicherung.

**Abhängigkeiten:** Synergie: UX-031

**Risiken:** Keins.

**Evidenz:** Recherche 02 (Meshy-Doku zu Bambu Studio).

**Akzeptanzkriterien:**

- [ ] Erste Übergabe zeigt den Hinweis genau einmal.

### UX-058 – Spaltenbreiten verstellbar

- **Empfehlungsklasse:** P4 – Optional
- **Aufwand:** Minimal
- **Maßnahmenart:** Hinzufügen
- **Betroffener Bereich:** Layout

**Aktueller Zustand:** Verlauf 260 px, Bauteil 300 px fest.

**Problem:** Bei langen Maßnamen oder vielen Verlaufseinträgen fehlt Platz, bei großen Monitoren bleibt er ungenutzt.

**Empfohlene Lösung:** Ziehbare Trennlinien (mit Tastaturalternative: Fokus + Pfeiltasten), Breite gespeichert, Grenzen 220–420 px.

**Begründung:** Konvention in Desktop-Werkzeugen (Fusion, Bambu Studio).

**Erwarteter Nutzen:** Anpassung an Monitor und Teil.

**Abhängigkeiten:** Synergie: UX-046, UX-034

**Risiken:** WCAG 2.5.7 → Tastaturalternative nötig.

**Evidenz:** styles.css (`--hist-w`, `--insp-w`).

**Akzeptanzkriterien:**

- [ ] Breite der Bauteil-Spalte lässt sich per Maus und Tastatur ändern und bleibt nach Neustart.

### UX-060 – Rechenausdrücke in Maßfeldern

- **Empfehlungsklasse:** P4 – Optional
- **Aufwand:** Minimal
- **Maßnahmenart:** Hinzufügen
- **Betroffener Bereich:** Maßfelder

**Aktueller Zustand:** Maßfelder akzeptieren nur Zahlen (mit Komma).

**Problem:** Kleine Rechnungen („50+2*0,5“, „70/2“) muss man im Kopf machen. Onshape, Fusion und FreeCAD erlauben Ausdrücke.

**Empfohlene Lösung:** Eingaben mit + − * / und Klammern werden mit dem vorhandenen Parser (`expr.ts`) ausgerechnet und als Zahl übernommen (kein dauerhafter Ausdruck). Ungültig → normale Fehlermeldung.

**Begründung:** Branchenkonvention; Parser existiert bereits.

**Erwarteter Nutzen:** Weniger Kopfrechnen.

**Abhängigkeiten:** Optional abhängig: UX-039

**Risiken:** Keine Bindung an andere Maße (bewusst), sonst Komplexität.

**Evidenz:** Recherche 02 Abschnitt C.2; src/core/expr.ts.

**Akzeptanzkriterien:**

- [ ] Eingabe „50+2*0,5“ setzt 51 mm.

### UX-061 – Installer signieren

- **Empfehlungsklasse:** P4 – Optional
- **Aufwand:** Medium
- **Maßnahmenart:** Hinzufügen
- **Betroffener Bereich:** Verteilung

**Aktueller Zustand:** Unsignierter Installer; SmartScreen warnt bei jeder neuen Version.

**Problem:** Für den Alleinnutzer lästig, für Weitergabe ein Vertrauensproblem.

**Empfohlene Lösung:** Nur falls die App weitergegeben wird: Code-Signing-Zertifikat (z. B. Azure Trusted Signing) in electron-builder.

**Begründung:** Vertrauen bei Weitergabe; für Eigennutzung optional.

**Erwarteter Nutzen:** Keine Warnung.

**Abhängigkeiten:** –

**Risiken:** Laufende Kosten.

**Evidenz:** README („nicht signiert“).

**Akzeptanzkriterien:**

- [ ] Installer startet ohne SmartScreen-Warnung.
