# Umsetzung des Plans: Abweichungen und offene Prüfungen

Dieses Dokument hält fest, wo die Umsetzung vom Plan in `07-implementation-plan.md` abweicht und was nur auf dem PC
geprüft werden kann. Es wird je Schritt ergänzt.

## Schritt 5 (große Netze, Drucker, Befunde, Bohrungsprofil, Export)

| Maßnahme | Stand | Abweichung oder Einschränkung |
|---|---|---|
| UX-006 schneller Netzpfad | umgesetzt | Größe ändern an 800k Dreiecken: ca. 0,5 s bis zur neuen Anzeige im Container (Ziel war < 200 ms). Die Druckbarkeitsprüfung läuft danach noch ca. 0,5 s im Hauptthread. Kantenlinien entfallen über 200 000 Dreiecken. |
| UX-007 Vereinfachen großer Netze | umgesetzt | Vertex-Clustering statt Quadric-Decimation: schneller und ohne Abhängigkeit, aber gröber an scharfen Kanten. Die größte Abweichung wird angezeigt. Import von 800k Dreiecken dauert im Browser ca. 6 s. |
| UX-008 Druckerprofil, Druckraum | umgesetzt | Profile nur für Bambu-Drucker plus eigene Platte. |
| UX-015 Befunde im Modell | umgesetzt | Markierung im Modell; die Kamera fliegt nicht zur Stelle. |
| UX-068 Bohrungsprofil | umgesetzt | – |
| UX-047 Druckregeln (Überhang, Brücke, Wand) | umgesetzt | Hinweis „Passflächen ohne Fase“ nicht umgesetzt (keine verlässliche Erkennung von Passflächen). |
| UX-031 Übergabe an Bambu absichern | umgesetzt | ★ Erkennung der laufenden Instanz (tasklist) und Verhalten von Bambu Studio nur auf dem PC prüfbar. |
| UX-062 Hinweis auf Herkunftsdialog | umgesetzt | ★ Ob Bambu Studio 2.x den Dialog überhaupt zeigt, ist nur auf dem PC prüfbar. |
| UX-043 feste Primäraktion | umgesetzt | „Im Explorer zeigen“ nur auf dem PC prüfbar. |

Zusätzlich gefunden und behoben: Wuchs ein Teil durch eine Maßänderung stark (Länge 80 → 250 mm), stand die Kamera im
Teil und der Ausschnitt war eine graue Fläche. Jetzt wird ab 1,5-facher Größe neu eingepasst.

## Schritt 6 (Zugänglichkeit und Windows)

| Maßnahme | Stand | Abweichung oder Einschränkung |
|---|---|---|
| UX-009 App-Zoom | umgesetzt | Desktop über `webFrame.setZoomFactor`, Browser über CSS-Zoom. ★ Der Electron-Weg ist nur auf dem PC prüfbar; im Container mit 951 × 520 CSS-px (= 1426 × 780 bei 150 %) geprüft: nichts abgeschnitten. Die Spalten bleiben angedockt statt Überlagerung, weil bei 951 px noch 630 px für das Modell bleiben. |
| UX-055 rem-Tokens, Stylesheets je Komponente | umgesetzt mit Abweichung | Ein normales Stylesheet je Komponente unter `src/ui/styles/` statt CSS-Modulen: die Klassen bleiben global, dafür war keine Umbenennung in allen Komponenten nötig. Schriftgrößen nur noch über rem-Tokens; Abstände bleiben in px. |
| UX-016 Typografie 12/14/16/20/28 | umgesetzt | Fließtext 14 px, nichts unter 12 px. Bauteil-Spalte dafür 320 statt 300 px. |
| UX-017 Kontrastdesigns | umgesetzt | Geprüft mit Playwright-Emulation `forced-colors: active`; ★ echtes Windows-Kontrastdesign nur auf dem PC. |
| UX-018 Klickziele ≥ 24 px | umgesetzt | ui-check misst automatisch; Kontrollkästchen zählen mit ihrer Beschriftung. |
| UX-064 Spinbutton | umgesetzt | Pos1/Ende springen auf die Grenzen statt den Cursor zu bewegen (ARIA-Muster). |
| UX-065 Toolbar | umgesetzt | Eigener kleiner Hook statt Radix Toolbar (keine neue Abhängigkeit). |
| UX-059 axe | umgesetzt | ui-check meldet in allen Ansichten keine Verstöße. |
| UX-021 Fenstergröße | umgesetzt | ★ nur auf dem PC prüfbar; Rechnung als Unit-Test (1536 × 824 → 1382 × 742). |
| UX-034 Verlauf ab 1360 px | umgesetzt | Das automatische Öffnen beim Senden ist entfernt; dafür zeigt die Eingabezeile den Fortschritt, wenn der Verlauf zu ist. |
| UX-035 Überlagerung | umgesetzt | – |
| UX-041 Tastatur in der Ansicht | umgesetzt | – |

