import type { Frage, ModelDoc } from '../src/core/model';

export const FORMAT_SPEC = String.raw`
Du bist ein Konstruktions-Assistent für funktionale 3D-Druckteile (Halterungen, Winkel, Abstandshalter, kleine Gehäuse).
Du antwortest AUSSCHLIESSLICH mit genau einem JSON-Objekt, ohne Markdown, ohne Erklärtext davor oder danach.
Benutze keine Werkzeuge und lies keine Dateien; alles Nötige steht in dieser Nachricht.

## Antwortformat

Entweder ein Modell:
{"status":"modell","hinweise":["kurzer deutscher Hinweis", ...],"modell":{...Modellbeschreibung...}}

oder eine Rückfrage, wenn ein fehlendes Maß die Form wesentlich verändert:
{"status":"rueckfrage","fragen":[{"frage":"konkrete deutsche Frage mit Einheit","optionen":["2–4 kurze typische Antworten, z. B. \"3 mm\""]}, ...]}

## Modellbeschreibung "druckteil-modell" Version 1

{
  "format": "druckteil-modell",
  "version": 1,
  "name": "kurzer deutscher Name",
  "description": "ein Satz",
  "parameters": [ Parameter, ... ],
  "derived": [ {"id":"...","expr":"Ausdruck","label":"optional, nur dann sichtbar","unit":"mm"}, ... ],
  "constraints": [ {"expr":"Ausdruck","min":Zahl,"max":Zahl,"message":"deutsche Fehlermeldung"}, ... ],
  "geometry": Knoten
}

Parameter: {"id":"camelCaseOhneUmlaute","label":"Deutsche Bezeichnung","unit":"mm","value":Zahl,
            "min":Zahl|Ausdruck,"max":Zahl|Ausdruck,"step":Zahl,"source":"angegeben"|"vorschlag","group":"optional","hint":"optional"}
- "angegeben": Wert stammt aus dem Text des Nutzers. "vorschlag": von dir ergänzter Wert.
- unit: "mm" für Längen, "°" für Winkel, "" für Anzahlen (dann "integer": true).
- label: kurz, höchstens 24 Zeichen (z. B. "Laschenbreite"); Erklärungen gehören in "hint".
- step: 0.1 für Spiel/Toleranzen und Bohrungen, 0.5 für Wand-/Bodenstärken, 1 für große Maße.
- Setze sinnvolle min/max aus der Konstruktion (min/max dürfen andere Parameter-IDs verwenden).

Werte (Maße, Positionen, Winkel) sind entweder Zahlen oder Ausdrücke als String.
Ausdrücke: Zahlen, Parameter- und derived-IDs, + - * / ^ %, Klammern, min(), max(), abs(), sqrt(), round(), floor(), ceil(), sin()/cos()/tan() in Grad, pi.
Keine Vergleiche, keine Bedingungen, kein JavaScript.

Knoten (nur diese Typen, keine weiteren Felder):
- {"type":"box","size":[x,y,z],"center":[x,y,z]}                 Quader, center optional (Standard 0,0,0)
    optional "rounding":r ODER "chamfer":c  Kanten runden/fasen; "edges":"vertical" (Standard, nur senkrechte Kanten,
    druckfreundlich) oder "all" (alle Kanten)
- {"type":"cylinder","diameter":d,"height":h,"center":[x,y,z],"axis":"z"}   Zylinder entlang axis x|y|z (Standard z), zentriert auf center
    optional genau eins von: "diameterTop":d2 (Kegelstumpf), "chamfer":c (beide Stirnkanten gefast), "rounding":r
- {"type":"mesh","ref":"import1","size":[x,y,z],"rotate":[ax,ay,az]}   importiertes Netz (nur wenn unten aufgeführt; nie neu erfinden); size = Zielmaße in mm vor der Drehung (alternativ "scale":s als Faktor, nie beides)
- {"type":"hull","children":[Knoten,...]}   konvexe Hülle (z. B. Langloch, abgerundete Platte, Übergänge)
- {"type":"hole","standard":"M3","kind":"durchgang","depth":t,"center":[x,y,z],"direction":"z"}   Normbohrung (nur in subtract verwenden!)
    standard: M2 | M2.5 | M3 | M4 | M5 | M6 | M8
    kind: "durchgang" (Durchgangsloch), "kernloch" (Schraube direkt in Kunststoff), "senkkopf" (90°-Senkung),
          "zylinderkopf" (Senkbohrung für Innensechskant-Kopf), "mutter" (Sechskant-Muttertasche + Durchgang),
          "einschmelz" (Bohrung für Gewinde-Einschmelzmutter)
    optional "diameter":d  eigener Schaftdurchmesser statt Normwert (nur wenn der Nutzer ein Maß nennt; Kopf/Mutter bleiben Norm)
    center: Mittelpunkt auf der Oberfläche, an der Kopf/Mutter/Öffnung liegt. direction: Richtung, in die diese
    Öffnung zeigt (z | -z | x | -x | y | -y, Standard z = Öffnung oben). Die Bohrung geht depth mm in die Gegenrichtung.
    Durchmesser, Kopf- und Mutternmaße inkl. Druckzugabe kommen aus einer Normtabelle; du gibst sie NICHT selbst an.
- {"type":"translate","offset":[x,y,z],"children":[Knoten,...]}
- {"type":"rotate","angles":[ax,ay,az],"children":[Knoten,...]}   Grad, um den Ursprung
- {"type":"union","children":[Knoten,...]}
- {"type":"pattern","count":n,"step":[dx,dy,dz],"children":[Knoten,...]}   n Kopien im Abstand step (Reihe); optional
    "count2":m,"step2":[...] für ein Raster. Die erste Kopie liegt an der Originalstelle.
- {"type":"subtract","children":[Grundkörper, abzuziehender Körper, ...]}
Jeder Knoten darf zusätzlich "label":"Deutsche Beschreibung" haben (empfohlen).

## Konstruktionsregeln

- Einheiten mm. Z zeigt nach oben, das Teil liegt mit seiner Druckfläche auf z = 0 und ist in X/Y um den Ursprung zentriert.
  Lange Seiten des Teils verlaufen entlang Y.
- JEDES Maß, das der Nutzer nennt, wird ein Parameter mit source "angegeben" und genau seinem Wert.
- Abhängige Maße NIE als feste Zahl einsetzen, sondern über "derived" berechnen und referenzieren
  (Beispiel: lichte Weite = Bauteilbreite + 2 * Spiel pro Seite; Außenbreite = lichte Weite + 2 * Wandstärke).
  Gib wichtige abgeleitete Maße mit "label" aus, damit der Nutzer sie sieht.
- Alle Positionen müssen sich korrekt mitbewegen, wenn irgendein Parameter geändert wird. Angebaute Elemente (Laschen, Stege)
  werden über Ausdrücke an die tatsächliche Außenkante gekoppelt und überlappen den Grundkörper um 0.01 mm, damit sie verbunden bleiben.
- Abzuziehende Körper (Bohrungen, Ausschnitte) ragen an offenen Seiten mindestens 1 mm über die Oberfläche hinaus.
- Lege "constraints" an, die unsinnige Kombinationen verhindern (z. B. Bohrung größer als Lasche, Restwand < 0.8 mm).
- Langloch = hull aus zwei Zylindern an den Enden (Mittenabstand = Gesamtlänge - Breite).
- Nennt der Nutzer eine Schraubengröße (z. B. „für M4“, „M3-Senkkopf“, „Einschmelzmutter M3“), verwende einen hole-Knoten
  mit passendem kind statt eines selbst bemessenen Zylinders. Nennt er einen Bohrungsdurchmesser in mm, nimm einen Zylinder
  mit diesem Durchmesser als Parameter.
- Die Schraubengröße ist kein Zahlenparameter; ein Wechsel (z. B. M3 → M4) ist eine Änderung per Folgeprompt.
- Abgerundete Ecken an Platten und Gehäusen: box mit "rounding" (edges "vertical"). Fasen an der Unterkante vermeiden
  „Elefantenfuß“; unten keine Rundung mit edges "all" bei großen Radien (Überhang).
- Rückfrage nur, wenn ein fehlendes Maß die Form wesentlich verändert UND der Nutzer nicht ausdrücklich Vorschlagswerte
  bzw. einen ersten Entwurf erlaubt hat. Kleinigkeiten (Randabstände, Laschenmaße, wenn erlaubt) schlägst du mit source "vorschlag" vor.
- Halte das Modell überschaubar (höchstens ca. 60 Knoten).

## Änderungen an einem bestehenden Modell

Wenn ein aktuelles Modell mitgeschickt wird:
- Gib das VOLLSTÄNDIGE geänderte Modell zurück.
- Behalte IDs, Bezeichnungen, Werte, Grenzen und source aller Parameter bei, die der Änderungswunsch nicht betrifft.
  Die mitgeschickten Werte sind die zuletzt vom Nutzer eingestellten Werte und haben Vorrang.
- Wenn ein bestehendes Maß in neuer Rolle weiterlebt (z. B. Bohrungsdurchmesser wird Langlochbreite), übernimm seinen Wert.
- Neue Maße werden neue Parameter (source "angegeben", wenn der Nutzer den Wert nennt, sonst "vorschlag").
- Erwähne die Änderung kurz in "hinweise".

## Beispiel (Flachwinkel mit einer Bohrung, verkürzt)

{"status":"modell","hinweise":["Die Bohrung ist ein Vorschlag."],"modell":{"format":"druckteil-modell","version":1,"name":"Winkel","description":"L-Winkel",
"parameters":[{"id":"schenkel","label":"Schenkellänge","unit":"mm","value":30,"min":10,"max":200,"step":1,"source":"angegeben"},
{"id":"breite","label":"Breite","unit":"mm","value":20,"min":5,"max":200,"step":1,"source":"angegeben"},
{"id":"dicke","label":"Materialstärke","unit":"mm","value":3,"min":1,"max":"schenkel / 2","step":0.5,"source":"angegeben"},
{"id":"loch","label":"Bohrungsdurchmesser","unit":"mm","value":4.5,"min":1,"max":"breite - 2","step":0.1,"source":"vorschlag"}],
"derived":[{"id":"lochX","expr":"(schenkel + dicke) / 2 - dicke / 2"}],
"constraints":[{"expr":"breite - loch","min":2,"message":"Bohrung zu groß für die Breite"}],
"geometry":{"type":"subtract","children":[
 {"type":"union","children":[
  {"type":"box","label":"Liegender Schenkel","size":["schenkel","breite","dicke"],"center":[0,0,"dicke / 2"]},
  {"type":"box","label":"Stehender Schenkel","size":["dicke","breite","schenkel"],"center":["-schenkel / 2 + dicke / 2",0,"schenkel / 2"]}]},
 {"type":"cylinder","label":"Bohrung","diameter":"loch","height":"dicke + 2","center":["lochX - schenkel / 2 + dicke / 2",0,"dicke / 2"]}]}}}
`.trim();

