/**
 * Kleiner, sicherer Rechenausdruck-Parser (ohne eval).
 * Unterstützt: Zahlen (auch "0,5"), Bezeichner, + - * / ^ %, Klammern,
 * unäres Minus, Funktionen min, max, abs, sqrt, round, floor, ceil, sin, cos, tan (Grad)
 * und die Konstante pi.
 */

export type Expr =
  | { k: 'num'; v: number }
  | { k: 'id'; name: string }
  | { k: 'neg'; a: Expr }
  | { k: 'bin'; op: '+' | '-' | '*' | '/' | '^' | '%'; a: Expr; b: Expr }
  | { k: 'call'; fn: string; args: Expr[] };

export class ExprError extends Error {}

const FUNCS: Record<string, { min: number; max: number; f: (...a: number[]) => number }> = {
  min: { min: 1, max: 16, f: Math.min },
  max: { min: 1, max: 16, f: Math.max },
  abs: { min: 1, max: 1, f: Math.abs },
  sqrt: { min: 1, max: 1, f: Math.sqrt },
  round: { min: 1, max: 1, f: Math.round },
  floor: { min: 1, max: 1, f: Math.floor },
  ceil: { min: 1, max: 1, f: Math.ceil },
  sin: { min: 1, max: 1, f: (d) => Math.sin((d * Math.PI) / 180) },
  cos: { min: 1, max: 1, f: (d) => Math.cos((d * Math.PI) / 180) },
  tan: { min: 1, max: 1, f: (d) => Math.tan((d * Math.PI) / 180) },
};
const CONSTS: Record<string, number> = { pi: Math.PI };

export const IDENT_RE = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
export const RESERVED = new Set([...Object.keys(FUNCS), ...Object.keys(CONSTS)]);

type Tok = { t: 'num'; v: number } | { t: 'id'; v: string } | { t: 'op'; v: string };

function tokenize(src: string): Tok[] {
  if (src.length > 500) throw new ExprError('Ausdruck ist zu lang (max. 500 Zeichen)');
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === ' ' || c === '\t') { i++; continue; }
    const num = /^(\d+([.,]\d+)?|[.,]\d+)/.exec(src.slice(i));
    if (num) { out.push({ t: 'num', v: Number(num[0].replace(',', '.')) }); i += num[0].length; continue; }
    const id = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i));
    if (id) { out.push({ t: 'id', v: id[0] }); i += id[0].length; continue; }
    if ('+-*/^%(),'.includes(c)) { out.push({ t: 'op', v: c }); i++; continue; }
    throw new ExprError(`Unerwartetes Zeichen "${c}" in "${src}"`);
  }
  return out;
}

export function parseExpr(src: string): Expr {
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p];
  const isOp = (v: string) => peek()?.t === 'op' && peek()!.v === v;
  const expect = (v: string) => {
    if (!isOp(v)) throw new ExprError(`"${v}" erwartet in "${src}"`);
    p++;
  };
  function sum(): Expr {
    let a = prod();
    while (isOp('+') || isOp('-')) { const op = toks[p++].v as '+' | '-'; a = { k: 'bin', op, a, b: prod() }; }
    return a;
  }
  function prod(): Expr {
    let a = unary();
    while (isOp('*') || isOp('/') || isOp('%')) { const op = toks[p++].v as '*' | '/' | '%'; a = { k: 'bin', op, a, b: unary() }; }
    return a;
  }
  function unary(): Expr {
    if (isOp('-')) { p++; return { k: 'neg', a: unary() }; }
    if (isOp('+')) { p++; return unary(); }
    return power();
  }
  function power(): Expr {
    const a = atom();
    if (isOp('^')) { p++; return { k: 'bin', op: '^', a, b: unary() }; }
    return a;
  }
  function atom(): Expr {
    const t = peek();
    if (!t) throw new ExprError(`Ausdruck endet unerwartet: "${src}"`);
    if (t.t === 'num') { p++; return { k: 'num', v: t.v }; }
    if (t.t === 'id') {
      p++;
      if (isOp('(')) {
        p++;
        const fn = FUNCS[t.v];
        if (!fn) throw new ExprError(`Unbekannte Funktion "${t.v}"`);
        const args: Expr[] = [];
        if (!isOp(')')) { args.push(sum()); while (isOp(',')) { p++; args.push(sum()); } }
        expect(')');
        if (args.length < fn.min || args.length > fn.max) throw new ExprError(`Falsche Argumentanzahl für ${t.v}()`);
        return { k: 'call', fn: t.v, args };
      }
      if (t.v in CONSTS) return { k: 'num', v: CONSTS[t.v] };
      return { k: 'id', name: t.v };
    }
    if (t.v === '(') { p++; const e = sum(); expect(')'); return e; }
    throw new ExprError(`Unerwartetes "${t.v}" in "${src}"`);
  }
  const e = sum();
  if (p !== toks.length) throw new ExprError(`Unerwarteter Rest in "${src}"`);
  return e;
}

