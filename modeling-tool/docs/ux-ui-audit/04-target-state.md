# 04 – Empfohlener Zielzustand

## Drei Ansätze im Vergleich

| | 1 Gezielte Optimierung | 2 Struktureller Umbau (empfohlen) | 3 Vollständige Neugestaltung |
|---|---|---|---|
| Inhalt | Fehler beheben (Paket A), Feinschliff (H, G), Oberfläche und Dokumentmodell bleiben | Wie 1, dazu Bauteilbibliothek statt Einzelprojekt (UX-011), Generierung als Zustandsautomat mit Rückfrageformular und Phasen (UX-005, UX-022, UX-030), Druckerprofil (UX-008), Netz-Fast-Path (UX-006) | Neues Bedienkonzept, z. B. chatzentriert oder vollwertiges Feature-CAD mit eigener Historie und Skizzen |
| UX-Qualität | ~6,5 | ~8 | offen, Risiko für Rückschritte |
| Langfristiger Nutzen | gering: die strukturellen Ursachen (Einzelplatz, Modi, Monolith) bleiben | hoch: die Ursachen werden behoben | hoch nur bei anderem Produktziel |
| Bedienbarkeit | besser, Fallen bleiben teilweise (Speicher-Modell) | deutlich besser, weniger Begriffe und Entscheidungen | unklar |
| Technische Nachhaltigkeit | mittel, actions.ts wächst weiter | hoch, getestete Befehlsschicht | hoch, bei sehr hohen Kosten |
| Risiken | gering | mittel: Migration, Datenformat | hoch: Kern (Format, Parser, Validierung, Normbohrungen) ist gut und würde neu gebaut |
| Aufwand | Trivial bis Medium je Maßnahme | 3 große und 18 mittlere Maßnahmen | Extrem |

**Empfehlung: Ansatz 2.** Eine Neugestaltung wäre nur gerechtfertigt, wenn das bestehende Konzept falsch wäre, und das ist es nicht. Die Aufteilung, das Modellformat und der Kern tragen. Die schwersten Mängel liegen in zwei Strukturen: im Dokumentmodell („ein Projekt plus ein Rettungsplatz“) und im Generierungsablauf (implizite Modi, kein echter Abbruch). Beides ist mit Ansatz 1 nicht dauerhaft zu lösen. Ansatz 1 bliebe bei Pflastern wie UX-001 und UX-044.

## Wie die App nach der Umsetzung aussieht

### Produktkonzept und Funktionsumfang

MorphSmith ist eine **Werkbank für funktionale Druckteile**. Man beschreibt ein Teil, korrigiert es über Maße, setzt Normelemente präzise und schickt es an den eigenen Bambu-Drucker. Jedes Teil ist automatisch gesichert. Es gibt keine Funktion ohne sichtbare Wirkung. Neu hinzu kommen nur Dinge mit klarem Bezug zum Zweck: Druckerprofil, Muster und Spiegeln, Platzieren ohne Maus, Auswahl als Kontext für Prompts und Vereinfachen großer Netze.

Bewusst **nicht** empfohlen:
- Baugruppen bzw. mehrere Teile pro Dokument: anderes Produkt.
- Varianten-Generierung: doppelte Kosten und Wartezeit ohne belegten Nutzen.
- Automatische Ausrichtung auf der Platte: macht Bambu Studio besser.
- Touch- und Mobilversion: kein Nutzungskontext.
- Auto-Update: Einzelnutzer baut selbst.
- Perspektivische Kamera: Ortho mit Maßen passt zum Zweck.
- Die Neuteil-Heuristik bleibt erhalten, sie ist nach UX-011 harmlos.