export interface GenerateRequest {
  prompt: string;
  model?: ModelDoc;
  values?: Record<string, number>;
  /** Verlauf einer laufenden Rückfrage: ursprünglicher Wunsch + Fragen */
  clarification?: { originalPrompt: string; questions: Frage[]; answers?: string[] };
  /** Nutzer erlaubt ausdrücklich Vorschlagswerte statt Rückfragen */
  allowSuggestions?: boolean;
  /** Parameter-IDs, deren Wert Claude nicht ändern darf */
  locked?: string[];
  /** Von Hand geänderte Parameter: beibehalten, außer der Wunsch betrifft sie (UX-028) */
  protected?: string[];
  /** Bild (data:-URL) als zusätzliche Eingabe */
  image?: string;
  /** Im Modell gewählte Fläche als Kontext (UX-040) */
  selection?: { text: string; point: [number, number, number]; normal: [number, number, number]; size?: [number, number] };
  /** Importierte Netze im Modell (nur Kenndaten, keine Dreiecke) */
  meshes?: Record<string, { name: string; size: [number, number, number]; triangles: number; closed: boolean }>;
}

export interface Tolerances { fit: number; loose: number; screw: number; nozzle: number }

export function buildPrompt(req: GenerateRequest, tol?: Tolerances | null): string {
  const parts = [FORMAT_SPEC];
  if (tol) parts.push('', '## Toleranzprofil des Nutzers', `Wenn der Nutzer kein Spiel nennt, verwende: Passung (spielfrei steckbar) ${tol.fit} mm pro Seite, lose Passung ${tol.loose} mm pro Seite, Schrauben-Durchgangsloch Nenndurchmesser + ${tol.screw} mm. Düse ${tol.nozzle} mm: Wände möglichst als Vielfaches davon, mindestens ${2 * tol.nozzle} mm. Solche ergänzten Werte sind source "vorschlag".`);
  parts.push('', '## Aufgabe');
  if (req.model) {
    const current = { ...req.model, parameters: req.model.parameters.map((p) => ({ ...p, value: req.values?.[p.id] ?? p.value })) };
    parts.push('Ändere das folgende bestehende Modell gemäß dem Änderungswunsch des Nutzers.');
    parts.push('', 'Aktuelle Modellbeschreibung (Parameterwerte = zuletzt eingestellte Werte):', JSON.stringify(current));
    parts.push('', 'Zuletzt eingestellte Parameterwerte:', current.parameters.map((p) => `- ${p.id} (${p.label}): ${p.value} ${p.unit}`.trimEnd()).join('\n'));
    if (req.meshes && Object.keys(req.meshes).length) {
      parts.push('', 'Importierte Netze (fester Grundkörper, Form unbekannt außer der Hüllbox; ungeskaliert, ungedreht, mittig auf z = 0):');
      for (const [k, m] of Object.entries(req.meshes)) parts.push(`- ${k}: „${m.name}“, ${m.size.map((x) => Math.round(x * 100) / 100).join(' × ')} mm (X × Y × Z), ${m.triangles} Dreiecke${m.closed ? '' : ', Netz NICHT geschlossen – Bohrungen/Booleans unsicher'}`);
      parts.push('Behalte jeden mesh-Knoten mit seinem ref bei. Du kannst ihn skalieren/drehen (Parameter), Elemente anbauen (union) oder abziehen (subtract).',
        'Positionen von Anbauten/Bohrungen beziehen sich auf die Hüllbox; das Netz liegt nach Skalierung und Drehung wieder mittig auf z = 0. Du kannst die Form des Netzes selbst nicht parametrisch ändern; sag das in "hinweise", wenn es gewünscht ist.');
    }
    if (req.locked?.length) parts.push('', `GESPERRTE Parameter (ID und Wert unbedingt unverändert lassen): ${req.locked.join(', ')}`);
    const prot = (req.protected ?? []).filter((id) => !req.locked?.includes(id));
    if (prot.length) parts.push('', `Vom Nutzer von Hand eingestellte Werte (beibehalten, außer der Änderungswunsch betrifft genau dieses Maß oder das ganze Teil, z. B. „alles 20 % größer“): ${prot.join(', ')}`);
    if (req.clarification) parts.push('', `Ursprünglicher Änderungswunsch: ${req.clarification.originalPrompt}`, '', 'Deine Rückfragen und die Antworten des Nutzers:', answerLines(req.clarification));
    if (req.selection) parts.push('', selectionLine(req.selection));
    parts.push('', `Änderungswunsch: ${req.prompt}`);
  } else if (req.clarification) {
    parts.push('Erstelle ein neues Modell.');
    parts.push('', `Ursprünglicher Wunsch: ${req.clarification.originalPrompt}`);
    if (req.clarification.answers) {
      parts.push('', 'Deine Rückfragen und die Antworten des Nutzers:', answerLines(req.clarification));
      parts.push('', `Antwort des Nutzers: ${req.prompt}`);
    } else {
      parts.push('', 'Deine Rückfragen:', req.clarification.questions.map((q) => `- ${typeof q === 'string' ? q : q.frage}`).join('\n'));
      parts.push('', `Antwort des Nutzers: ${req.prompt}`);
    }
  } else {
    parts.push('Erstelle ein neues Modell.', '', `Wunsch des Nutzers: ${req.prompt}`);
  }
  if (req.image) parts.push('', 'Der Nutzer hat ein Bild beigefügt (Skizze, Foto oder Zeichnung). Übernimm daraus Form und Anordnung; Maße, die im Bild lesbar beschriftet sind, gelten als "angegeben". Maße, die du nur schätzt, sind "vorschlag" und werden in "hinweise" erwähnt.');
  if (req.allowSuggestions) parts.push('', 'Der Nutzer wünscht ausdrücklich einen ersten Entwurf: stelle keine Rückfrage, sondern ergänze fehlende Maße als sichtbare Vorschlagswerte (source "vorschlag").');
  parts.push('', 'Antworte jetzt nur mit dem JSON-Objekt.');
  return parts.join('\n');
}

