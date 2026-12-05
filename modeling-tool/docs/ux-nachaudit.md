# UX-Nachaudit nach Umsetzung von Phase 0 und Strategie B (Version 0.6.0)

Stand 5. Dezember 2026. Grundlage: Screenshots bei 1024, 1280, 1440 und 1920 px, hell und dunkel (`scripts/ui-check.mjs`),
67 automatisierte Browser-Prüfungen mit der CLI-Attrappe (`scripts/e2e.mjs`), axe-core (WCAG 2.1 AA) und Quellcode.
Wie das erste Audit: Experteneinschätzung, keine Messung mit echten Nutzern. **Die Bewertung stammt von derselben Instanz, die
umgesetzt hat.** Das ist ein Interessenkonflikt; die Zahlen sind deshalb eher als Obergrenze zu lesen.

## Ergebnis: 5,5 → 7,9 von 10

| Kategorie | Gewicht | vorher | jetzt | Begründung |
|---|---:|---:|---:|---|
| Intuitive Bedienbarkeit | 20 % | 6 | 8 | Modusfalle weg (Neuteil-Hinweis statt Schalter), Werkzeuge sichtbar, Schloss immer sichtbar, eine Startansicht. Rest: Werkzeugleiste nur mit Symbolen (Tooltips mit Kürzel), Heuristik kann danebenliegen. |
| Effizienz der Arbeitsabläufe | 15 % | 6 | 8 | Slicer als Primäraktion, Einfügen ohne Reiterwechsel und mit bleibendem Werkzeug, Maßzeilen 32 statt 62 px, Sprunglink: 2 Tastenschritte bis zum ersten Maß (vorher 33). Rest: symmetrische Bohrungspaare brauchen zwei Klicks. |
| Informationsarchitektur | 15 % | 5 | 8 | Projektmenü plus eine Primäraktion, ein Verlauf für alles (inkl. Exporte mit Stand), Druckbarkeit als Plakette im Modell. |
| Visuelle Gestaltung | 15 % | 6 | 7,5 | Mattes Grau, Petrol nur für Aktion, Orange nur für Maße; keine Kantenlinien mehr quer über ebene Flächen. Rest: Verlauf bei vielen KI-Schritten textlastig, Vergleichsüberlagerung in der Draufsicht flächig. |
| Konsistenz | 10 % | 6 | 8 | 5 Schriftgrößen, 2 Gewichte, ein Segment-Steuerelement, ein Knopfsystem, alle Menüs/Dialoge über Radix. |
| Funktionale Einfachheit | 10 % | 5 | 8 | Modusschalter, Legende, Statusleiste, Themaschalter und Chat-Rückgängig entfallen; Funktionen nicht verloren, nur umgezogen. |
| Barrierefreiheit | 5 % | 4 | 7,5 | axe-core ohne Verstöße (Start, Modell, Einfügen; hell und dunkel), alle Symbolknöpfe benannt, `aria-pressed`, Esc und Fokusfalle, Tertiärtext 5,6 : 1. Rest: 3D-Ansicht und Platzieren nur per Maus. |
| Fehlerbehandlung und Feedback | 5 % | 6 | 8 | Fehler in Nutzersprache mit aufklappbaren Details, Export-Hinweis bei ungültiger Eingabe, echte Laufzeit beim Warten, „Neu“ jederzeit zurückholbar. |
| Layout und Anpassungsfähigkeit | 5 % | 3 | 7,5 | Bei 1024 px nichts abgeschnitten, Modell bekommt dort 744 px (vorher 340), Verlauf einklappbar bzw. Überlagerung. Rest: lange Maßnamen werden im Bauteil-Panel gekürzt (voller Name im Tooltip). |
| **Gewichtet** | 100 % | **5,5** | **7,9** | |

## Befunde des ersten Audits

