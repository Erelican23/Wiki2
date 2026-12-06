import { describe, expect, it } from 'vitest';
import { createServer } from 'node:net';
import { startServer } from '../server/app';

describe('startServer', () => {
  it('lehnt einen belegten Port ab, damit die Desktop-App auf einen freien ausweichen kann', async () => {
    const blocker = createServer();
    await new Promise<void>((r) => blocker.listen(0, '127.0.0.1', () => r()));
    const port = (blocker.address() as { port: number }).port;
    try {
      await expect(startServer(port)).rejects.toThrow();
      const other = await startServer(0);
      expect(other).toBeGreaterThan(0);
      expect(other).not.toBe(port);
    } finally { blocker.close(); }
  });
});
