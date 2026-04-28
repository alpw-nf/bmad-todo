import { describe, it, expect, beforeEach, vi } from 'vitest';

describe('getHealth (uninitialized)', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('throws "Database not initialized" when called before initDb()', async () => {
    const { getHealth } = await import('./db.ts');
    expect(() => getHealth()).toThrow('Database not initialized — call initDb() first');
  });
});