export function exprIdents(e: Expr, out = new Set<string>()): Set<string> {
  switch (e.k) {
    case 'id': out.add(e.name); break;
    case 'neg': exprIdents(e.a, out); break;
    case 'bin': exprIdents(e.a, out); exprIdents(e.b, out); break;
    case 'call': e.args.forEach((a) => exprIdents(a, out)); break;
  }
  return out;
}

export function evalExpr(e: Expr, scope: Record<string, number>): number {
  switch (e.k) {
    case 'num': return e.v;
    case 'id': {
      if (!Object.prototype.hasOwnProperty.call(scope, e.name)) throw new ExprError(`Unbekannter Parameter "${e.name}"`);
      return scope[e.name];
    }
    case 'neg': return -evalExpr(e.a, scope);
    case 'bin': {
      const a = evalExpr(e.a, scope), b = evalExpr(e.b, scope);
      switch (e.op) {
        case '+': return a + b;
        case '-': return a - b;
        case '*': return a * b;
        case '/': if (b === 0) throw new ExprError('Division durch null'); return a / b;
        case '%': if (b === 0) throw new ExprError('Division durch null'); return a % b;
        case '^': return Math.pow(a, b);
      }
    }
    // eslint-disable-next-line no-fallthrough
    case 'call': return FUNCS[e.fn].f(...e.args.map((a) => evalExpr(a, scope)));
  }
}

/** Wert ist Zahl oder Ausdruck-String. */
export type Value = number | string;

export function evalValue(v: Value, scope: Record<string, number>, cache?: Map<string, Expr>): number {
  if (typeof v === 'number') return v;
  let e = cache?.get(v);
  if (!e) { e = parseExpr(v); cache?.set(v, e); }
  const r = evalExpr(e, scope);
  if (!Number.isFinite(r)) throw new ExprError(`Ausdruck "${v}" ergibt keinen gültigen Zahlenwert`);
  return r;
}

/** Deutsche Dezimaleingabe parsen: "0,5", "12.5", " 3 ". Gibt NaN bei ungültiger Eingabe. */
export function parseGermanNumber(s: string): number {
  const t = s.trim().replace(/\s/g, '');
  if (!/^[-+]?(\d+([.,]\d*)?|[.,]\d+)$/.test(t)) return NaN;
  return Number(t.replace(',', '.'));
}

/**
 * Eingabe im Maßfeld (UX-060): Zahl mit Komma oder Punkt, oder ein Rechenausdruck mit + − * / und Klammern
 * („50+2*0,5“ → 51). Bezeichner und Funktionen sind hier nicht erlaubt. NaN, wenn ungültig.
 */
export function parseInputNumber(s: string): number {
  const n = parseGermanNumber(s);
  if (!Number.isNaN(n)) return n;
  const t = s.trim().replace(/\s/g, '').replace(/−/g, '-').replace(/×/g, '*').replace(/:/g, '/');
  if (!/^[-+*/().,\d]+$/.test(t) || !/\d/.test(t)) return NaN;
  try { const r = evalExpr(parseExpr(t.replace(/,/g, '.')), {}); return Number.isFinite(r) ? r : NaN; } catch { return NaN; }
}
export const isExpression = (s: string) => Number.isNaN(parseGermanNumber(s)) && !Number.isNaN(parseInputNumber(s));

export function formatGermanNumber(n: number, maxDigits = 2): string {
  return n.toLocaleString('de-DE', { maximumFractionDigits: maxDigits, useGrouping: false });
}
