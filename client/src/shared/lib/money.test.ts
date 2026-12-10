import { describe, expect, it } from 'vitest';
import { addVat, formatAmount, formatBp, formatMinor } from './money';

describe('formatMinor', () => {
  it('formats minor units in the order currency', () => {
    expect(formatMinor(12_900, 'GBP')).toBe('129.00 GBP');
    expect(formatMinor(12_900, 'EUR')).toBe('129.00 EUR');
  });

  it('formats zero', () => {
    expect(formatMinor(0, 'GBP')).toBe('0.00 GBP');
  });
});

describe('formatAmount', () => {
  it('formats minor units without the currency code', () => {
    expect(formatAmount(12_900)).toBe('129.00');
    expect(formatAmount(5)).toBe('0.05');
    expect(formatAmount(0)).toBe('0.00');
    expect(formatAmount(-3_435)).toBe('-34.35');
  });
});

describe('formatBp', () => {
  it('renders basis points as a percentage without trailing .0', () => {
    expect(formatBp(2000)).toBe('20%');
    expect(formatBp(2350)).toBe('23.5%');
  });
});

describe('addVat', () => {
  it('adds the rate given by the country reference data', () => {
    expect(addVat(10_000, 2000)).toBe(12_000);
    expect(addVat(10_000, 2300)).toBe(12_300);
  });

  it('rounds half up to a whole minor unit (matches the server)', () => {
    expect(addVat(1, 2000)).toBe(1); // 0.2 -> 0
    expect(addVat(5, 1000)).toBe(6); // 0.5 -> 1
  });
});