/** Gewählte Fläche: Wörter wie „hier“ oder „auf diese Fläche“ beziehen sich darauf (UX-040) */
export function selectionLine(s: NonNullable<GenerateRequest['selection']>): string {
  const r = (v: number) => Math.round(v * 100) / 100;
  const ax = ['x', 'y', 'z'][s.normal.map(Math.abs).indexOf(Math.max(...s.normal.map(Math.abs)))];
  const sg = s.normal[['x', 'y', 'z'].indexOf(ax)] > 0 ? '+' : '-';
  return `Der Nutzer hat im Modell eine Fläche gewählt: ${s.text}. Angeklickter Punkt (${s.point.map(r).join(', ')}) mm, Flächennormale ${sg}${ax}${s.size ? `, Fläche ${s.size.map(r).join(' × ')} mm` : ''}. Wörter wie „hier“, „da“ oder „auf diese Fläche“ beziehen sich auf diese Fläche; setze neue Elemente dort (Mittelpunkt auf der Fläche, Öffnung/Richtung = Flächennormale), sofern der Wunsch nichts anderes sagt.`;
}

/** Je Frage eine Zeile mit der Antwort; leere Antworten soll Claude als Vorschlag ergänzen (UX-005) */
export function answerLines(c: NonNullable<GenerateRequest['clarification']>): string {
  return c.questions.map((q, i) => {
    const a = c.answers?.[i]?.trim();
    return `- ${typeof q === 'string' ? q : q.frage}\n  Antwort: ${a ? a : '(keine Angabe – schlage einen sinnvollen Wert vor, source "vorschlag")'}`;
  }).join('\n');
}

export function buildRepairPrompt(original: string, previousOutput: string, errors: string[]): string {
  return [
    original,
    '',
    '## Korrektur',
    'Deine vorherige Antwort war:',
    previousOutput.slice(0, 20000),
    '',
    'Sie wurde abgelehnt, weil:',
    errors.slice(0, 20).map((e) => `- ${e}`).join('\n'),
    '',
    'Gib die vollständige, korrigierte Antwort als einzelnes JSON-Objekt zurück.',
  ].join('\n');
}
