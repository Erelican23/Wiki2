import { describe, expect, it } from 'vitest';
import { defaultBounds, restoreBounds } from '../electron/windowState';

describe('Fenstergröße (UX-021)', () => {
  it('1536 × 824 Arbeitsbereich (1080p bei 125 %): Fenster vollständig sichtbar und zentriert', () => {
    const b = defaultBounds({ x: 0, y: 0, width: 1536, height: 824 });
    expect(b.width).toBe(1382); expect(b.height).toBe(742);
    expect(b.x).toBeGreaterThanOrEqual(0); expect(b.y + b.height).toBeLessThanOrEqual(824);
  });
  it('großer Monitor: 1440 × 900', () => {
    expect(defaultBounds({ x: 0, y: 0, width: 2560, height: 1400 })).toMatchObject({ width: 1440, height: 900 });
  });
  it('gespeicherte Position auf abgestecktem Monitor wird verworfen', () => {
    expect(restoreBounds({ x: 2000, y: 100, width: 1200, height: 800 }, [{ x: 0, y: 0, width: 1536, height: 824 }])).toBeNull();
  });
  it('teilweise herausragendes Fenster wird eingepasst', () => {
    expect(restoreBounds({ x: 600, y: 100, width: 1200, height: 800 }, [{ x: 0, y: 0, width: 1536, height: 824 }])).toEqual({ x: 336, y: 24, width: 1200, height: 800 });
  });
});
