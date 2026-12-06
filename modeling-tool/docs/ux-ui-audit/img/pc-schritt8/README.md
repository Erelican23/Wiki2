# PC-Prüfung Schritt 8 (release/win-unpacked/MorphSmith.exe, --user-data-dir=%TEMP%\ms-test)

Gesteuert über das DevTools-Protokoll (Tasten- und Mausereignisse an die Oberfläche, Fenster per WinAPI verschoben, Schließen per WM_CLOSE).

| Bild | Prüfung | Ergebnis |
|---|---|---|
| 01, 02 | Strg+Plus zweimal → ms.zoom 1.25, Electron-Zoomfaktor greift | ✓ |
| 03 | Neustart: Zoom 125 %, Ursprung http://127.0.0.1:47823 | ✓ |
| – | Fenster auf 200/120, 1200 × 760 gesetzt, window.json gespeichert; nach Neustart 200/56, 1200 × 760 (y in den Arbeitsbereich eingepasst, weil 120 + 760 über den Rand ragte, so gewollt) | ✓ |
| 04, 05 | Generierung „Winkel 40 x 40 mm, …, je zwei Bohrungen M4“ mit echter CLI, 29 s, druckbar | ✓ |
| 06 | Trennlinie Bauteil-Spalte per Pfeiltasten → 344 px | ✓ |
| 07 | Neustart: Spaltenbreite 344 px und Zoom erhalten | ✓ |
| 08, 09 | Datei → Bibliothek: Meldung „Gespeichert: … ist in der Bibliothek“, Bauteil steht tatsächlich unter „Zuletzt bearbeitet“ | ✓ (keine falsche Meldung) |
