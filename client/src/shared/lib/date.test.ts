import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatCountdown } from './date';

describe('formatCountdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-08T10:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('shows minutes and zero-padded seconds', () => {
    expect(formatCountdown('2026-12-08T10:09:05Z')).toBe('9m 05s');
  });

  it('shows expired once the target has passed', () => {
    expect(formatCountdown('2026-12-08T09:59:59Z')).toBe('expired');
    expect(formatCountdown('2026-12-08T10:00:00Z')).toBe('expired');
  });

  it('accepts an explicit now, so a render can depend on the clock value', () => {
    const tenSecondsLater = new Date('2026-12-08T10:00:10Z').getTime();
    expect(formatCountdown('2026-12-08T10:09:05Z', tenSecondsLater)).toBe('8m 55s');
  });
});
