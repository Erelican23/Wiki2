# MorphSmith 0.7.0 – Competitive Intelligence & Standards-Recherche

Rolle: Competitive Intelligence Analyst · Stand der Recherche: 05.12.2026 · Methode: ausschließlich WebSearch/WebFetch.

**Wichtige Hinweise zur Belastbarkeit**
- Seiten, die ich tatsächlich geöffnet habe, sind in der Quellentabelle mit „ja“ markiert. Bei „nein“ kenne ich nur Titel/URL aus der Suche. Inhalte daraus sind dann **nicht verifiziert** und als solche gekennzeichnet.
- WebFetch liefert eine KI-Zusammenfassung der Seite, keinen Rohtext. Zitate sind deshalb sinngemäß und nicht wortgetreu, außer sie stehen in Anführungszeichen und stammen aus der Zusammenfassung.
- Gegen Ende der Recherche war das gemeinsame WebFetch-Kontingent (100/h) aufgebraucht. Einige geplante Seiten (z. B. Adam-Produktseite, Tinkercad-Hilfe, SolidWorks-Hilfe, PrusaSlicer-CLI) konnte ich deshalb **nicht öffnen**. Sie stehen mit „nein“ in der Tabelle.
- Mit **[UNSICHER]** markiert sind Aussagen, deren Quellen sich widersprechen oder die nur aus Sekundärquellen stammen.

---

## A) Vergleichsprodukte

### A.1 Text/KI-zu-CAD