| ID | Prio | Stand |
|---|---|---|
| F01 Platzieren auf abgeleiteten Flächen | P0 | behoben (`inlineDerived`), Test vorhanden |
| F02 Modusfalle | P0 | behoben: kein Modus mehr, Neuteil-Hinweis; E2E-Prüfung |
| F03 Spaltenbreiten | P1 | behoben: 260/300 px, Verlauf einklappbar, Breakpoints |
| F04 Kopfzeile bei 1024 px | P1 | behoben |
| F05 Elemente-Raster läuft aus | P1 | behoben (Ausklapper im Modell) |
| F06 Elemente hinter Reiter | P1 | behoben (Werkzeug „Einfügen“) |
| F07 Zwei Verläufe | P1 | behoben (ein Verlauf, im Projekt gespeichert) |
| F08 Lose Werkzeugschalter | P1 | behoben (ein aktives Werkzeug, Esc) |
| F09 Dialoge ohne Esc/Fokus | P1 | behoben (Radix) |
| F10 Datenverlust bei Neu/Vorlage | P1 | behoben (Strg+Z holt zurück, auch nach „Neu, dann Vorlage“) |
| F11 Druckbarkeit unten versteckt | P1 | behoben (Plakette) |
| F12 Kontrast | P1 | behoben |
| F13 Export bei ungültiger Eingabe | P2 | behoben (Hinweis) |
| F14 Menüs bleiben offen | P2 | behoben (Radix) |
| F15 Hohe Maßzeilen | P2 | behoben |
| F16 Schloss/Vorschlag versteckt | P2 | behoben |
| F17 Drei Leerzustände | P2 | behoben (Startansicht) |
| F18 Kopfzeilen-Hierarchie | P2 | behoben |
| F19 Interna in Meldungen | P2 | weitgehend: Interna nur noch unter „Details“; Texte aus dem Kern (z. B. Validierungsmeldungen) sind teils technisch |
| F20 Tastatur | P2 | behoben (Sprunglink, Namen); natürliche Tab-Reihenfolge bleibt lang |
| F21 Fortschritt | P2 | behoben (Laufzeit, „meist 20 bis 90 s“) |
| F22 Statische Beispiele | P3 | entfernt (nur noch auf der Startansicht) |
| F23 Statusleiste | P3 | entfernt, CLI-Status in der Eingabezeile |
| F24 Modelldarstellung | P3 | behoben |
| F25 Typografie | P3 | behoben |

## Beim Nachaudit gefunden und behoben

- Rückgängig nach einer Maßänderung nahm zunächst nur den Entwurf zurück (ein Druck ohne Wirkung).
- Strg+Z im leeren Eingabefeld der Startansicht ging ins Leere statt das vorige Bauteil zurückzuholen.
- „Neu“ und danach eine Vorlage überschrieb das gesicherte vorige Bauteil (Datenverlust).
- Ungültige Zwischeneingabe und Rückkehr zum alten Wert erzeugte einen leeren Verlaufseintrag („4 → 4 mm“).
- Ø-Feld zeigte nach Wechsel der Schraubengröße kurz den alten Wert.
- Elemente-Raster und Maßanzeige überlappten im Einfügen-Modus; Meldungen verdeckten die Hinweisleiste.
- Gesperrte Großbuchstaben-Überschriften im Ausklapper widersprachen dem Designsystem.

## Bekannte Grenzen und offene Punkte

- **Mit der echten Claude-CLI ist die neue Oberfläche noch nicht getestet**, nur mit der Attrappe. Die Abläufe hängen nicht von der
  Oberfläche ab, der Test auf dem PC (Windows, Desktop-App, echte Generierung) steht aber aus.
- Elektron-Build kompiliert; Installer und Fensterverhalten unter Windows nicht geprüft.
- Platzieren nur per Maus; 3D-Ansicht für Screenreader nicht zugänglich.
- Neuteil-Erkennung ist eine Wortheuristik und fragt nur nach.
- Projektdateien mit langem Verlauf werden größer (Modelle werden dedupliziert, Werte nicht).
