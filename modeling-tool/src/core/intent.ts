/**
 * Erkennt, ob ein Text eher ein neues Bauteil beschreibt als eine Änderung am offenen Modell.
 * Bewusst einfache Regeln: Im Zweifel gilt der Text als Änderung, die App fragt nur bei klaren Fällen nach.
 */
import type { ModelDoc } from './model';

const CREATE = /\b(erstell\w*|entw[iu]rf\w*|konstruier\w*|bau(e)?\s+mir|mach(e)?\s+mir|ich\s+brauche|ich\s+möchte\s+(ein|eine|einen)|neue[srnm]?\s+(bauteil|teil|halter|gehäuse))\b/i;
const CHANGE = /\b(änder\w*|vergrößer\w*|verkleiner\w*|verläng\w*|verkürz\w*|erhöh\w*|verring\w*|füg\w*|ergänz\w*|entfern\w*|ersetz\w*|verschieb\w*|setz\w*|dreh\w*|spiegel\w*|rund\w*|fase\w*|lösch\w*|statt|zusätzlich|außerdem|auch|noch|größer|kleiner|breiter|schmaler|höher|niedriger|dicker|dünner|länger|kürzer|mehr|weniger)\b/i;
const PART = /^(ein(e[nm]?)?\s+)?(zylindrisch\w*\s+|runde[rsn]?\s+|flache[rsn]?\s+|kleine[rsn]?\s+|große[rsn]?\s+)?(abstandshalter|abstandshülse|hülse|winkel|halter\w*|halterung|wandhalter\w*|kabelhalter|kabelclip|clip|gehäuse|box|kiste|deckel|rohrschelle|schelle|platte|montageplatte|adapter|haken|griff|knopf|ring|scheibe|unterlegscheibe|fuß|füße|stütze|klammer|bracket)\b/i;

export function looksLikeNewPart(text: string, model: ModelDoc | null): boolean {
  if (!model) return false;
  const t = text.trim();
  if (t.length < 8) return false;
  // Beginnt der Text mit „Erstelle …“, „Ich brauche …“ usw., ist es ein neues Teil, egal was danach kommt
  if (CREATE.test(t.slice(0, 40))) return true;
  if (CHANGE.test(t)) return false;
  // Bezug auf vorhandene Maße → Änderung
  const lower = t.toLowerCase();
  if (model.parameters.some((p) => p.label.length > 3 && lower.includes(p.label.toLowerCase()))) return false;
  return PART.test(t);
}