## Schritt 7 (Bearbeiten im Detail)

| Maßnahme | Stand | Abweichung oder Einschränkung |
|---|---|---|
| UX-019 Verlaufsaktionen sichtbar | umgesetzt | Aktionen stehen am ausgewählten Eintrag statt bei Hover; Pfeiltasten wechseln die Auswahl. |
| UX-042 Stände nummerieren | umgesetzt | – |
| UX-071 Vergleich dieses Schritts | umgesetzt | Vergleicht Stand n−1 mit Stand n, auch wenn n nicht der aktuelle Stand ist. |
| UX-054 Rückgängig nennt den Schritt | umgesetzt | – |
| UX-024 Platzieren ohne Maus | umgesetzt mit Abweichung | Flächenliste plus Abstände als Formular. Ein Mausklick fügt weiter direkt ein und füllt nicht nur das Formular vor (schneller, Rückgängig genügt). Die Liste lässt Flächen weg, deren Prüfpunkte verdeckt sind, z. B. die Oberkanten der U-Halter-Wände und den Innenboden. |
| UX-025 Muster und Spiegeln | umgesetzt mit Abweichung | Spiegeln als zweite Kopie mit gemeinsamem, negiertem Abstandsparameter. Reihe und Raster nutzen den neuen Modellknoten `pattern` (höchstens 400 Kopien). Da `pattern` im Systemprompt dokumentiert ist, muss der Prüfsatz UX-012 auf dem PC neu laufen. |
| UX-038 „Vorschläge übernehmen“ | umgesetzt | Kein Sammelknopf mehr; Ändern oder Enter im Feld bestätigt. |
| UX-039 Tipp-Entprellung | umgesetzt | 300 ms. Offene Eingaben werden beim Schließen des Fensters noch geschrieben (`flushEdits`). |
| UX-060 Ausdrücke in Feldern | umgesetzt | Mit Dezimalkomma; der Ausdruck wird beim Bestätigen durch die Zahl ersetzt. |
| UX-027 Meldungen | umgesetzt mit Abweichung | Stapel mit höchstens 3 Meldungen; Meldungen mit Aktion bleiben bis zum Schließen oder zum nächsten Schritt. Fehler ohne Aktion verschwinden nach 12 s (pausiert bei Hover und Fokus); der Plan ließ das offen. |
| UX-045 Zahlenfeld-Überlauf | umgesetzt | – |
| UX-046 lange Namen | umgesetzt | Zwei Zeilen, dann Auslassung; voller Name im Tooltip. |
| UX-058 verstellbare Spalten | umgesetzt | 220–420 px, per Maus und Pfeiltasten, gespeichert. |
| UX-052 Begriffe | umgesetzt | `docs/glossar.md`; ein Unit-Test verbietet „Projekt“ und „Dokument“ in UI-Texten. |
| UX-057 Kürzelübersicht | umgesetzt | – |
| UX-040 Auswahl als Kontext | teilweise | Fläche wird als Chip gezeigt und als Satz an Claude übergeben. ★ Ob die echte CLI „hier“ damit richtig auflöst, ist nur mit dem Prüfsatz auf dem PC belegbar; bis dahin ist das Akzeptanzkriterium offen. |

Zusätzlich behoben: Lange Titel im Verlauf brachen mitten im Wort („Durchgangsbohrun‑g“), jetzt Silbentrennung.
