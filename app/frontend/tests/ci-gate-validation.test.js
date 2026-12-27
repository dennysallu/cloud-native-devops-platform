import { describe, it, expect } from 'vitest';

describe('CI dependency gate validation', () => {
  it('intentionally fails to verify Docker build gating', () => {
    expect(true).toBe(false);
  });
});
