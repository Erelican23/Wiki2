import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Begriffe vereinheitlichen (UX-052): siehe docs/glossar.md. Sichtbare Texte nennen das Dokument nur „Bauteil“.
const BANNED = /\b(Projekt\w*|Dokument\w*)\b/;
const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(d, e.name)) : /\.tsx?$/.test(e.name) ? [join(d, e.name)] : []));

describe('Glossar', () => {
  it('Oberflächentexte verwenden weder „Projekt“ noch „Dokument“', () => {
    const hits: string[] = [];
    for (const f of files('src/ui')) {
      const src = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
      // Zeichenketten und JSX-Text
      for (const m of src.matchAll(/'([^'\n]*)'|`([^`]*)`|>([^<>{}\n]+)</g)) {
        const t = m[1] ?? m[2] ?? m[3] ?? '';
        if (BANNED.test(t) && !/data-testid|project-menu|localStorage|ms\.|dk\./.test(t)) hits.push(`${f}: ${t.trim().slice(0, 60)}`);
      }
    }
    expect(hits).toEqual([]);
  });
});
