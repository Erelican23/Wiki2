/**
 * Normteil-Maße für Bohrungen in 3D-Druckteilen (mm). Durchgang nach ISO 273 „mittel“,
 * Kernloch zum direkten Einschrauben in Kunststoff, Köpfe nach DIN 965 / ISO 4762,
 * Muttern nach ISO 4032, Einschmelzgewinde nach gängigen Herstellerangaben (z. B. M3: Ø 4,0 × 5,7 mm).
 * Taschen für Köpfe und Muttern haben bereits Druckzugabe.
 */
import type { GeoNode, HoleKind, HoleStandard, ModelDoc } from './model';

export interface HoleSpec { clearance: number; tap: number; csHead: number; cbHead: number; cbDepth: number; nutFlats: number; nutHeight: number; insertD: number; insertL: number }

export const HOLE_TABLE: Record<HoleStandard, HoleSpec> = {
  M2: { clearance: 2.4, tap: 1.7, csHead: 4.2, cbHead: 4.4, cbDepth: 2.2, nutFlats: 4.0, nutHeight: 1.6, insertD: 3.2, insertL: 4.0 },
  'M2.5': { clearance: 2.9, tap: 2.1, csHead: 5.1, cbHead: 5.1, cbDepth: 2.7, nutFlats: 5.0, nutHeight: 2.0, insertD: 3.6, insertL: 5.7 },
  M3: { clearance: 3.4, tap: 2.6, csHead: 6.0, cbHead: 6.2, cbDepth: 3.2, nutFlats: 5.5, nutHeight: 2.4, insertD: 4.0, insertL: 5.7 },
  M4: { clearance: 4.5, tap: 3.4, csHead: 7.9, cbHead: 7.8, cbDepth: 4.2, nutFlats: 7.0, nutHeight: 3.2, insertD: 5.6, insertL: 8.1 },
  M5: { clearance: 5.5, tap: 4.3, csHead: 9.6, cbHead: 9.2, cbDepth: 5.2, nutFlats: 8.0, nutHeight: 4.7, insertD: 6.4, insertL: 9.5 },
  M6: { clearance: 6.6, tap: 5.1, csHead: 11.4, cbHead: 10.8, cbDepth: 6.2, nutFlats: 10.0, nutHeight: 5.2, insertD: 8.0, insertL: 12.7 },
  M8: { clearance: 9.0, tap: 6.8, csHead: 14.9, cbHead: 14.0, cbDepth: 8.2, nutFlats: 13.0, nutHeight: 6.8, insertD: 9.7, insertL: 12.7 },
};
/** Spiel für Muttertaschen (Schlüsselweite und Höhe) */
export const NUT_PLAY = 0.3;

/** Nenndurchmesser der Schraube */
export const NOMINAL: Record<HoleStandard, number> = { M2: 2, 'M2.5': 2.5, M3: 3, M4: 4, M5: 5, M6: 6, M8: 8 };
/** Zugabe für Schraubenlöcher aus dem Toleranzprofil der Einstellungen */
export interface HoleProfile { screw: number }
const usesClearance = (kind: HoleKind) => kind !== 'kernloch' && kind !== 'einschmelz';

/**
 * Schaftdurchmesser einer Bohrungsart, eine Quelle für Einfügen und Claude (UX-068):
 * mit Toleranzprofil Nenndurchmesser + Zugabe, sonst ISO 273 „mittel“. Kernloch und Einschmelzmutter bleiben Tabellenwerte.
 */
export function holeDefaultDiameter(std: HoleStandard, kind: HoleKind, profile?: HoleProfile | null): number {
  const s = HOLE_TABLE[std];
  if (!usesClearance(kind)) return kind === 'kernloch' ? s.tap : s.insertD;
  return profile ? Math.round((NOMINAL[std] + profile.screw) * 100) / 100 : s.clearance;
}
/** Woher der Wert kommt, für den Hinweis beim Einfügen */
export function holeDiameterSource(std: HoleStandard, kind: HoleKind, profile?: HoleProfile | null): string {
  if (kind === 'kernloch') return `Kernloch ${std} zum direkten Einschrauben`;
  if (kind === 'einschmelz') return `Herstellerangabe für Einschmelzmuttern ${std}`;
  return profile ? `${std} + ${profile.screw.toLocaleString('de-DE')} mm Zugabe aus den Einstellungen` : `Norm ${std} (ISO 273 mittel)`;
}
/** Normbohrungen ohne eigenen Durchmesser bekommen den Wert aus dem Profil, damit Claude und Einfügen gleich bohren */
export function applyHoleProfile(doc: ModelDoc, profile: HoleProfile | null | undefined): ModelDoc {
  if (!profile) return doc;
  const walk = (n: GeoNode): GeoNode => {
    if (n.type === 'hole') return n.diameter === undefined && usesClearance(n.kind) ? { ...n, diameter: holeDefaultDiameter(n.standard, n.kind, profile) } : n;
    return 'children' in n ? { ...n, children: n.children.map(walk) } as GeoNode : n;
  };
  return { ...doc, geometry: walk(doc.geometry) };
}
/** Größter sinnvoller Schaftdurchmesser (kleiner als Kopf bzw. Muttertasche). */
export function holeMaxDiameter(std: HoleStandard, kind: HoleKind): number | undefined {
  const s = HOLE_TABLE[std];
  return kind === 'senkkopf' ? s.csHead - 0.2 : kind === 'zylinderkopf' ? s.cbHead - 0.2 : kind === 'mutter' ? s.nutFlats + NUT_PLAY - 0.2 : undefined;
}
