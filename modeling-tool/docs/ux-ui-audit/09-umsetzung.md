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