### Navigation und Informationsarchitektur

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ [M] Datei ▾   U-Halter            Gespeichert · 20:45     ↶ ↷  [An Bambu Studio ▾] │
├────────────┬───────────────────────────────────────────────────┬─────────────┤
│ Verlauf    │ ┌─┐ 81 × 70 × 23 mm  ✓ Druckbar (P1S 256³)  [Iso Oben …] Anzeige ▾│ Bauteil     │
│ #5 aktuell │ │↻│                                                 │ Maße        │
│  Langlöcher│ │+│                [ 3D-Ansicht ]                   │  Länge  70 mm│
│  Zurück zu │ │⟷│      (Druckplatte in echter Größe, Befunde      │  …          │
│  hier ·    │ │✂│       als Marker, Auswahl-Hervorhebung)         │ Elemente    │
│  Vorher    │ └─┘                                                 │  2× M4 gespiegelt│
│ #4 Länge 90│                                                     │ Abgeleitet  │
│ #3 …       │  ┌ Claude fragt nach ───────────────────────────┐   │ Druckbarkeit│
│            │  │ Innenmaße? [60×40×20] [80×50×25] [____ mm]   │   │             │
│            │  │ [Mit Antworten erstellen] [Werte vorschlagen]│   │             │
│            │  └──────────────────────────────────────────────┘   │             │
│            │ [🖼] [Fläche: Lasche rechts ×] Änderung beschreiben… [Ändern] ● Claude bereit│
└────────────┴───────────────────────────────────────────────────┴─────────────┘
```

- **Kopfzeile:** „Datei“-Menü (Neu, Bibliothek, Importieren, Als Datei exportieren, Einstellungen, Tastenkürzel), Bauteilname, Speicherstand mit Uhrzeit, Rückgängig und Wiederholen mit Namen des Schritts, eine feste Primäraktion.
- **Startansicht = Bibliothek:**

```
┌──────────────────────────────────────────────────────────┐
│  Was soll gedruckt werden?                               │
│  [ Bauteil beschreiben …                    ] [Erstellen] │
│  Gut für Halter, Winkel, Gehäuse, Clips. Keine Gewinde. Mehr│
│                                                          │
│  Zuletzt bearbeitet                         [Suchen …]   │
│  [▣ U-Halter  heute] [▣ Winkel  gestern] [▣ Deckel 3.12.] │
│                                                          │
│  Vorlagen  [Winkel] [Abstandshalter] [U-Halter] …        │
│  Importieren: STL · 3MF · STEP · OBJ  (oder ins Fenster ziehen)│
└──────────────────────────────────────────────────────────┘
```

- **Begriffe** (UX-052): Bauteil, Ansicht, Maße, Elemente, Verlauf, Druckbarkeit, KI-Modell.

### Zentrale Arbeitsabläufe

1. **Neues Teil:** Text eingeben (oder Vorlage wählen) → Phasenfortschritt („Claude entwirft“ → „prüft“ → „Korrektur 2/2“ → „Geometrie“) → das Bauteil ist ein neues Dokument in der Bibliothek, das vorige bleibt unverändert. Bei einer Rückfrage erscheint ein Formular über der Eingabezeile, die Eingabezeile bleibt frei.
2. **Korrigieren:** Maße ändern (Enter/Tab übernimmt, Pfeiltasten wirken sofort). Für einen Prompt mit Ortsbezug zuerst eine Fläche anklicken. Von Hand geänderte Maße schützt die App automatisch. Ändert Claude sie trotzdem, steht im Verlaufseintrag „Meine Werte wiederherstellen“.
3. **Elemente setzen:** Einfügen → Element, Größe, Anordnung (einzeln, gespiegelt, Reihe) → Fläche anklicken oder aus der Liste wählen, Abstand eintippen → Enter.
4. **Import auf Maß:** Datei ziehen → bei sehr großen Netzen erst die Wahl „Vereinfachen“ → Maße in mm ändern ohne Wartezeit → Bohrungen setzen.
5. **Drucken:** Die Plakette zeigt „Druckbar (P1S)“ oder die Befunde. Ein Klick auf einen Befund zeigt die Stelle. Dann „An Bambu Studio“; läuft Bambu Studio schon, bietet die Meldung „Im Explorer zeigen“ an.
6. **Fehler:** Der Prompt bleibt stehen. Die Meldung nennt Ursache und Lösung, dazu „Erneut versuchen“. Abbrechen gibt sofort frei.

### Visuelle Gestaltung und Designsystem

- Farbregel und Ruhe bleiben wie in 0.6.0.
- Typografie nach Fluent 2: 12/14/16/20/28, in rem, App-Zoom 80–200 %.
- Klickziele mindestens 24 px, Chips 28 px.
- Fokus als Outline, Kontrastdesigns unterstützt.
- Keine reservierten Leerflächen für Hover-Aktionen.
- Meldungen unten links im Modellbereich. Meldungen mit Aktion bleiben stehen.

### Interaktionskonzept

- Keine versteckten Modi: Werkzeuge sind exklusiv und sichtbar, die Rückfrage ist ein eigenes Formular, und ein KI-Ergebnis ist an sein Bauteil und seinen Stand gebunden. Wer währenddessen wechselt oder weiterarbeitet, verliert nichts (UX-066).
- Tastatur: Toolbars mit Pfeiltasten, Spinbutton-Felder, 3D-Ansicht per Pfeiltasten, Platzieren per Tastatur.
- Lange Vorgänge: Phasen, Abbrechen, Blinken der Taskleiste beim Ende.

### Technische UI-Architektur

```
src/ui/state/
  document.ts     Bauteil, Verlauf, Werte, Speichern in die Bibliothek (reine Funktionen + Adapter)
  generation.ts   Zustandsautomat idle → laufend(phase) → rückfrage → fertig | fehler | abgebrochen
  import.ts       Import, Vereinfachen, Fast Path für Netztransformationen
  export.ts       STL/3MF/Slicer
  ui.ts           Werkzeuge, Anzeige, Spalten, Meldungen
electron/
  library.ts      Bibliothek (Ordner, Papierkorb, Migration), atomare Sicherung über IPC
server/
  generate.ts     Phasen-Streaming, Abbruch über req.close → child.kill
```

Tests: Unit-Tests für jede Datei in `state/`, E2E wie bisher und dazu ein Prüfsatz mit echter CLI (UX-012) auf dem PC.

## Was nach vollständiger Umsetzung offen bleibt

Ergebnis des Zielzustands-Reviews in Phase 8:

- **Generierungsqualität** bleibt vom KI-Modell abhängig. UX-012 macht sie messbar, aber nicht automatisch gut. Weitere Arbeit am Prompt folgt aus den Messwerten und lässt sich heute nicht seriös vorab planen.
- **Importierte Netze bleiben fest.** Wandstärke eines importierten Gehäuses lässt sich nicht ändern. Das ist eine bewusste Produktgrenze; Nicolai will es separat als Experiment besprechen.
- **Wartezeit von 20–90 s** bleibt. Sie wird ehrlicher und besser begleitet, aber nicht kürzer.
- **Neue Risiken durch die Maßnahmen** (Folgeprobleme aus dem Gegenreview sind bereits als Kriterien in UX-009, UX-011, UX-027, UX-028, UX-036 und UX-043 eingearbeitet): Die Bibliothek braucht Pflege (Papierkorb, Größe auf der Platte). Die automatische Sperre manueller Werte kann eine gewollte Änderung verhindern; dagegen hilft der Wiederherstellen-Knopf in beide Richtungen. Größere Schrift kostet Platz und wird über UX-046 und UX-058 aufgefangen.
- **Danach sinnvoll, aber heute nicht belastbar planbar:** Nutzertest mit einer zweiten Person, falls die App weitergegeben wird. Bis dahin bleibt die Bewertung eine Expertenbewertung mit einem einzigen Nutzer.