#### Zoo Design Studio + Text-to-CAD / „Zookeeper“ (Zoo, ehemals KittyCAD)
- **Was:** Ein CAD-Programm mit eigener Code-CAD-Sprache KCL. Zookeeper ist laut Zoo „the conversational CAD agent built into Zoo Design Studio“ und kam im Januar 2026 mit v1.1. Der Agent schreibt KCL, führt es aus und debuggt es. Er prüft das Modell über Snapshots aus mehreren Ansichten und rechnet Masse, Schwerpunkt, Fläche und Volumen. ([zoo.dev/research/zookeeper](https://zoo.dev/research/zookeeper), 05.02.2026)
- **Kernablauf:** Prompt → KCL-Code → echtes parametrisches B-Rep mit Feature-Baum. Ergebnisse „can be inspected and modified like hand-built models“. Man kann Fläche, Kante, Feature oder Teil auswählen, und der Agent nutzt die Auswahl als Kontext. Es gibt drei Agent-Modi (Auto/Standard/Thoughtful), wobei Thoughtful langsamer ist. ([zoo.dev/docs/.../text-to-cad](https://zoo.dev/docs/zoo-design-studio/text-to-cad))
- **Parameter:** Man kann zwischen Point-and-Click-Modellierung und Code-Bearbeitung wechseln. Wie Parameter in einem Inspector erscheinen, beschreibt die Doku nicht.
- **Verlauf/Undo, Fehlerbehandlung:** In der geöffneten Doku kaum beschrieben. Der Agent führt das Modell häufig aus, um Fehler zu finden. Entscheidungen und Aufgabenstand hält er in Markdown-Arbeitsdokumenten im Projekt fest. Projektkonventionen kommen über eine `AGENTS.md`.
- **Export/Slicer:** In den geöffneten Seiten nicht beschrieben.
- **Relevanz für MorphSmith:** **Hoch.** Zoo ist das nächste Analogon: LLM erzeugt Code-CAD, daraus entsteht ein parametrisches Modell, das man direkt editieren kann. Zwei Ideen sind übertragbar: (a) **Auswahl als Kontext für Folgeprompts** (Fläche anklicken, dann „hier 2 mm Fase“) und (b) eine **Selbstprüfung des Agenten durch Ausführen**, also Render- und Validitätscheck vor der Ausgabe. Weniger relevant: Zoo richtet sich an Ingenieure mit voller CAD-Oberfläche, MorphSmith dagegen an Maker mit wenigen Teiletypen.

#### Adam / CADAM (adamcad.com, YC W25)
- **Was:** Laut GitHub-README ist CADAM ein Open-Source-Text-zu-CAD-Werkzeug im Browser. Die KI erzeugt **OpenSCAD-Code**, der per OpenSCAD-WASM im Browser kompiliert wird (inkl. BOSL/BOSL2/MCAD). Die Vorschau läuft mit Three.js/React-Three-Fiber, das KI-Backend ist die Anthropic Claude API. ([github.com/Adam-CAD/CADAM](https://github.com/Adam-CAD/CADAM))
- **Parameter:** Die App „automatically identifies adjustable parameters“ und bietet „interactive sliders for instant dimension adjustments“, **ohne KI-Neugenerierung**.
- **Eingaben:** Text plus Bild-Upload. **Export:** STL, SCAD, DXF.
- **Verlauf:** Im README nicht erwähnt.
- Adam bietet außerdem einen CAD-Copilot für Onshape und Fusion an (Onshape-Blog, Autodesk Marketplace; **nicht geöffnet**).
- **Relevanz:** **Sehr hoch.** CADAM entspricht fast exakt dem MorphSmith-Kernablauf: LLM erzeugt Code, man editiert Parameter sofort ohne LLM, Bild ist optional, Claude als Modell. MorphSmith hebt sich ab durch Desktop-App, Normbohrungen per Klick, Druckbarkeits-Checks, Verlauf mit Vergleich und Bambu-Übergabe. **Wettbewerbsrisiko:** CADAM ist Open Source und läuft ohne Installation im Browser.

#### Backflip AI
- **Was:** Text-, Skizzen- und Scan-zu-3D. Im Test von Dez. 2024 lief es so: Prompt plus Stil-Modifikator ergeben **mehrere 2D-Bilder**, der Nutzer wählt eins, daraus wird 3D. Im integrierten Editor ließen sich Maße zwar teils sehen, aber **nicht ändern**. Gewinde waren fehlerhaft. Für mechanische Teile mit exakten Maßen war das Ergebnis laut Test ungeeignet. ([Fabbaloo Hands-on](https://www.fabbaloo.com/news/hands-on-with-backflip-ai), 30.12.2024)
- Später kamen Meldungen zu Scan-to-CAD und einem CAD-Foundation-Model (3DPI, Develop3D; **nicht geöffnet**).
- **Relevanz:** **Mittel.** Das Muster „mehrere Varianten zeigen, Nutzer wählt“ ist übertragbar, etwa als Varianten-Generierung bei Mehrdeutigkeit. Die Mesh-Ausgabe ohne editierbare Maße zeigt dagegen genau das Problem, gegen das sich MorphSmith positionieren sollte.

#### MakerWorld / MakerLab (Bambu Lab)
- **Parametric Model Maker:** Das ist im Kern ein OpenSCAD-Fenster in MakerWorld mit Echtzeit-Vorschau und Export als STL/3MF. ([All3DP](https://all3dp.com/4/bambu-labs-parametric-model-maker-brings-openscad-to-makerworld/), 13.05.2024)
- **MakerWorld „Customize“:** Funktioniert nur bei Modellen, deren Ersteller Parameter freigegeben hat. Quelle ist OpenSCAD oder **Fusion-F3D**. Bei Fusion-Modellen markiert der Ersteller Favoriten-Parameter und legt Beschreibung, Default, Min, Max und Schrittweite fest. Die UI besteht aus Zahlenfeldern, Slidern, Dropdowns, Farbwahl und Text. Ergebnis ist ein druckbares 3MF. Laut Artikel gibt es **keine direkte Übergabe** an Bambu Studio. Er warnt außerdem, dass ein generiertes 3MF nicht das richtige Druckerprofil garantiert. ([windowsforum.com](https://windowsforum.com/news/makerworld-customize-generates-parametric-print-files.444905/), 17.09.2026; Sekundärquelle)
- **Weitere MakerLab-Tools:** Make My Vase (Breite/Höhe/Wandstärke/Querschnitt, Export 3MF/STL), Make My Sign (Vorlagen, Text, SVG, Export 3MF/STL) und Pixel Puzzle Maker. ([SUNLU-Blog](https://www.sunlu.com/blogs/3d-printing-guide/what-is-makerlab), undatiert) Dazu kommen PrintMon Maker (KI, Text/Bild zu Figur) und ein KI-Scanner. **Bambu Studio 1.10.2 hat einen MakerLab-Tab auf der Startseite.** ([All3DP](https://all3dp.com/6/bambustudio-1-10-2-integrates-makerlab-tools/), 27.02.2025)
- **Relevanz:** **Hoch** als Ökosystem-Konkurrenz. Bambu setzt Parametrik direkt in sein eigenes Ökosystem, aber immer mit vom Ersteller vorbereiteten Parametern. MorphSmith liefert dagegen Parametrik für *neue* Teile per Sprache. Übertragbar sind **Min/Max/Schrittweite und Beschreibung pro Parameter**, wie bei Fusion-Favoriten in MakerWorld.

#### Printables / Thingiverse Customizer
- Thingiverse Customizer (OpenSCAD-basiert) existiert unter thingiverse.com/customizer. Ein Prusa-Forenthread erwähnt einen OpenSCAD-Customizer für Printables. Beides habe ich **nicht geöffnet**, Funktionsumfang und Status kann ich nicht bestätigen. Die Logik dürfte den OpenSCAD-Customizer-Kommentaren entsprechen (siehe A.2 OpenSCAD).
- **Relevanz:** Gering bis mittel. Interessant ist vor allem, dass Nutzer daran gewöhnt sind, Maße in Slider-Panels zu ändern.

#### Meshy / Tripo (nur zur Abgrenzung)
- **Meshy:** Bild/Text erzeugt ein **Mesh**. Es gibt einen Printability-Check (wasserdicht, Löcher, non-manifold) und „Make Printable“ als Reparatur, die auch dünne Wände verdickt (kostet Credits). Beim Download kann man die Größe ändern (Default cm, mm wählbar). Export STL/3MF. **Pro-Pläne senden direkt an Bambu Studio** über ein Browser-Protokoll: Der Browser fragt nach, und Bambu Studio zeigt eine Warnung zu einer nicht vertrauenswürdigen Datei sowie einen Dialog „3MF isn't from Bambu Lab“. ([Meshy 3D-Printing-Workflow](https://docs.meshy.ai/en/webapp/guides/use-cases/3d-printing), [Meshy → Bambu Studio](https://docs.meshy.ai/3d-printing/bambu-studio))
- Tripo habe ich nicht recherchiert.
- **Relevanz:** Für Abgrenzung und Übergabe-UX. Meshy-Netze haben keine benannten Maße und eignen sich nicht für Funktionsteile. Wichtig ist der Befund, dass die **Bambu-Übergabe von Dritt-Apps Sicherheits- und Herkunftsdialoge in Bambu Studio auslöst**. MorphSmith sollte darauf vorbereiten, z. B. mit einem Hinweis „Bambu Studio fragt gleich nach …“.

#### CadQuery/Build123d + LLM (Forschung)
- „Text-to-CadQuery“ (arXiv 2505.06507): Das Modell erzeugt direkt CadQuery-Python statt Kommandosequenzen. Mit Feinabstimmung (Qwen2.5 bis 7B) stieg die Quote der vom VLM als passend beurteilten Ausgaben von 28,0 % auf 65,4 %. Die Programme sind lesbar und editierbar, STEP-Export klappt direkt. ([arXiv](https://arxiv.org/abs/2505.06507))
- **Relevanz:** Mittel. Die Arbeit bestätigt, dass **ein Drittel bis die Hälfte der Generierungen danebenliegen kann**. MorphSmith braucht deshalb Korrektur-, Wiederholungs- und Variantenpfade als Normalfall, nicht als Ausnahme. [UNSICHER] Die Zahlen gelten für feinabgestimmte Kleinmodelle auf einem Benchmark, nicht für Claude.

### A.2 Parametrisch / einsteigerfreundlich

#### Tinkercad
- Offizielle Hilfe zu Ruler-Tool, Workplane und „Parameters on Basic Shapes“ existiert ([Ruler tool](https://www.tinkercad.com/help-center/ruler-tool), [Tinkertip: Parameters on Basic Shapes](https://www.tinkercad.com/blog/tinkertip-parameters-on-basic-shapes)), ist aber **nicht geöffnet**.
- Belegt durch die Fusion-Hilfe (geöffnet): Die Tinkercad-Mausbelegung ist **Rechtsklick = Orbit, Mitte = Pan, Rad = Zoom**.
- **Relevanz:** Tinkercad ist das mentale Modell vieler Maker (Formen + Löcher = CSG). MorphSmiths CSG-Baum mit Bohrung/Tasche per Klick passt dazu. Die Maßeingabe direkt im Viewport über das Lineal ist ein Muster, das MorphSmith ergänzend zum Inspector prüfen könnte. [UNSICHER, Detail nicht verifiziert]

#### Onshape
- **Feature-Liste:** Eine **Rollback-Bar** zeigt das Modell bis zu dieser Stelle. Man kann sie ziehen oder mit ↑/↓ schrittweise bewegen. Rechtsklick bietet „Roll to here“ bzw. „Roll to end“. Features lassen sich unterdrücken (Suppress) und per Drag umsortieren. Oben links gibt es ein Fehler-Icon mit Zähler und Filter. Ein gelbes Dreieck heißt fehlende Auswahl, Blau heißt unterbestimmt, durchgestrichen heißt dynamisch unterdrückt. Umbenennen geht inline, das Werkzeug-Icon bleibt. ([Onshape Feature list](https://cad.onshape.com/help/Content/feature_list.htm))
- **Bekannter Fallstrick:** Ein Export mit der Rollback-Bar in der Mitte lässt die letzten Features weg, und der Viewport wirkt dabei vollständig. Nutzer fordern eine Warnung. ([Onshape-Forum](https://forum.onshape.com/discussion/30828/export-warning-when-rollback-bar-isn-t-at-the-end), April 2026)
- **Numerische Felder:** Akzeptieren Ausdrücke, Brüche, Funktionen und pi. Komma oder Punkt sind als Dezimaltrenner erlaubt. Nach Bestätigen wird das Ergebnis angezeigt, bei erneutem Fokus wieder der **Ausdruck**. Einheiten lassen sich eintippen (mm, in, deg) und werden umgerechnet. Gleiche Dimensionen darf man mischen (3mm+2.5in), verschiedene nicht. Variablen referenziert man mit `#name`, Ternärausdrücke gehen auch. Das Scrollrad ändert um 0,1, mit Strg um 0,01, mit Umschalt um 1,0. ([Onshape Numeric fields](https://cad.onshape.com/help/Content/numeric-fields.htm))
- **Variable Studio:** Eine Tabelle mit Name, Typ (Default: Length), Wert und optionaler Beschreibung. Variablen dürfen auf weiter oben stehende Variablen verweisen. Zeilen lassen sich umsortieren, Tab springt zur nächsten Zeile. ([Variable Studios](https://cad.onshape.com/help/Content/VariableStudio/variable_studio.htm))
- **3D-Navigation:** Rechtsklick-Ziehen = Rotieren, Rad = Zoom, Mitte oder Strg+Rechts = Pan. Mit den Pfeiltasten rotiert man um 15° (Umschalt 90°, Strg 5°). Die View-Cube-Ecke gibt eine trimetrische Ansicht, eine Fläche die Normalansicht. Perspektive lässt sich umschalten, eine Schnittansicht ist im View-Cube-Menü. ([Onshape View navigation](https://cad.onshape.com/help/Content/View/view_navigation_and_the_view_cube.htm))
- **Relevanz:** **Sehr hoch** für Inspector und Verlauf. Konkret übertragbar sind: Ausdruck bleibt beim Fokus sichtbar, Einheit eintippen, Komma als Dezimaltrenner (wichtig im Deutschen), Scroll-Inkremente mit Modifikatoren, Fehlerzähler im Verlauf, Rollback ↔ Export-Warnung.

#### Fusion (Autodesk)
- **Parameter-Dialog** (Design > Modify > Change Parameters): **User-Parameter** und **Modell-Parameter**, letztere entstehen automatisch aus Features und Bemaßungen. **Favoriten** stehen oben, benannte Modellparameter werden automatisch Favoriten. Ausdrücke können andere Parameter, Konstanten, Operatoren, Mathe-Funktionen und `if()` enthalten. Jeder Parameter hat einen Einheitentyp, und das Ergebnis muss dazu passen. Kommentare pro Parameter sind möglich und sortierbar. Ändert man einen Namen, werden referenzierende Ausdrücke angepasst. ([Parameters in Fusion](https://help.autodesk.com/cloudhelp/ENU/Fusion-Model/files/SLD-MODIFY-PARAMETERS.htm))
- **Timeline:** Ein Marker zeigt die aktuelle Position, dazu Move to Beginning/End, Previous/Next Step und Play. Ein Feature bearbeitet man per Doppelklick. Unterdrücken wirkt auch auf abhängige Features, unterdrückte erscheinen gedimmt. Features lassen sich gruppieren, mit +/- auf- und zuklappen, umbenennen und umsortieren. Ein Shell-Fehler lässt sich z. B. beheben, indem man das Fillet nach vorne zieht. ([Use the Timeline](https://help.autodesk.com/cloudhelp/ENU/Fusion-Designs/files/ASM-USE-TIMELINE.htm))
- **3D-Druck-Übergabe:** Utilities > Make > 3D Print > „Print Utility“. Das Dropdown listet erkannte Apps, alternativ „Custom“ mit Pfad zur EXE. Formate sind 3MF, STL (binär/ASCII) und OBJ, mit Einheitentyp, Mesh-Vorschau und Feinheitseinstellungen. Danach „the file opens in the selected application“. ([3D print a design](https://help.autodesk.com/cloudhelp/ENU/Fusion-Model/files/SLD-3D-PRINT.htm))
- **Bekannte Probleme dieser Übergabe:** Nach einem Fusion-Update kam die Datei nur an, wenn Bambu Studio noch geschlossen war. Bei laufender Instanz „nothing happens“. ([Autodesk-Forum](https://forums.autodesk.com/t5/fusion-support/after-fusion-update-to-2-0-20256-opening-in-bambu-studio-no/m-p/13036533), undatiert) Exporte landen in `Temp\Neutron`, und ohne manuelles Speichern bleibt keine Datei übrig. ([Bambu-Forum](https://forum.bambulab.com/t/when-am-i-going-to-be-able-to-export-from-cad-directly-into-bambu-studio/253799), Mai 2026)
- **Mausbelegung (Default Fusion):** Rad = Zoom, Mitte = Pan, **Umschalt+Mitte = Orbit**. Voreinstellungen für Alias, Inventor, SolidWorks und Tinkercad sind wählbar. Modellier-Ausrichtung ist standardmäßig **Z oben**. ([Fusion-Voreinstellungen, DE](https://help.autodesk.com/cloudhelp/DEU/Fusion-GetStarted/files/GUID-878489CD-3A23-4303-8450-C2F4F8E410B1.htm))
- **ViewCube:** Fläche anklicken gibt die orthogonale Ansicht, Ecke die isometrische. Ziehen orbitet, Home führt zur Startansicht. Im Kontextmenü stehen Orthographic, Perspective und Perspective with Ortho Faces sowie Größe (Auto bis Tiny). ([ViewCube reference](https://help.autodesk.com/cloudhelp/ENU/Fusion-GetStarted/files/GS-VIEWCUBE.htm))
- **Relevanz:** **Sehr hoch.** Fusion ist der Maßstab für viele Maker. Übertragbar sind Favoriten bzw. „wichtige Maße zuerst“, Kommentar pro Parameter, ein Einheitentyp pro Parameter, Umbenennen mit Propagation und Gruppen im Verlauf. Die Fusion→Bambu-Übergabe zeigt typische Fehlerbilder bei laufender Instanz, Temp-Dateien und fehlender Rückmeldung.

#### FreeCAD
- Ein Ausdruck in einem Property-Feld beginnt mit **`=`** im Zahlenfeld oder über das blaue Ausdruck-Icon. Einheiten sind Pflicht, wenn die Property eine Einheit hat: `Pad.Length + 1` schlägt fehl, `+ 1mm` geht. Komma und Punkt sind als Dezimalzeichen erlaubt. Spreadsheet-Zellen kann man per Alias referenzieren. Zyklische Abhängigkeiten sind ein Fehlerfall. ([FreeCAD Expressions, Spiegel](https://reqrefusion.github.io/FreeCAD-Documentation-html/wiki/Expressions.html). Das Original-Wiki war durch Bot-Schutz gesperrt, daher habe ich einen inoffiziellen HTML-Spiegel genutzt, [UNSICHER] ob aktuell.)
- **Relevanz:** Mittel. Bestätigt die Konvention „`=` startet Ausdruck“ sowie Einheitenstrenge und Zyklus-Erkennung. Beides ist für abgeleitete Maße in MorphSmith relevant.

#### OpenSCAD Customizer
- Widgets entstehen aus Kommentaren: Dropdown `// [a, b]` oder `// [10:S, 20:M]`, Slider `// [min:step:max]`. Tabs per `/* [Tab] */`, außerdem gibt es die Tabs „Global“ und „Hidden“. Die Kommentarzeile über einer Variablen wird zur Beschreibung, wahlweise immer sichtbar, inline oder nur beim Hover. **Presets** (Parameter-Sets) speichert man als JSON mit +/–/Speichern. Ein Reset-Button stellt die Defaults wieder her. Mit **Auto-Preview** aktualisiert sich die Ansicht bei jeder Änderung, sonst per F5. ([OpenSCAD Customizer](https://app.openscad.org/documentation/manual/Customizer.html))
- **Relevanz:** **Hoch**, weil CADAM und MakerWorld darauf aufbauen. Übertragbar sind **Presets bzw. Varianten benennen und speichern**, Gruppierung in Tabs/Abschnitte, Reset auf Default und Beschreibung pro Parameter.

#### Shapr3D
- Historienbaum, Elemente lassen sich per Drag umsortieren (blaue Leiste). Das Tutorial warnt, dass kleine Features einen Shell fehlschlagen lassen können. Fehlermeldungen und Undo behandelt der geöffnete Artikel nicht. ([Shapr3D – Modify features with Design History](https://support.shapr3d.com/hc/en-us/articles/13079145254172))
- **Relevanz:** Gering bis mittel. Interessant ist die Touch- und Stift-Bedienung, für eine Windows-Maus-App aber nachrangig.

#### SolidWorks Equations / Design Tables
- Hilfe-Seiten zu Global Variables, Equations und Design Tables existieren ([Design Tables and Equations](https://help.solidworks.com/2021/english/SolidWorks/sldworks/c_equations_and_design_tables.htm?format=P&value=), [Global Variables 2026](https://help.solidworks.com/2026/English/SolidWorks/sldworks/c_global_variables.htm?id=3.13.3)), **nicht geöffnet**. Aus Fachwissen und unverifiziert: Design Tables (Excel) erzeugen Konfigurationen bzw. Varianten aus Parametertabellen.
- **Relevanz:** Gering. Allenfalls die Idee „Varianten als Tabelle“.

### A.3 Slicer als Ziel-Ökosystem

#### Bambu Studio
- **Import:** Über das Plus-Icon oder Drag-and-drop, Formate .3mf, .stl, .stp/.step, .amf, .obj. Rechts oben sitzen Slice bzw. „Slice All“ (Multi-Plate) und Print, dazu kommen Preview und Device. ([Studio Quick Start](https://wiki.bambulab.com/en/software/bambu-studio/studio-quick-start)) Die Wiki-Seite beschreibt das Layout der linken Spalte (Drucker/Filament/Prozess, Objektliste) **nicht**. Es gibt eigene Artikel zu Object List, Plates Management, Auto Arranging und Auto Orientation. ([Pages outline](https://wiki.bambulab.com/en/software/bambu-studio/studio-pages-outline))
- **Auto-Orientierung:** Erzeugt Kandidaten-Orientierungen und wählt die mit der niedrigsten Kostenfunktion. Überhangfläche ist ein Hauptfaktor, Brücken werden mitunter fälschlich als steile Überhänge gewertet. Gesperrte Platten werden übersprungen. ([Auto orientation](https://wiki.bambulab.com/en/software/bambu-studio/auto-orientation))
- **Maus:** **Links = Rotieren, Rechts = Pan, Rad = Zoom.** Strg+Klick wählt mehrere Objekte, Umschalt+Ziehen ist Rechteckauswahl, Alt+Klick wählt ein Teil. ([3D scene operations](https://wiki.bambulab.com/en/software/bambu-studio/3d-scene-operations))
- **Einheiten beim Import:** Nutzer berichten von einem Import-Dialog, der falsche Größe bzw. Einheit erkennt und anbietet, auf mm umzurechnen. Ein in Zoll exportiertes Modell erscheint etwa 25,4-mal zu klein. ([Bambu-Forum „Model Size“](https://forum.bambulab.com/t/model-size/251393), April 2026)
- **Maßtreue:** X-Y-Loch- und Konturkompensation. Löcher werden kleiner, weil die Düse „may drag some material toward the center“. Beispiel: Ein um 0,5 mm zu kleines Loch korrigiert man mit +0,25 mm Lochkompensation. ([XY hole/contour compensation](https://wiki.bambulab.com/en/software/bambu-studio/xy-hole-contour-compensation)) Elefantenfuß-Kompensation verkleinert die erste Schicht, empfohlen für passgenaue Teile. ([Elephant foot](https://wiki.bambulab.com/en/software/bambu-studio/parameter/elephant-foot))
- **3MF-Projektformat:** Ein Bambu/Orca-3MF ist ein ZIP mit `3D/3dmodel.model` (ggf. `3D/Objects/object_N.model` über `p:path` der Production Extension). Dazu kommen `Metadata/project_settings.config` (JSON: Drucker/Prozess/Filament), `Metadata/model_settings.config` (XML: Objekt-/Teil-Einstellungen, Platten), `slice_info.config` und `plate_N.png/.json/.gcode`. Dreiecke können `paint_color` tragen. ([dev.to – What's inside a Bambu/Orca 3MF](https://dev.to/joyfunc/whats-actually-inside-a-bambuorca-3mf-24p0), Sekundärquelle) Laut Bambu-Wiki sind Bambu-3MFs seit v1.8.3 mit dem Lese-Code des 3MF-Konsortiums kompatibel. ([3MF compatibility](https://wiki.bambulab.com/en/software/bambu-studio/3mf-compatibility))

**Konkret geprüft: Datei per Kommandozeile oder URL in Bambu Studio öffnen**
1. **Kommandozeile – offiziell dokumentiert, aber nur teilweise:** Das offizielle GitHub-Wiki nennt die Syntax `bambu-studio [ OPTIONS ] [ file.3mf/file.stl ... ]` mit Optionen wie `--slice`, `--export-3mf`, `--orient`, `--arrange`, `--load-settings`, `--load-filaments`, `--scale`, `--outputdir` und `--info`. Die Seite wurde zuletzt am 31.03.2026 bearbeitet. ([Command Line Usage](https://github.com/bambulab/BambuStudio/wiki/Command-Line-Usage)) **Nicht dokumentiert ist, ob ein bloßer Dateipfad ohne Slice-Optionen die GUI mit der Datei öffnet.** In der Praxis tun das Fusion („Print Utility“ mit EXE-Pfad, siehe oben) und die Windows-Dateizuordnung. Ein Forennutzer berichtet, dass auf dem Mac per Kommandozeile nur 3MF ladbar war. ([Bambu-Forum](https://forum.bambulab.com/t/does-the-command-line-work-for-bambustudio-app/95376)) **[UNSICHER]** STL und STEP per Argument unter Windows sind nicht verifiziert. Ebenso unklar ist das Verhalten bei laufender Instanz und der Einstellung „Keep only one Bambu Studio instance“. Es gibt dokumentierte Fehlerfälle, in denen die laufende Instanz die Datei nicht lädt. ([GitHub Issue #4223](https://github.com/bambulab/BambuStudio/issues/4223), [Autodesk-Forum](https://forums.autodesk.com/t5/fusion-support/after-fusion-update-to-2-0-20256-opening-in-bambu-studio-no/m-p/13036533))
2. **URL-Schema – existiert, aber nicht offiziell dokumentiert:** Bambu Studio registriert unter Windows das Protokoll `bambustudio` (Registry `HKEY_CLASSES_ROOT\bambustudio\shell\open\command`), unter macOS `bambustudioopen`. ([Bambu-Forum „MakerWorld opens Orca“](https://forum.bambulab.com/t/makerworld-opens-orca-slicer/125422), Dez. 2024–Apr. 2025) Das Format `bambustudio://open?file=<URL-kodiert>` ist in Drittprojekten belegt, z. B. im Userscript „Printables Bambu Studio Button“ ([greasyfork](https://greasyfork.org/scripts/551493-printables-bambu-studio-button/code)) und im Manyfold-FileHandler ([rubydoc](https://rubydoc.info/github/manyfold3d/manyfold/FileHandlers/BambuStudio)). **Eine offizielle Bambu-Dokumentation dafür habe ich nicht gefunden.** [UNSICHER] Der `file`-Parameter erwartet in allen gefundenen Beispielen eine **HTTP(S)-Download-URL** (MakerWorld, Printables), keinen lokalen Pfad. OrcaSlicer kann das Protokoll „kapern“. Seit Bambu Studio 2.5.0 gab es Hänger bei „Open in Bambu Studio“. ([Bambu-Forum](https://forum.bambulab.com/t/cant-open-models-from-maker-world-into-bambu-studio-since-upgrading-to-2-5-0/230572), Feb./Sep. 2026) Externe 3MFs lösen eine Warnung zu einer nicht vertrauenswürdigen Datei und den Hinweis „3MF isn't from Bambu Lab“ aus (Meshy-Doku, s. o.).
3. **Fazit für MorphSmith:** Für eine Desktop-App ist der robusteste Weg, die **EXE mit lokalem 3MF-Pfad zu starten**: Installationspfad ermitteln, „Custom“-Pfad wie bei Fusion erlauben, Fallback über die Shell-Dateizuordnung. Dazu gehören zwei Fallbacks: „Datei im Explorer zeigen“ und eine klare Meldung, falls Bambu Studio schon läuft und die Datei nicht annimmt. Das URL-Schema ist inoffiziell, für lokale Dateien nicht belegt und anfällig für Fehlzuordnung.

#### OrcaSlicer
- Die CLI-Doku beschreibt nur den **Headless-Modus** („load, transform, and slice models without opening the GUI“). Argumente ohne `-` gelten als Eingabedateien. Ob die GUI mit einer Datei startet, steht dort **nicht**. ([Orca CLI mode](https://www.orcaslicer.com/wiki/cli/cli_mode), [CLI misc](https://www.orcaslicer.com/wiki/cli/cli_misc)) Ein `orcaslicer://`-Protokoll ist durch einen KDE-Forentitel angedeutet (**nicht geöffnet**).
- **Relevanz:** Viele Bambu-Nutzer verwenden Orca. Eine Übergabe sollte deshalb **Ziel-Slicer wählbar** machen, wie Fusions Dropdown mit „Custom“.

#### PrusaSlicer
- Man-Pages und G-Code-Viewer-Artikel gefunden, **nicht geöffnet**. Ohne Verifikation kann ich zur GUI-Öffnung per Argument nichts belegen.
- **Relevanz:** Gering (Zielgruppe Bambu).

#### Druckraumgrößen aktueller Bambu-Drucker (B × T × H in mm)

| Drucker | Druckraum | Quelle (geöffnet) | Bemerkung |
|---|---|---|---|
| A1 mini | **180 × 180 × 180** | [Bambu Buying Guide](https://bambulab.com/cs/support/buying-guide) (offiziell) | [UNSICHER-Konflikt] Polymaker-Wiki nennt 160³, vermutlich falsch |
| A1 | **256 × 256 × 256** | [A1-Spec-PDF (Shopify-CDN)](https://cdn.shopify.com/s/files/1/0635/8247/0318/files/A1_Spec_EN_1.pdf) | Düse 0,4 mm Standard; 0,2/0,6/0,8 optional. Die Herkunft des CDN-PDFs vom Bambu-Store ist plausibel, aber nicht bestätigt |
| P1P / P1S | **256 × 256 × 256** | [Polymaker-Wiki](https://wiki.polymaker.com/the-basics/3d-printers/popular-printers/bambu-lab) (Sekundär, nur P1S) | Offizielle P1-Seite nicht abrufbar; [UNSICHER] für P1P |
| P2S | **256 × 256 × 256** | [Bambu-Wiki P2S FAQ](https://wiki.bambulab.com/en/p2s/manual/p2s-faq), [Bambu-Blog](https://blog.bambulab.com/the-icon-redefined-meet-the-p2s-a-completely-reengineered-version-of-the-ultra-productive-p1-series) (14.10.2025) | – |
| X1C | **256 × 256 × 256** | [CDW](https://www.cdw.com/product/bambu-lab-x1-carbon-3d-printer/8486919) (Händler), Polymaker | Offizielle Seite nicht geöffnet |
| X1E | [UNSICHER] | Polymaker nennt 350 × 320 × 325 | Wahrscheinlich ein Fehler im Polymaker-Wiki, nicht verifiziert |
| H2D | **350 × 320 × 325** (gesamt) · Einzeldüse **325 × 320 × 325** · beide Düsen **300 × 320 × 325** | [Bambu EU-Store](https://eu.store.bambulab.com/products/h2d) (Gesamt), [PolyU](https://www.polyu.edu.hk/u3dp/facilities/3d-printers/bambu-lab-h2d/) (Einzel/Doppel, Sekundär) | Nutzbarer Raum hängt von der Düse ab |
| H2S | **340 × 320 × 340** | [Bambu H2S (en-gb)](https://bambulab.com/en-gb/h2s) (offiziell) | [Konflikt] Polymaker nennt 350 × 320 × 325, offizielle Angabe bevorzugt |
| H2C | Einzeldüse **305 × 320 × 325**, beide **300 × 320 × 325** | [3D Printing Industry](https://3dprintingindustry.com/news/bambu-lab-launches-the-new-h2c-multi-material-3d-printer-technical-specifications-and-pricing-246509) (18.11.2025, Sekundär) | – |

**Relevanz:** MorphSmith sollte bei aktiver Druckerwahl warnen, wenn das Teil den Druckraum überschreitet, auch bei H2D/H2C abhängig von der Düsennutzung. Druckerprofile als Tabelle pflegen und mit Quelle versionieren, weil Sekundärquellen sich widersprechen.

---

## B) Standards und Richtlinien

Legende Einordnung: **V** = verbindlich (Norm oder Recht, sofern anwendbar) · **K** = etablierte Konvention (Plattform-/Branchenstandard) · **F** = forschungsgestützt · **P** = Präferenz/Herstellerempfehlung.

### B.1 Nielsen Norman Group (F, teils K)
| Thema | Kernaussage (geöffnet) | Relevanz für MorphSmith |
|---|---|---|
| [10 Usability Heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/) (1994, akt. 2020/2024) | Systemstatus, Real-World-Match, Kontrolle & Freiheit, Konsistenz, Fehlervermeidung, Wiedererkennen, Flexibilität, Minimalismus, Fehlerdiagnose, Hilfe | Raster für die gesamte Bewertung |
| [Response-Time-Limits](https://www.nngroup.com/articles/response-times-3-important-limits/) (1993/2014) | 0,1 s fühlt sich sofort an, 1 s erhält den Gedankenfluss, 10 s hält die Aufmerksamkeit. Über 10 s braucht es Prozent-Anzeige, Restzeit, gut erkennbares Abbrechen und bei unbekannter Dauer laufende Updates | LLM-Antworten mit 20–90 s liegen **weit über 10 s**. Nötig sind Abbrechen, Restzeit- bzw. Schrittanzeige und Weiterarbeiten. Die Inspector-Vorschau muss **unter 0,1 s** bleiben (Direktmanipulation) |
| [Progress Indicators](https://www.nngroup.com/articles/progress-indicators/) (2014) | Spinner nur bei 2–10 s, darüber Prozent oder Schritte. Grobe Zeitschätzung („ca. 1 Min.“), lieber langsam starten. Schritte statt Prozent, Abbrechen anbieten, Text am Spinner, kein statisches „Lädt…“ | Ein reiner Spinner bei 60 s verstößt dagegen. Besser sind Schritte wie „Verstehe Beschreibung → Erzeuge Modell → Prüfe Geometrie“ |
| [Designing for Long Waits](https://www.nngroup.com/articles/designing-for-waits-and-interruptions/) (2021) | Hintergrundverarbeitung, deutlich sichtbare Abschlussmeldung mit Kontext (Dauer, was passiert ist), Notizen und Historie für die Wiederaufnahme | Während der Generierung andere Teile ansehen oder messen lassen. Beim Abschluss eine sichtbare Meldung zeigen, ggf. Windows-Benachrichtigung bzw. Taskleisten-Blinken [eigene Ableitung] |
| [User Control & Freedom](https://www.nngroup.com/articles/user-control-and-freedom/) (2020) | Mehrstufiges Undo/Redo mit Tastenkürzeln, Undo sichtbar in Toolbar oder Menü, keine kurzlebigen Undo-Toasts, kein mit Undo verwechselbares „Reset“ | „Zurück zu hier“ darf nicht wie Reset wirken. Undo sichtbar platzieren |
| [Confirmation Dialogs](https://www.nngroup.com/articles/confirmation-dialog/) (2018, geprüft 08/2026) | Nur bei schwerwiegenden, nicht umkehrbaren Aktionen. Spezifische Buttons wie „Datei löschen“/„Behalten“ statt Ja/Nein. Undo ist die Alternative | Wenn „Zurück zu hier“ nicht destruktiv ist (wie bei Figma), braucht es keine Bestätigung |
| [Empty States](https://www.nngroup.com/articles/empty-state-interface-design/) (2021) | Status kommunizieren, Lernhinweise geben, direkten Pfad zur Hauptaufgabe anbieten | Leerer Viewport bzw. Verlauf beim Start: Beispiel-Prompts, „Skizze hinzufügen“, Import |
| [Tooltip Guidelines](https://www.nngroup.com/articles/tooltip-guidelines/) (2019) | Tooltip, wenn ein Icon kein Label hat. Kurz, nichts Essenzielles darin. **Hover und Tastaturfokus**, konsistent für alle vergleichbaren Elemente | Icon-Werkzeugleiste im Viewport |
| [Icon Usability](https://www.nngroup.com/articles/icon-usability/) (2014) | Kaum ein Icon ist universell, **Labels sollten immer sichtbar sein**. 5-Sekunden-Regel | Icons für Messen, Schnitt, Langloch, Tasche sind nicht universell, also Label oder mindestens Tooltip |
| [Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/) (2006) | Wichtigstes zuerst, Erweitertes auf Anfrage, **maximal 2 Ebenen**, klare Beschriftung | Abgeleitete Maße und CSG-Baum als „Erweitert“. Benannte Hauptmaße zuerst |
| [Error-Message Guidelines](https://www.nngroup.com/articles/error-message-guidelines/) (2023) | Fehler am Ort des Fehlers, nicht nur über Farbe. Schweregrad bestimmt die Form (Modal nur bei Schwerem). Klar formuliert, konstruktiv, **Eingabe erhalten**, Korrekturvorschläge | LLM-Fehler: Prompt nicht verlieren, „Erneut versuchen“ und „Beschreibung anpassen“ anbieten. Ungültige Maße inline am Feld melden |
| [Accordion Editing & Apple Picking](https://www.nngroup.com/articles/accordion-editing-apple-picking/) (2023) | Nutzer verfeinern iterativ und greifen auf frühere Antworten zurück. Teile einer Ausgabe sollen sich gezielt ändern lassen, frühere Versionen leicht auffindbar und vergleichbar sein | Folgeänderung per Text auf ein ausgewähltes Feature beschränken. Verlauf mit Vergleich passt genau |
| [Prompt Controls](https://www.nngroup.com/articles/prompt-controls-genai/) (2024) | Steuerelemente um das Eingabefeld: Fähigkeiten sichtbar machen, Inspiration, Einschränkungen, Follow-ups (Regenerieren, Bearbeiten). Icons mit Label, klare Namen, gruppieren, Konventionen folgen | Chips an der Eingabezeile wie „Wandstärke erhöhen“, „Befestigungslöcher“, „Skizze anhängen“ |
| [Articulation Barrier / Hybrid UI](https://www.nngroup.com/articles/ai-articulation-barrier/) (2023) | Prompt-only ist kognitiv teuer. Eine GUI neben dem Prompt reduziert die Gedächtnislast | Stützt den Hybrid-Ansatz Prompt plus Inspector plus Klick-Features |
| [Scope in GenAI Features](https://www.nngroup.com/articles/scope-ai-features/) (2025) | Eng geschnittene KI-Funktionen werden besser verstanden. Auswahl als Kontext macht Prompts optional (Beispiel Generative Fill) | Bohrung per Klick ist ein „Narrow Scope“-Feature. Die Teiletypen klar kommunizieren |
| [Generative UI](https://www.nngroup.com/articles/generative-ui/) (2024) | Leitplanken definieren, Halluzinationen einplanen, Konsistenz statt ständig wechselndem Layout | Die Inspector-Struktur sollte stabil bleiben, auch wenn das LLM Parameter neu benennt |

### B.2 WCAG 2.2 (W3C-Empfehlung seit 05.10.2023)
Für Desktop-Software ist WCAG nicht unmittelbar verbindlich. Die Übertragung auf Nicht-Web-Software beschreibt die informative Note [WCAG2ICT](https://www.w3.org/TR/wcag2ict-22/) (Group Note vom 11.12.2025, ausdrücklich **nicht normativ**). Ob MorphSmith in den Geltungsbereich gesetzlicher Vorgaben fällt (z. B. EAA/EN 301 549), habe ich **nicht geprüft**. Einordnung daher: **K** (de-facto-Maßstab), **V** nur bei öffentlicher Beschaffung oder gesetzlicher Pflicht.

| SC | Inhalt | Relevanz |
|---|---|---|
| 2.4.11 Focus Not Obscured (AA) | Fokussiertes Element darf nicht vollständig von eigenem Inhalt verdeckt sein ([New in 2.2](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/)) | Overlays (Toasts, Mess-Popups, Fortschrittsbanner) dürfen den Fokus im Inspector bzw. in der Eingabezeile nicht verdecken |
| 2.5.7 Dragging Movements (AA) | Ziehfunktionen brauchen eine Einzelzeiger-Alternative, außer Ziehen ist essenziell. **Slider fallen ausdrücklich darunter** ([Understanding](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)) | Scrub-Slider, Orbit per Ziehen, Rollback-Ziehen: Alternativen sind Zahlenfeld, ViewCube-Klicks/Pfeiltasten und Klick auf den Eintrag. [Interpretation] Ob 3D-Orbit „essenziell“ ist, ist nicht abschließend geklärt |
| 2.5.8 Target Size Minimum (AA) | Mindestens 24×24 CSS-px oder ausreichender Abstand (24-px-Kreise). Ausnahmen: Inline, Äquivalent, User-Agent, essenziell ([Understanding](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)) | Kleine Icon-Buttons in Toolbar, Verlauf („Zurück zu hier“) und Inspector-Steppern prüfen. Bei 125 % Windows-Skalierung werden CSS-px größer dargestellt, die Messung erfolgt aber in CSS-px |
| 3.3.7 Redundant Entry (A) | Bereits Eingegebenes nicht erneut abfragen | Bei Wiederholen oder Variante den Prompt vorbelegen. Druckerwahl merken |
| 1.4.3 / 1.4.11 Kontrast | Text 4,5:1 (groß 3:1); UI-Komponenten und Grafiken 3:1 ([1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html); Inhalte aus dem Standard bekannt, Seiten nicht im Detail geöffnet) | Dark-UI-Grautöne, Feldränder, Fokusring, Überhang-Einfärbung im Viewport |
| 1.4.4 / 1.4.10 Resize/Reflow | Text bis 200 % ohne Verlust; Reflow ohne 2D-Scrollen. WCAG2ICT: bei Skalierung bzw. Fenstergröße ohne Verlust an Information oder Funktion | Drei-Spalten-Layout bei kleinem Fenster bzw. 150–200 % Skalierung: Panels einklappbar machen |
| 2.1.1 Keyboard (A) | Alle Funktionen per Tastatur | Bohrung „per Klick auf Fläche“ braucht eine Tastatur- bzw. Dialog-Alternative (Fläche aus Liste wählen) [Ableitung] |

### B.3 WAI-ARIA Authoring Practices (K)
- [Toolbar](https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/): ein Tab-Stop, Pfeiltasten innerhalb, optional Home/End, `role="toolbar"` mit `aria-label`. → Gilt für die Viewport-Werkzeugleiste.
- [Radio Group](https://www.w3.org/WAI/ARIA/apg/patterns/radio/): für exklusive Modi wie Auswählen/Messen/Schnitt oder Normbohrung M2–M8 (Seite nur gelistet, nicht im Detail geöffnet).
- [Disclosure](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/) und [Accordion](https://www.w3.org/WAI/ARIA/apg/patterns/accordion/): Parametergruppen und „Erweitert“.
- [Dialog (Modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) und [Alert Dialog](https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/): Speichern-Dialog, Import-Skalierung.
- [Listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/) und [Tree View](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/): Der Verlauf ist linear, also passt eine **Listbox** (bzw. Liste mit Buttons). Der CSG-Baum ist ein **Tree**. [Eigene Einordnung]
- [Slider](https://www.w3.org/WAI/ARIA/apg/patterns/slider/) und [Spinbutton](https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/): numerische Maße. Spinbutton heißt ↑/↓ ändern, PageUp/PageDown in großen Schritten, Home/End für Min/Max, `aria-valuenow/min/max`, `aria-valuetext` (z. B. „12 Millimeter“), `aria-invalid` außerhalb des Bereichs. Texteditierung nicht abfangen.
- [Keyboard Interface](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/): Roving tabindex vs. `aria-activedescendant`, Fokus nie auf body (nach Dialog-Schließen), `aria-disabled` statt `disabled` für auffindbare Toolbar-Buttons, keine Shortcut-Konflikte mit OS oder Hilfstechnik.

### B.4 ISO 9241
- **ISO 9241-110:2020, 7 Interaktionsprinzipien** (Quelle: Normauszug-Vorschau von iTeh, **Sekundärquelle bzw. Leseprobe**, [PDF](https://cdn.standards.iteh.ai/samples/75258/83c8cf072187487686645aad04eff40e/ISO-9241-110-2020.pdf)): Aufgabenangemessenheit, Selbstbeschreibungsfähigkeit, Erwartungskonformität, Erlernbarkeit, Steuerbarkeit, Robustheit gegen Benutzungsfehler, Benutzerbindung. Einordnung: **V** als harmonisierte Norm z. B. im Arbeitsschutzkontext, sonst **K**. Relevanz: Steuerbarkeit (Abbrechen, Tempo bestimmen während der LLM-Wartezeit), Selbstbeschreibungsfähigkeit (Was kann die KI? Was bedeutet ein Maß?) und Fehlerrobustheit (Druckbarkeits-Checks als präventive Hilfe).
- **ISO 9241-210:2019, menschzentrierte Gestaltung** ([ANSI-Vorschau](https://webstore.ansi.org/preview-pages/ISO/preview_ISO%252B9241-210-2019.pdf), Sekundärquelle): 6 Prinzipien (explizites Verständnis von Nutzern/Aufgaben/Umgebung, Nutzerbeteiligung, Evaluation treibt Design, iterativ, gesamte UX, multidisziplinär) und 4 Aktivitäten (Nutzungskontext verstehen, Anforderungen spezifizieren, Lösungen gestalten, evaluieren). Einordnung **K**/Prozessnorm. Relevanz: Das Audit selbst sollte mit Maker-Tests (Bambu-Nutzer, reale Teile) validiert werden.

### B.5 Microsoft Windows / Fluent (K/P)
- **Typografie** ([Windows Typography](https://learn.microsoft.com/en-us/windows/apps/design/style/typography)): Segoe UI Variable. Caption 12/16, **Body 14/20**, Body Strong 14/20 Semibold, Subtitle 20/28, Title 28/36. Minimum 14 px Semibold bzw. 12 px Regular. Semibold statt Bold oder Kursiv.
- **Spacing** ([Spacing](https://learn.microsoft.com/en-us/windows/apps/design/style/spacing)): 8 epx zwischen Buttons und Control/Header, 12 epx zwischen Control und Label bzw. Inhaltsbereichen, 16 epx Rand. Ein 4-px-Raster und Kompakt-Höhen stehen auf der Seite **nicht** (laut Abruf).
- **Command Bar** ([Command bar](https://learn.microsoft.com/windows/apps/design/controls/command-bar)): kurze Labels, auf großen Fenstern **Labels rechts neben dem Icon**, Gruppen mit Separatoren, nach Wichtigkeit ordnen, Sekundäres im Overflow.
- **Title Bar** ([Title bar design](https://learn.microsoft.com/windows/apps/design/basics/titlebar-design)): 32 px (48 px mit Suche), Titel in Caption-Stil 16 px vom Icon, kürzbar mit Ellipse, Caption-Buttons immer sichtbar, inaktive Fenster halbtransparent. Reihenfolge Dokument/App laut aktueller Seite nicht geregelt. Die alte Win32-Textrichtlinie (2007, archiviert) sagt: Dokumentfenster zeigen den Dokumentnamen, bei Microsoft-Produkten folgt der Produktname nach Bindestrich. ([Title Bars: UI Text Guidelines](https://learn.microsoft.com/en-us/previous-versions/windows/desktop/bb246387(v=vs.85))) Ein Sternchen für ungespeichert ist dort **nicht** geregelt, verbreitet ist es aber als Konvention [unbelegt].
- **Tastenkürzel** ([Keyboard accelerators](https://learn.microsoft.com/et-ee/windows/apps/develop/input/keyboard-accelerators)): Rückgängig **Strg+Z**, Wiederholen **Strg+Y** (Windows-Konvention, Strg+Umschalt+Z ist macOS-Konvention bzw. zusätzlich verbreitet). Strg+S Speichern, F2 Umbenennen, Entf löschen mit Undo, F6 nächster Bereich, Strg+0/+/− Zoom. **Tooltips zeigen das Kürzel automatisch** an.
- **Dialoge** ([Dialogs](https://learn.microsoft.com/windows/apps/design/controls/dialogs-and-flyouts/dialogs)): Verben als Button-Labels, Primär links, Close (sicher) rechts, Esc entspricht Close. **Beispiel Speichern-Dialog:** Titel „Save changes to document?“, Buttons **Save / Don't save / Cancel**, Default ist Save. Kontextfehler inline statt im Dialog. Deutsch typischerweise „Speichern / Nicht speichern / Abbrechen“ [Übersetzung nicht verifiziert].
- **High-DPI:** 125 % ist die typische Zwischenstufe, z. B. bei 13,3"/1600×900. Per-Monitor-DPI wird unterstützt. ([High DPI and Windows](https://learn.microsoft.com/en-us/windows-hardware/manufacture/desktop/high-dpi-and-windows?view=windows-11), 2017/2021, veraltet). Electron rendert in CSS-px mal Skalierungsfaktor. Relevanz: Layout bei 125/150 % und 1366×768 bzw. 1920×1080 testen.
- **Dateizuordnung (.morphsmith o. ä.):** nicht recherchiert.

### B.6 Apple HIG / Material (nur Spezifisches, P/K)
- **HIG Undo/Redo** ([Undo and redo](https://developer.apple.com/design/human-interface-guidelines/undo-and-redo.md)): **Ergebnis vorhersagbar machen**, z. B. Menülabels wie „Undo Typing“. **Ergebnis sichtbar machen**, etwa durch Hinscrollen bei nicht sichtbaren Änderungen. Undo unbegrenzt seit dem letzten logischen Schritt. **Batch-Undo** für viele kleine Anpassungen derselben Eigenschaft erwägen. → Relevant für Scrubbing: ein Undo pro Ziehvorgang, nicht pro Pixel. Undo-Labels wie „Rückgängig: Wandstärke 2 → 3 mm“.
- Material 3: nicht recherchiert (kein spezifischer Mehrwert erkennbar).

### B.7 Human-AI Interaction (F)
- **Microsoft Guidelines for Human-AI Interaction** (Amershi et al., CHI 2019; [MSR-Blog](https://www.microsoft.com/en-us/research/blog/guidelines-for-human-ai-interaction-design/), [HAX Toolkit](https://www.microsoft.com/en-us/haxtoolkit/ai-guidelines/)): 18 Guidelines in 4 Phasen. *Initially:* G1 klarmachen, was das System kann; G2 klarmachen, wie gut. *During:* G3 zeitlich passend; G4 kontextrelevant; G5 soziale Normen; G6 Bias mindern. *When wrong:* G7 effizient aufrufen; G8 effizient verwerfen; **G9 effizient korrigieren**; G10 Umfang begrenzen bei Unsicherheit; **G11 erklären, warum**. *Over time:* G12 jüngste Interaktionen merken; G13 aus Verhalten lernen; G14 vorsichtig anpassen; G15 granulares Feedback; **G16 Konsequenzen von Aktionen vermitteln**; G17 globale Einstellungen; G18 über Änderungen informieren.
  → Für MorphSmith zentral: G1/G2 (unterstützte Teiletypen, typische Fehlerquote), G9 (Korrektur über Inspector statt Neuprompt), G10 (Rückfrage statt Raten bei fehlendem Maß), G11 („Ich habe Wandstärke 2 mm angenommen“) und G16 (was ändert die Folgeänderung?).
- **Google PAIR People + AI Guidebook** ([Kapitelübersicht](https://pair.withgoogle.com/guidebook-v2/chapters)): *Mental Models* ([PDF](https://pair.withgoogle.com/chapter/People%20+%20AI%20Guidebook%20-%20Mental%20Models.pdf)) heißt Fähigkeiten und Grenzen erklären, schrittweises Onboarding, Nicht-KI-Pfad bei Versagen, menschenähnliche UI nicht überzeichnen. *Errors + Graceful Failure* ([PDF](https://pair.withgoogle.com/chapter/People%20+%20AI%20Guidebook%20-%20Errors%20+%20Graceful%20Failure.pdf)) unterscheidet Systemgrenzen, Kontextfehler und unbemerkte Hintergrundfehler. Es empfiehlt **Weg nach vorn anbieten**, **Kontrolle zurückgeben**, Feedback in Fehlermeldungen und demütige Sprache.
  → „Hintergrundfehler“ heißt hier: Das LLM erzeugt ein plausibles, aber falsch dimensioniertes Teil. Dagegen helfen Maßanzeige, Bemaßung im Viewport und Druckbarkeits-Checks als Absicherung.

### B.8 Branchenspezifisch: 3D-Viewer, Bemaßung, Druckregeln
**3D-Navigation (K, aber uneinheitlich!)**

| App | Orbit | Pan | Zoom | Quelle |
|---|---|---|---|---|
| Bambu Studio | **Links** | Rechts | Rad | [Bambu-Wiki](https://wiki.bambulab.com/en/software/bambu-studio/3d-scene-operations) |
| Onshape | **Rechts** | Mitte / Strg+Rechts | Rad | [Onshape-Hilfe](https://cad.onshape.com/help/Content/View/view_navigation_and_the_view_cube.htm) |
| Fusion (Default) | **Umschalt+Mitte** | Mitte | Rad | [Fusion-Voreinstellungen](https://help.autodesk.com/cloudhelp/DEU/Fusion-GetStarted/files/GUID-878489CD-3A23-4303-8450-C2F4F8E410B1.htm) |
| Tinkercad | **Rechts** | Mitte | Rad | ebd. |
| SolidWorks | **Mitte** | Strg+Mitte | Umschalt+Rad | ebd. |

→ Es gibt **keinen** Einheitsstandard. Weil die Zielgruppe Bambu Studio nutzt, liegt eine **Bambu-kompatible Default-Belegung** (links Orbit, rechts Pan) nahe. Voreinstellungen wie in Fusion („wie Bambu Studio / Fusion / Onshape“) wären gute Praxis. ViewCube-Konventionen: Fläche gibt die Normalansicht, Ecke die Iso-Ansicht, dazu Home sowie Ortho/Perspektive im Menü (Fusion, Onshape).

**3D-Druck-Designregeln (F/K, Herstellerangaben)**
- **Überhänge:** Etwa 45° gehen ohne Stützen ([Hubs](https://www.hubs.com/knowledge-base/how-design-parts-fdm-3d-printing/?action/)). Prusa nennt 45–60°, mit 360°-Kühlung bis 75°, bei 0,25-mm-Düsen weniger. ([Prusa KB](https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135))
- **Brücken:** Über ca. 5 mm fast immer Durchhang ([Hubs](https://www.hubs.com/knowledge-base/how-design-parts-fdm-3d-printing/?action/)). [UNSICHER] Moderne Bambu-Drucker schaffen in der Praxis deutlich mehr, eine offizielle Bambu-Zahl habe ich nicht gefunden.
- **Wandstärke:** Mindestens 1 Perimeter, ca. 0,45 mm bei einer 0,4-mm-Düse. In ganzen Perimeter-Vielfachen auslegen: **ca. 0,9 mm (2×), 1,35 mm (3×)** ([Prusa KB](https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135)). Die Faustregel „≥ 2× Düse“ deckt sich damit.
- **Löcher:** Vertikale Löcher werden zu klein, besonders kleine ([Hubs](https://www.hubs.com/knowledge-base/how-design-parts-fdm-3d-printing/?action/); [Bambu XY-Kompensation](https://wiki.bambulab.com/en/software/bambu-studio/xy-hole-contour-compensation)). Horizontale Löcher lassen sich durch Drehen um 90° ohne Stütze drucken. Tropfenform: in den geöffneten Quellen **nicht** belegt.
- **Toleranzen:** Bewegliche Teile mindestens 0,3 mm Spiel, Prusa-Drucker sind auf ca. 0,2 mm genau ([Prusa KB](https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135)).
- **Elefantenfuß:** 45°-Fase an Kanten auf der Platte ([Hubs](https://www.hubs.com/knowledge-base/how-design-parts-fdm-3d-printing/?action/)). Fasen statt Rundungen an der Unterseite ([Prusa](https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135)). Slicer-Kompensation siehe [Bambu-Wiki](https://wiki.bambulab.com/en/software/bambu-studio/parameter/elephant-foot).
- **Stifte < 5 mm** schwach. **Schichtorientierung:** Last nicht senkrecht zu den Schichten ([Hubs](https://www.hubs.com/knowledge-base/how-design-parts-fdm-3d-printing/?action/)).
- **Relevanz:** MorphSmiths Checks (Wandstärke, Überhang, Auflage) decken die Kernregeln ab. Ergänzen ließen sich Brückenlänge, Spiel bei Passungen (Normbohrung M3 mit Druckzugabe?) und ein Fasen-Hinweis an der Unterkante. Grenzwerte sollten von **Düsendurchmesser und Drucker** abhängen und ihre Quelle im Tooltip nennen.

**Bemaßung/Maßketten:** Keine spezifische Quelle geöffnet. [Lücke]

### B.9 3MF und STL
- **3MF** ([3mf.io/spec](https://3mf.io/spec/)): Core v1.4.0 (ISO/IEC 25422 entspricht v1.3.0), Materials & Properties v1.2.1, Production v1.2.0, Beam Lattice, Boolean Operations, Slice, Secure Content u. a. **Core v1.3.0:** Das Attribut `unit` am `<model>` hat den Default **millimeter**, erlaubt sind micron, millimeter, centimeter, inch, foot und meter. Netze vom Typ „model“ müssen **manifold** sein (jede Kante genau 2 Dreiecke, konsistente Orientierung, Normalen nach außen). ([Core Spec 1.3.0 PDF](https://3mf.io/wp-content/uploads/sites/106/2025/02/3MF_Core_Specification_v1.3.0.pdf))
- **Bambu-Projekt-3MF vs. Plain 3MF:** siehe A.3. Ein Plain 3MF enthält nur Geometrie, Bambu ergänzt `Metadata/*` für Druck- und Plattenprojekt.
- **STL:** „STL files contain no scale information, and the units are arbitrary.“ ([Wikipedia](https://en.wikipedia.org/wiki/STL_format)) Slicer nehmen in der Regel mm an. Bambu bietet eine Umrechnung an, wenn die Größe falsch wirkt (Forum).
- **Relevanz:** Für den **Export** an Bambu 3MF mit `unit="millimeter"` bevorzugen (eindeutig). Beim **Import** von STL/OBJ eine Einheitenabfrage bzw. Größenplausibilisierung (mm/inch/cm), wie MorphSmith sie mit „Skalierung in mm“ schon vorsieht. Ob MorphSmith ein **Bambu-Projekt-3MF** (mit Druckereinstellungen) oder ein Plain 3MF schreibt, entscheidet, ob in Bambu Studio die Dialoge „nicht von Bambu Lab“ bzw. „nicht vertrauenswürdig“ erscheinen. [UNSICHER, Auslösebedingung nicht dokumentiert]

---

## C) Etablierte Best Practices

### C.1 LLM-Generierung mit langen Wartezeiten (20–90 s)
1. **Sofortige Quittung (< 0,1 s)**, dann **Schritt- bzw. Phasenanzeige** statt Spinner ([NN/g Progress](https://www.nngroup.com/articles/progress-indicators/)).
2. **Grobe Restzeit** („meist 30–60 s“). Lieber pessimistisch schätzen, langsam starten und schnell enden ([NN/g](https://www.nngroup.com/articles/progress-indicators/)).
3. **Deutlich sichtbares Abbrechen.** Über 10 s ist das Pflicht ([NN/g Response Times](https://www.nngroup.com/articles/response-times-3-important-limits/)). Nach Abbruch zum vorherigen Zustand zurück, Prompt bleibt erhalten ([NN/g Error Messages](https://www.nngroup.com/articles/error-message-guidelines/)).
4. **Weiterarbeiten im Hintergrund** (ansehen, messen, Verlauf durchsehen) und eine **auffällige Abschlussmeldung** mit Kontext („Fertig in 48 s · 6 Maße · 2 Hinweise“) ([NN/g Long Waits](https://www.nngroup.com/articles/designing-for-waits-and-interruptions/)).
5. **Teilfortschritt bzw. Streaming:** Erkannte Maße oder Bauteilbeschreibung früh zeigen, damit der Nutzer Fehlinterpretationen früh erkennt und abbrechen kann. [Ableitung aus NN/g „something to watch“ und HAX G11. Keine direkte Quelle für CAD]
6. **Wiederholen und Varianten:** Regenerieren als Prompt Control ([NN/g Prompt Controls](https://www.nngroup.com/articles/prompt-controls-genai/)). Mehrere Kandidaten zur Auswahl wie Backflip ([Fabbaloo](https://www.fabbaloo.com/news/hands-on-with-backflip-ai)). Varianten sind bei 20–90 s pro Antwort teuer, also besser optional statt Default.
7. **Erwartungen setzen:** unterstützte Teiletypen und typische Fehlerquote ([HAX G1/G2](https://www.microsoft.com/en-us/research/blog/guidelines-for-human-ai-interaction-design/); [PAIR Mental Models](https://pair.withgoogle.com/chapter/People%20+%20AI%20Guidebook%20-%20Mental%20Models.pdf)). Forschungsquoten von 35–70 % Fehlgenerierung bei Text-zu-CAD ([arXiv 2505.06507](https://arxiv.org/abs/2505.06507)) sprechen für **Korrekturpfade als Normalfall**.
8. **Auswahl als Kontext** für Folgeprompts (Zoo Zookeeper, Photoshop Generative Fill bei [NN/g Scope](https://www.nngroup.com/articles/scope-ai-features/)) und **Teiländerung statt Neugenerierung** ([NN/g Apple Picking](https://www.nngroup.com/articles/accordion-editing-apple-picking/)).

### C.2 Parameter-Inspector
- **Gruppierung und Priorisierung:** Favoriten bzw. wichtige Maße oben (Fusion), Tabs/Abschnitte (OpenSCAD), maximal 2 Disclosure-Ebenen (NN/g).
- **Beschreibung pro Parameter:** Fusion-Kommentar, OpenSCAD-Kommentar mit Anzeige-Modi, Onshape-Description.
- **Min/Max/Schritt:** OpenSCAD-Slider `[min:step:max]`, MakerWorld/Fusion-Favoriten mit Min/Max/Increment ([windowsforum](https://windowsforum.com/news/makerworld-customize-generates-parametric-print-files.444905/)).
- **Einheiten:** Einheit pro Parameter mit Typprüfung (Fusion, FreeCAD). Einheiten eintippen und umrechnen lassen (Onshape). **Komma als Dezimaltrenner akzeptieren** (Onshape, FreeCAD), was für deutsche Nutzer wichtig ist.
- **Ausdrücke im Feld:** Onshape `#name`, ein Ausdruck bleibt beim Fokus sichtbar. FreeCAD startet mit `=`. Fusion bietet `if()` und benannte Parameter. Zyklen erkennen (FreeCAD). Beim Umbenennen referenzierende Ausdrücke anpassen (Fusion).
- **Scrubbing/Inkremente:** Onshape-Scrollrad 0,1 / Strg 0,01 / Umschalt 1,0. APG-Spinbutton mit ↑/↓, PageUp/PageDown, Home/End. Wegen WCAG 2.5.7 braucht jeder Scrub-Slider ein Zahlenfeld als Alternative. Undo **pro Ziehvorgang bündeln** ([HIG](https://developer.apple.com/design/human-interface-guidelines/undo-and-redo.md)). Figma-Scrubbing: nur Foren-Treffer, **keine offizielle Doku geöffnet**.
- **Presets/Reset:** Parameter-Sets speichern und laden, Reset auf Default (OpenSCAD).
- **Live-Vorschau** unter 0,1 s für Direktmanipulation ([NN/g](https://www.nngroup.com/articles/response-times-3-important-limits/)). Bei teurer CSG-Neuberechnung ist Auto-Preview abschaltbar wie bei OpenSCAD.

### C.3 Verlauf / Timeline
- **Fusion-Timeline:** Marker, Schritt vor/zurück, Play, Doppelklick zum Bearbeiten, Unterdrücken, Gruppen ([Autodesk](https://help.autodesk.com/cloudhelp/ENU/Fusion-Designs/files/ASM-USE-TIMELINE.htm)).
- **Onshape-Feature-Liste:** Rollback-Bar, „Roll to here / Roll to end“, Fehlerzähler und -filter, Inline-Umbenennen ([Onshape](https://cad.onshape.com/help/Content/feature_list.htm)). Exportwarnung bei zurückgerolltem Zustand wird gefordert ([Forum](https://forum.onshape.com/discussion/30828/export-warning-when-rollback-bar-isn-t-at-the-end)).
- **Figma Version History:** rechte Seitenleiste, automatische Checkpoints und **benannte Versionen** mit Titel und Beschreibung. „Restore this version“ ist **nicht destruktiv**: Es entstehen zwei neue Checkpoints, der aktuelle Stand bleibt erhalten. „Duplicate“ erzeugt eine neue Datei aus dem Stand ([Figma-Hilfe](https://help.figma.com/hc/en-us/articles/360038006754); [Forum](https://forum.figma.com/t/undo-restore-this-version/58341), 2023). Einen Vergleich bietet Figma laut Hilfe nicht.
- **Ableitung für MorphSmith:** „Zurück zu hier“ sollte nach Figma-Muster den alten Stand als **neuen** Eintrag anhängen, ohne spätere Einträge zu löschen. Alternativ, nach Onshape-Muster, klar als temporäre Rückschau markieren und dann **vor Export oder Folgeprompt warnen**. Einträge benennbar machen und den Auslöser zeigen (Prompt, Inspector-Änderung, Bohrung). Undo-Labels aussagekräftig gestalten (HIG).

### C.4 Werte sperren
- In den geöffneten Quellen habe ich **kein direkt dokumentiertes „Lock“-Muster** für Parameter gefunden. Fusion-Favoriten, OpenSCAD-„Hidden“-Tab und MakerWorld-„nur freigegebene Parameter“ zeigen allenfalls Sichtbarkeit bzw. Editierbarkeit pro Parameter. [Lücke] Für MorphSmith ist Sperren trotzdem sinnvoll („LLM darf Bohrabstand 40 mm nicht ändern“), weil es HAX G9/G10 (Kontrolle und Scope) unterstützt. Gesperrte Werte sollten im Prompt-Kontext an das LLM gehen, und das UI sollte zeigen, wenn eine Folgeänderung einen gesperrten Wert verletzen würde.

### C.5 Varianten vergleichen
- NN/g: Der Vergleich über lange Chat-Verläufe ist eine Hauptreibung, frühere Versionen sollen leicht auffindbar und vergleichbar sein ([Apple Picking](https://www.nngroup.com/articles/accordion-editing-apple-picking/)).
- OpenSCAD-Presets und SolidWorks-Design-Tables (nicht geöffnet) sind Vorbilder für tabellarische Varianten. Eine Figma-Duplicate-Version lässt sich als Variante abzweigen.
- Konkret für MorphSmith: Der vorhandene Vorher-Vergleich sollte **Maß-Diff** (Parameter alt → neu) und **Geometrie-Overlay** zeigen. [Ableitung]

---

## Untersuchte Quellen

| # | Titel | URL | geöffnet | Datum (falls sichtbar) |
|---|---|---|---|---|
| 1 | Bambu Studio Wiki – Command Line Usage | https://github.com/bambulab/BambuStudio/wiki/Command-Line-Usage | ja | bearb. 31.03.2026 |
| 2 | Manyfold FileHandlers::BambuStudio | https://rubydoc.info/github/manyfold3d/manyfold/FileHandlers/BambuStudio | ja | – |
| 3 | Printables Bambu Studio Button (Userscript) | https://greasyfork.org/scripts/551493-printables-bambu-studio-button/code | ja | – |
| 4 | Bambu-Forum: MakerWorld opens Orca-Slicer | https://forum.bambulab.com/t/makerworld-opens-orca-slicer/125422 | ja | 22.12.2024–16.04.2025 |
| 5 | Bambu-Forum: Can't open models from MakerWorld since 2.5.0 | https://forum.bambulab.com/t/cant-open-models-from-maker-world-into-bambu-studio-since-upgrading-to-2-5-0/230572 | ja | 01.02.2026 / 02.09.2026 |
| 6 | Bambu-Forum: Export from CAD directly into Bambu Studio | https://forum.bambulab.com/t/when-am-i-going-to-be-able-to-export-from-cad-directly-into-bambu-studio/253799 | ja | 26.–28.05.2026 |
| 7 | Bambu-Forum: Does the command line work for BambuStudio.app? | https://forum.bambulab.com/t/does-the-command-line-work-for-bambustudio-app/95376 | ja | 2024/2025 |
| 8 | GitHub BambuStudio Issue #4223 | https://github.com/bambulab/BambuStudio/issues/4223 | ja | – |
| 9 | Autodesk-Forum: Opening in Bambu Studio after Fusion update | https://forums.autodesk.com/t5/fusion-support/after-fusion-update-to-2-0-20256-opening-in-bambu-studio-no/m-p/13036533 | ja | – |
| 10 | Printago: Bambu Studio CLI reference | https://printago.io/blog/bambu-studio-cli-reference | ja | 19.04.2026 |
| 11 | Zoo: Zookeeper | https://zoo.dev/research/zookeeper | ja | 05.02.2026 |
| 12 | Zoo Docs: Text-to-CAD | https://zoo.dev/docs/zoo-design-studio/text-to-cad | ja | – |
| 13 | Adam-CAD/CADAM (GitHub) | https://github.com/Adam-CAD/CADAM | ja | – |
| 14 | YC: Adam | https://www.ycombinator.com/companies/adam | nein (Kontingent erschöpft) | – |
| 15 | Onshape-Blog: Adam AI App Store CAD Copilot | https://onshape.com/en/blog/adam-ai-app-store-cad-co-pilot | nein | – |
| 16 | Fabbaloo: Hands on with Backflip.ai | https://www.fabbaloo.com/news/hands-on-with-backflip-ai | ja | 30.12.2024 |
| 17 | All3DP: Parametric Model Maker | https://all3dp.com/4/bambu-labs-parametric-model-maker-brings-openscad-to-makerworld/ | ja | 13.05.2024 |
| 18 | All3DP: BambuStudio 1.10.2 integrates MakerLab | https://all3dp.com/6/bambustudio-1-10-2-integrates-makerlab-tools/ | ja | 27.02.2025 |
| 19 | SUNLU: What is MakerLab? | https://www.sunlu.com/blogs/3d-printing-guide/what-is-makerlab | ja | – |
| 20 | WindowsForum: MakerWorld Customize | https://windowsforum.com/news/makerworld-customize-generates-parametric-print-files.444905/ | ja | 17.09.2026 |
| 21 | Thingiverse Customizer | https://www.thingiverse.com/customizer | nein | – |
| 22 | Meshy: 3D printing workflow | https://docs.meshy.ai/en/webapp/guides/use-cases/3d-printing | ja | – |
| 23 | Meshy: Bambu Studio | https://docs.meshy.ai/3d-printing/bambu-studio | ja | – |
| 24 | arXiv: Text-to-CadQuery | https://arxiv.org/abs/2505.06507 | ja | 2025 |
| 25 | Onshape: Feature list | https://cad.onshape.com/help/Content/feature_list.htm | ja | – |
| 26 | Onshape: Numeric fields | https://cad.onshape.com/help/Content/numeric-fields.htm | ja | – |
| 27 | Onshape: Variable Studios | https://cad.onshape.com/help/Content/VariableStudio/variable_studio.htm | ja | – |
| 28 | Onshape: View navigation & View Cube | https://cad.onshape.com/help/Content/View/view_navigation_and_the_view_cube.htm | ja | – |
| 29 | Onshape-Forum: Export warning when rollback bar isn't at end | https://forum.onshape.com/discussion/30828/export-warning-when-rollback-bar-isn-t-at-the-end | ja | April 2026 (Metadaten) |
| 30 | Fusion: Parameters | https://help.autodesk.com/cloudhelp/ENU/Fusion-Model/files/SLD-MODIFY-PARAMETERS.htm | ja | – |
| 31 | Fusion: Use the Timeline | https://help.autodesk.com/cloudhelp/ENU/Fusion-Designs/files/ASM-USE-TIMELINE.htm | ja | – |
| 32 | Fusion: 3D print a design | https://help.autodesk.com/cloudhelp/ENU/Fusion-Model/files/SLD-3D-PRINT.htm | ja | – |
| 33 | Fusion: ViewCube reference | https://help.autodesk.com/cloudhelp/ENU/Fusion-GetStarted/files/GS-VIEWCUBE.htm | ja | – |
| 34 | Fusion-Voreinstellungen (DE) | https://help.autodesk.com/cloudhelp/DEU/Fusion-GetStarted/files/GUID-878489CD-3A23-4303-8450-C2F4F8E410B1.htm | ja | – |
| 35 | Fusion Help Timeline (view-URL) | https://help.autodesk.com/view/fusion360/ENU/?guid=ASM-USE-TIMELINE | ja (404) | – |
| 36 | FreeCAD Expressions (Spiegel) | https://reqrefusion.github.io/FreeCAD-Documentation-html/wiki/Expressions.html | ja | – |
| 37 | FreeCAD Wiki Expressions (Original) | https://wiki.freecad.org/Expressions | ja (Bot-Sperre, kein Inhalt) | – |
| 38 | OpenSCAD Manual: Customizer | https://app.openscad.org/documentation/manual/Customizer.html | ja | – |
| 39 | Shapr3D: Modify features with Design History | https://support.shapr3d.com/hc/en-us/articles/13079145254172 | ja | – |
| 40 | Tinkercad: Parameters on Basic Shapes | https://www.tinkercad.com/blog/tinkertip-parameters-on-basic-shapes | nein | – |
| 41 | Tinkercad: Ruler tool | https://www.tinkercad.com/help-center/ruler-tool | nein | – |
| 42 | SolidWorks: Design Tables and Equations | https://help.solidworks.com/2021/english/SolidWorks/sldworks/c_equations_and_design_tables.htm?format=P&value= | nein | – |
| 43 | Bambu-Wiki: Studio Quick Start | https://wiki.bambulab.com/en/software/bambu-studio/studio-quick-start | ja | – |
| 44 | Bambu-Wiki: Studio pages outline | https://wiki.bambulab.com/en/software/bambu-studio/studio-pages-outline | ja | – |
| 45 | Bambu-Wiki: 3D scene operations | https://wiki.bambulab.com/en/software/bambu-studio/3d-scene-operations | ja | – |
| 46 | Bambu-Wiki: Auto orientation | https://wiki.bambulab.com/en/software/bambu-studio/auto-orientation | ja | – |
| 47 | Bambu-Wiki: XY hole/contour compensation | https://wiki.bambulab.com/en/software/bambu-studio/xy-hole-contour-compensation | ja | – |
| 48 | Bambu-Wiki: Elephant foot | https://wiki.bambulab.com/en/software/bambu-studio/parameter/elephant-foot | ja | – |
| 49 | Bambu-Wiki: 3MF compatibility | https://wiki.bambulab.com/en/software/bambu-studio/3mf-compatibility | ja | – |
| 50 | Bambu-Forum: Model Size | https://forum.bambulab.com/t/model-size/251393 | ja | 28./29.04.2026 |
| 51 | dev.to: What's inside a Bambu/Orca 3MF | https://dev.to/joyfunc/whats-actually-inside-a-bambuorca-3mf-24p0 | ja | 31.10. (Jahr unklar) |
| 52 | OrcaSlicer Wiki: CLI mode | https://www.orcaslicer.com/wiki/cli/cli_mode | ja | – |
| 53 | OrcaSlicer Wiki: CLI misc | https://www.orcaslicer.com/wiki/cli/cli_misc | ja | – |
| 54 | PrusaSlicer man page | https://manpages.ubuntu.com/manpages/jammy/man1/prusa-slicer.1.html | nein | – |
| 55 | Bambu Buying Guide (A1 mini) | https://bambulab.com/cs/support/buying-guide | ja | – |
| 56 | A1 Spec PDF | https://cdn.shopify.com/s/files/1/0635/8247/0318/files/A1_Spec_EN_1.pdf | ja | – |
| 57 | Bambu-Wiki: P2S FAQ | https://wiki.bambulab.com/en/p2s/manual/p2s-faq | ja | – |
| 58 | Bambu-Blog: P2S | https://blog.bambulab.com/the-icon-redefined-meet-the-p2s-a-completely-reengineered-version-of-the-ultra-productive-p1-series | ja | 14.10.2025 |
| 59 | Bambu H2S (en-gb) | https://bambulab.com/en-gb/h2s | ja | – |
| 60 | Bambu EU-Store H2D | https://eu.store.bambulab.com/products/h2d | ja | – |
| 61 | PolyU: Bambu Lab H2D | https://www.polyu.edu.hk/u3dp/facilities/3d-printers/bambu-lab-h2d/ | ja | – |
| 62 | 3DPI: H2C launch | https://3dprintingindustry.com/news/bambu-lab-launches-the-new-h2c-multi-material-3d-printer-technical-specifications-and-pricing-246509 | ja | 18.11.2025 |
| 63 | CDW: X1 Carbon | https://www.cdw.com/product/bambu-lab-x1-carbon-3d-printer/8486919 | ja | – |
| 64 | Polymaker Wiki: Bambu Lab | https://wiki.polymaker.com/the-basics/3d-printers/popular-printers/bambu-lab | ja | – |
| 65 | Bambu P1 / A1 mini Tech-Specs / H2D Tech-Specs (offiziell) | https://bambulab.com/en-gb/p1 · https://bambulab.com/hu/a1-mini/tech-specs · https://bambulab.com/es/h2d/tech-specs | ja (Fehler, kein Inhalt) | – |
| 66 | Bambu-Wiki P1 FAQ | https://wiki.bambulab.com/en/p1/manual/faq | ja (kein Druckraum) | – |
| 67 | bambuhub.net Printer comparison | https://bambuhub.net/tools/printer-comparison | ja (Fehler) | – |
| 68 | NN/g: 10 Usability Heuristics | https://www.nngroup.com/articles/ten-usability-heuristics/ | ja | 1994/2020/2024 |
| 69 | NN/g: Response Time Limits | https://www.nngroup.com/articles/response-times-3-important-limits/ | ja | 1993/2014 |
| 70 | NN/g: Progress Indicators | https://www.nngroup.com/articles/progress-indicators/ | ja | 26.10.2014 |
| 71 | NN/g: Designing for Long Waits | https://www.nngroup.com/articles/designing-for-waits-and-interruptions/ | ja | 05.09.2021 |
| 72 | NN/g: User Control and Freedom | https://www.nngroup.com/articles/user-control-and-freedom/ | ja | 29.11.2020 |
| 73 | NN/g: Confirmation Dialogs | https://www.nngroup.com/articles/confirmation-dialog/ | ja | 18.02.2018 |
| 74 | NN/g: Empty States | https://www.nngroup.com/articles/empty-state-interface-design/ | ja | 19.09.2021 |
| 75 | NN/g: Tooltip Guidelines | https://www.nngroup.com/articles/tooltip-guidelines/ | ja | 27.01.2019 |
| 76 | NN/g: Icon Usability | https://www.nngroup.com/articles/icon-usability/ | ja | 27.07.2014 |
| 77 | NN/g: Progressive Disclosure | https://www.nngroup.com/articles/progressive-disclosure/ | ja | 03.12.2006 |
| 78 | NN/g: Error-Message Guidelines | https://www.nngroup.com/articles/error-message-guidelines/ | ja | 14.05.2023 |
| 79 | NN/g: Accordion Editing & Apple Picking | https://www.nngroup.com/articles/accordion-editing-apple-picking/ | ja | 24.09.2023 |
| 80 | NN/g: Prompt Controls in GenAI | https://www.nngroup.com/articles/prompt-controls-genai/ | ja | 02.08.2024 |
| 81 | NN/g: AI Articulation Barrier | https://www.nngroup.com/articles/ai-articulation-barrier/ | ja | 13.08.2023 |
| 82 | NN/g: Scope in GenAI Features | https://www.nngroup.com/articles/scope-ai-features/ | ja | 28.02.2025 |
| 83 | NN/g: Generative UI | https://www.nngroup.com/articles/generative-ui/ | ja | 22.03.2024 |
| 84 | W3C: What's New in WCAG 2.2 | https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/ | ja | Rec. 05.10.2023 |
| 85 | W3C: Understanding 2.5.7 | https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html | ja | – |
| 86 | W3C: Understanding 2.5.8 | https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html | ja | – |
| 87 | W3C: WCAG2ICT | https://www.w3.org/TR/wcag2ict-22/ | ja (teilweise, 100k von 120k Zeichen) | 11.12.2025 |
| 88 | W3C: Understanding 1.4.3 / 1.4.11 | https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html · https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html | nein | – |
| 89 | APG: Spinbutton | https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/ | ja | – |
| 90 | APG: Toolbar | https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/ | ja | – |
| 91 | APG: Patterns-Index | https://www.w3.org/WAI/ARIA/apg/patterns/ | ja | – |
| 92 | APG: Keyboard Interface | https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/ | ja | – |
| 93 | APG: Radio/Disclosure/Dialog/Listbox/Tree/Slider (Einzelseiten) | über Index #91 | nein (nur verlinkt) | – |
| 94 | ISO 9241-110:2020 Leseprobe (iTeh) | https://cdn.standards.iteh.ai/samples/75258/83c8cf072187487686645aad04eff40e/ISO-9241-110-2020.pdf | ja | – |
| 95 | ISO 9241-210:2019 Vorschau (ANSI) | https://webstore.ansi.org/preview-pages/ISO/preview_ISO%252B9241-210-2019.pdf | ja | – |
| 96 | ISO 77520 (offizielle Seite) | https://www.iso.org/standard/77520.html | ja (Fehler) | – |
| 97 | MS Learn: Typography | https://learn.microsoft.com/en-us/windows/apps/design/style/typography | ja | – |
| 98 | MS Learn: Spacing | https://learn.microsoft.com/en-us/windows/apps/design/style/spacing | ja | – |
| 99 | MS Learn: Title bar design | https://learn.microsoft.com/windows/apps/design/basics/titlebar-design | ja | – |
| 100 | MS Learn: Title Bars UI Text (archiv) | https://learn.microsoft.com/en-us/previous-versions/windows/desktop/bb246387(v=vs.85) | ja | 26.01.2007 |
| 101 | MS Learn: Keyboard accelerators | https://learn.microsoft.com/et-ee/windows/apps/develop/input/keyboard-accelerators | ja | – |
| 102 | MS Learn: Dialogs | https://learn.microsoft.com/windows/apps/design/controls/dialogs-and-flyouts/dialogs | ja | – |
| 103 | MS Learn: Command bar | https://learn.microsoft.com/windows/apps/design/controls/command-bar | ja | – |
| 104 | MS Learn: High DPI and Windows | https://learn.microsoft.com/en-us/windows-hardware/manufacture/desktop/high-dpi-and-windows?view=windows-11 | ja | 2017/2021 |
| 105 | Apple HIG: Undo and redo | https://developer.apple.com/design/human-interface-guidelines/undo-and-redo.md | ja | © 2026 |
| 106 | MSR: Guidelines for Human-AI Interaction Design | https://www.microsoft.com/en-us/research/blog/guidelines-for-human-ai-interaction-design/ | ja | 2019 |
| 107 | HAX Toolkit: AI Guidelines | https://www.microsoft.com/en-us/haxtoolkit/ai-guidelines/ | ja | – |
| 108 | PAIR Guidebook: Chapters | https://pair.withgoogle.com/guidebook-v2/chapters | ja | – |
| 109 | PAIR: Errors + Graceful Failure (PDF) | https://pair.withgoogle.com/chapter/People%20+%20AI%20Guidebook%20-%20Errors%20+%20Graceful%20Failure.pdf | ja | – |
| 110 | PAIR: Mental Models (PDF) | https://pair.withgoogle.com/chapter/People%20+%20AI%20Guidebook%20-%20Mental%20Models.pdf | ja | – |
| 111 | Hubs: How to design parts for FDM | https://www.hubs.com/knowledge-base/how-design-parts-fdm-3d-printing/?action/ | ja | © 2026 |
| 112 | Prusa KB: Modeling with 3D printing in mind | https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135 | ja | – |
| 113 | 3MF Specification Index | https://3mf.io/spec/ | ja | – |
| 114 | 3MF Core Specification v1.3.0 (PDF) | https://3mf.io/wp-content/uploads/sites/106/2025/02/3MF_Core_Specification_v1.3.0.pdf | ja | – |
| 115 | Wikipedia: STL (file format) | https://en.wikipedia.org/wiki/STL_format | ja | – |
| 116 | Figma Help: Version history | https://help.figma.com/hc/en-us/articles/360038006754 | ja | – |
| 117 | Figma-Forum: Undo „Restore this version“ | https://forum.figma.com/t/undo-restore-this-version/58341 | ja | 24.11.2023 |

---

## Abweichungen, die für MorphSmith wahrscheinlich relevant sind

(Hypothesen zum Prüfen im Audit. „Abweichung“ heißt hier ein Unterschied zwischen dem beschriebenen MorphSmith-Konzept und etablierten Mustern bzw. Quellen. Ob MorphSmith es tatsächlich so umsetzt, muss das Audit am Produkt prüfen.)

- **Wartezeit 20–90 s ohne Abbrechen, Phasen oder Restzeit:** Über 10 s ist Abbrechen plus Fortschritt bzw. Schritte Standard, ein Spinner allein reicht nicht. → [NN/g Response Times](https://www.nngroup.com/articles/response-times-3-important-limits/), [NN/g Progress Indicators](https://www.nngroup.com/articles/progress-indicators/)
- **UI während der Generierung blockiert:** Nutzer sollen weiterarbeiten können und eine auffällige Abschlussmeldung bekommen. → [NN/g Long Waits](https://www.nngroup.com/articles/designing-for-waits-and-interruptions/)
- **Prompt nach Fehler oder Abbruch verloren:** Eingabe erhalten, Wiederholen bzw. Anpassen anbieten. → [NN/g Error Messages](https://www.nngroup.com/articles/error-message-guidelines/), [PAIR Errors](https://pair.withgoogle.com/chapter/People%20+%20AI%20Guidebook%20-%20Errors%20+%20Graceful%20Failure.pdf), WCAG 3.3.7 ([New in 2.2](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/))
- **Keine Erwartungssteuerung (Was kann die KI? Wie zuverlässig?):** → [HAX G1/G2](https://www.microsoft.com/en-us/research/blog/guidelines-for-human-ai-interaction-design/), [PAIR Mental Models](https://pair.withgoogle.com/chapter/People%20+%20AI%20Guidebook%20-%20Mental%20Models.pdf); Fehlerquoten-Kontext: [arXiv](https://arxiv.org/abs/2505.06507)
- **LLM-Annahmen unsichtbar** (z. B. angenommene Wandstärke oder Schraubengröße): Begründung bzw. Annahmen anzeigen. → HAX G11 und G10 (Rückfrage bei Unsicherheit)
- **Folgeänderung per Text wirkt global statt auf eine Auswahl:** Auswahl als Kontext (Zoo) und Teiländerung (NN/g). → [Zoo Text-to-CAD](https://zoo.dev/docs/zoo-design-studio/text-to-cad), [NN/g Apple Picking](https://www.nngroup.com/articles/accordion-editing-apple-picking/), [NN/g Scope](https://www.nngroup.com/articles/scope-ai-features/)
- **„Zurück zu hier“ destruktiv oder mehrdeutig:** Figma stellt nicht destruktiv als neuen Eintrag wieder her. Onshape zeigt, dass ein Export im zurückgerollten Zustand eine Fehlerquelle ist. → [Figma](https://help.figma.com/hc/en-us/articles/360038006754), [Onshape-Forum](https://forum.onshape.com/discussion/30828/export-warning-when-rollback-bar-isn-t-at-the-end), [NN/g Confirmation](https://www.nngroup.com/articles/confirmation-dialog/)
- **Verlaufseinträge ohne Namen und Auslöser, Undo ohne Beschreibung:** → [Apple HIG Undo](https://developer.apple.com/design/human-interface-guidelines/undo-and-redo.md), [Fusion Timeline](https://help.autodesk.com/cloudhelp/ENU/Fusion-Designs/files/ASM-USE-TIMELINE.htm), [Onshape Feature list](https://cad.onshape.com/help/Content/feature_list.htm)
- **Scrubbing erzeugt viele Undo-Schritte:** Pro Ziehvorgang bündeln. → [Apple HIG Undo](https://developer.apple.com/design/human-interface-guidelines/undo-and-redo.md)
- **Wiederholen nur mit Strg+Umschalt+Z:** Unter Windows ist **Strg+Y** die Konvention, beides unterstützen. Kürzel im Tooltip anzeigen. → [MS Keyboard accelerators](https://learn.microsoft.com/et-ee/windows/apps/develop/input/keyboard-accelerators)
- **Inspector-Felder akzeptieren kein Komma, keine Einheit und keinen Ausdruck, oder zeigen nach Eingabe nur das Ergebnis:** → [Onshape Numeric fields](https://cad.onshape.com/help/Content/numeric-fields.htm), [FreeCAD Expressions](https://reqrefusion.github.io/FreeCAD-Documentation-html/wiki/Expressions.html), [Fusion Parameters](https://help.autodesk.com/cloudhelp/ENU/Fusion-Model/files/SLD-MODIFY-PARAMETERS.htm)
- **Parameter ohne Beschreibung, Min/Max/Schritt, Gruppierung oder Reset:** → [OpenSCAD Customizer](https://app.openscad.org/documentation/manual/Customizer.html), [MakerWorld Customize](https://windowsforum.com/news/makerworld-customize-generates-parametric-print-files.444905/), [NN/g Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/)
- **Zahlenfelder ohne Spinbutton-Tastatursemantik** (↑/↓, PageUp/Down, Home/End, `aria-valuetext` mit Einheit): → [APG Spinbutton](https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/)
- **Slider ohne Zahlenfeld-Alternative, Orbit nur per Ziehen:** → [WCAG 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html); ViewCube-Klick oder Pfeiltasten als Alternative ([Onshape](https://cad.onshape.com/help/Content/View/view_navigation_and_the_view_cube.htm))
- **Icon-only-Werkzeugleiste ohne Labels oder Tooltips, Targets < 24 px:** → [NN/g Icon Usability](https://www.nngroup.com/articles/icon-usability/), [NN/g Tooltips](https://www.nngroup.com/articles/tooltip-guidelines/), [WCAG 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), [MS Command bar](https://learn.microsoft.com/windows/apps/design/controls/command-bar) (Labels rechts vom Icon)
- **Toolbar ohne Toolbar-Tastaturmuster** (ein Tab-Stop plus Pfeiltasten): → [APG Toolbar](https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/)
- **Bohrung oder Tasche nur per Mausklick auf eine Fläche:** Tastatur-Alternative fehlt. → WCAG 2.1.1 (Kontext über [APG Keyboard Interface](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/))
- **Mausbelegung weicht von Bambu Studio ab** (links Orbit, rechts Pan), keine Voreinstellungen: → [Bambu 3D scene operations](https://wiki.bambulab.com/en/software/bambu-studio/3d-scene-operations), [Fusion-Voreinstellungen](https://help.autodesk.com/cloudhelp/DEU/Fusion-GetStarted/files/GUID-878489CD-3A23-4303-8450-C2F4F8E410B1.htm)
- **Kein ViewCube bzw. Home/Ortho-Umschaltung:** → [Fusion ViewCube](https://help.autodesk.com/cloudhelp/ENU/Fusion-GetStarted/files/GS-VIEWCUBE.htm), [Onshape View Cube](https://cad.onshape.com/help/Content/View/view_navigation_and_the_view_cube.htm)
- **Druckbarkeits-Checks mit festen Grenzwerten** statt abhängig von Düse und Drucker. Brückenlänge, Passungsspiel und Elefantenfuß-Fase fehlen: → [Prusa KB](https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135), [Hubs](https://www.hubs.com/knowledge-base/how-design-parts-fdm-3d-printing/?action/), [Bambu XY-Kompensation](https://wiki.bambulab.com/en/software/bambu-studio/xy-hole-contour-compensation)
- **Normbohrungen M2–M8 ohne Druckzugabe:** Löcher drucken kleiner. → [Hubs](https://www.hubs.com/knowledge-base/how-design-parts-fdm-3d-printing/?action/), [Bambu-Wiki](https://wiki.bambulab.com/en/software/bambu-studio/xy-hole-contour-compensation)
- **Keine Druckraum-Prüfung pro Drucker** (A1 mini 180³ vs. H2S 340×320×340; H2D/H2C je nach Düse): → Tabelle in A.3
- **Bambu-Übergabe ohne Fehlerpfad:** Laufende Instanz nimmt die Datei nicht an, Orca hat das Protokoll gekapert, Bambu zeigt Herkunfts- bzw. Vertrauensdialoge, Temp-Datei geht verloren. → [GitHub #4223](https://github.com/bambulab/BambuStudio/issues/4223), [Autodesk-Forum](https://forums.autodesk.com/t5/fusion-support/after-fusion-update-to-2-0-20256-opening-in-bambu-studio-no/m-p/13036533), [Bambu-Forum Orca](https://forum.bambulab.com/t/makerworld-opens-orca-slicer/125422), [Meshy-Doku](https://docs.meshy.ai/3d-printing/bambu-studio)
- **Übergabe über das inoffizielle URL-Schema mit lokalem Pfad:** nicht dokumentiert. Robuster ist der EXE-Start mit Pfad. → [CLI-Wiki](https://github.com/bambulab/BambuStudio/wiki/Command-Line-Usage), [Userscript](https://greasyfork.org/scripts/551493-printables-bambu-studio-button/code)
- **Kein wählbarer Ziel-Slicer** (Orca, „Custom“-EXE): → [Fusion 3D Print](https://help.autodesk.com/cloudhelp/ENU/Fusion-Model/files/SLD-3D-PRINT.htm)
- **STL-Import ohne Einheiten-Plausibilisierung, 3MF-Export ohne `unit`:** → [Wikipedia STL](https://en.wikipedia.org/wiki/STL_format), [3MF Core 1.3.0](https://3mf.io/wp-content/uploads/sites/106/2025/02/3MF_Core_Specification_v1.3.0.pdf), [Bambu-Forum Model Size](https://forum.bambulab.com/t/model-size/251393)
- **Schließen ohne „Speichern / Nicht speichern / Abbrechen“, Titelleiste ohne Dokumentname:** → [MS Dialogs](https://learn.microsoft.com/windows/apps/design/controls/dialogs-and-flyouts/dialogs), [MS Title Bars (archiv)](https://learn.microsoft.com/en-us/previous-versions/windows/desktop/bb246387(v=vs.85))
- **Fließtext < 14 px oder Bold statt Semibold, Layout bricht bei 125–150 % Skalierung:** → [MS Typography](https://learn.microsoft.com/en-us/windows/apps/design/style/typography), [MS High DPI](https://learn.microsoft.com/en-us/windows-hardware/manufacture/desktop/high-dpi-and-windows?view=windows-11), WCAG 1.4.4/1.4.10 ([WCAG2ICT](https://www.w3.org/TR/wcag2ict-22/))
- **Leerer Startzustand ohne Beispiele bzw. Einstiegspfade:** → [NN/g Empty States](https://www.nngroup.com/articles/empty-state-interface-design/), [NN/g Prompt Controls](https://www.nngroup.com/articles/prompt-controls-genai/)
- **Wettbewerb:** CADAM (Open Source, Browser, Claude plus OpenSCAD plus Slider) und MakerWorld Customize (Bambu-eigen) decken Teile des Kernnutzens ab. MorphSmith sollte seine Differenzierung (Normfeatures per Klick, Druckbarkeit, Verlauf/Vergleich, Desktop-Übergabe) in Onboarding und Startbildschirm sichtbar machen. → [CADAM](https://github.com/Adam-CAD/CADAM), [MakerWorld Customize](https://windowsforum.com/news/makerworld-customize-generates-parametric-print-files.444905/)

---

### Offene Lücken / nicht verifiziert
- Offizielle Bambu-Doku zum URL-Schema und zum GUI-Verhalten bei Dateiargumenten (Windows, STL/STEP, laufende Instanz).
- Offizielle Druckraumangaben für P1P/P1S, X1C und X1E direkt von bambulab.com (Seiten lieferten Fehler).
- Tinkercad-, SolidWorks- und PrusaSlicer-Details (Kontingent erschöpft).
- Material 3 und Dateizuordnungen unter Windows nicht recherchiert.
- Quellen speziell zu Bemaßung/Maßketten im Viewport und zum Sperren von Parametern nicht gefunden.
