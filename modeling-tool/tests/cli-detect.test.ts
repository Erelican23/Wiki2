import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compareVersions, desktopAppCli, detectCli } from '../server/cli-detect';

describe('CLI-Erkennung', () => {
  it('sortiert Versionen numerisch', () => {
    expect(['2.1.9', '2.1.335', '2.0.99'].sort(compareVersions)).toEqual(['2.0.99', '2.1.9', '2.1.335']);
  });
  it('findet die neueste CLI der Desktop-App', () => {
    const appData = mkdtempSync(join(tmpdir(), 'appdata-'));
    const exe = process.platform === 'win32' ? 'claude.exe' : 'claude';
    for (const [v, h] of [['2.1.9', 'aaa'], ['2.1.335', 'b4d854'], ['2.1.40', 'ccc']]) {
      mkdirSync(join(appData, 'Claude', 'claude-code', v, h), { recursive: true });
      writeFileSync(join(appData, 'Claude', 'claude-code', v, h, exe), '');
    }
    mkdirSync(join(appData, 'Claude', 'claude-code', '9.9.9'), { recursive: true }); // leerer Ordner wird übersprungen
    expect(desktopAppCli(appData)).toBe(join(appData, 'Claude', 'claude-code', '2.1.335', 'b4d854', exe));
    expect(desktopAppCli(join(appData, 'nichts'))).toBeNull();
  });
  it('Einstellung schlägt Umgebung', () => {
    expect(detectCli('C:\\\\x\\\\claude.exe')).toEqual({ path: 'C:\\\\x\\\\claude.exe', source: 'einstellung' });
  });
});
