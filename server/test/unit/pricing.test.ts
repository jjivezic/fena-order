import { describe, expect, it } from 'vitest';
import { allocateProportionally, percentageOfMinor } from '../../src/domain/money';
import { priceOrder } from '../../src/domain/pricing';

const lines = [
  { productId: 'chair', name: 'Chair', category: 'furniture' as const, unitPriceMinor: 15_900, quantity: 2 },
  { productId: 'headphones', name: 'Headphones', category: 'electronics' as const, unitPriceMinor: 12_900, quantity: 1 },
  { productId: 'mug', name: 'Mug', category: null, unitPriceMinor: 1_200, quantity: 3 },
];

describe('priceOrder', () => {
  it.each([
    { country: 'GB' as const, vatRateBp: 2000, currency: 'GBP' as const, vatMinor: 6_360 + 2_580 + 720 },
    { country: 'IE' as const, vatRateBp: 2300, currency: 'EUR' as const, vatMinor: 7_314 + 2_967 + 828 },
  ])('charges $country VAT per line and keeps the breakdown consistent', ({ country, vatRateBp, currency, vatMinor }) => {
    const quote = priceOrder({ lines, country, vatRateBp, currency });

    expect(quote.subtotalMinor).toBe(31_800 + 12_900 + 3_600);
    expect(quote.discountMinor).toBe(0);
    expect(quote.vatRateBp).toBe(vatRateBp);
    expect(quote.vatMinor).toBe(vatMinor);
    expect(quote.totalMinor).toBe(quote.subtotalMinor - quote.discountMinor + quote.vatMinor);

    // The per-line breakdown must add up to the total, or the invoice does not balance.
    expect(quote.lines.reduce((sum, line) => sum + line.lineTotalMinor, 0)).toBe(quote.totalMinor);
  });

  it('applies a category-scoped coupon only to matching lines', () => {
    const quote = priceOrder({
      lines,
      country: 'GB', vatRateBp: 2000,
      currency: 'GBP',
      coupon: { code: 'FURN20', expired: false, discountPercentage: 20, category: 'furniture' },
    });

    // 20% of the furniture-only subtotal (31,800)
    expect(quote.discountMinor).toBe(6_360);
    expect(quote.lines[0]?.lineDiscountMinor).toBe(6_360);
    expect(quote.lines[1]?.lineDiscountMinor).toBe(0);
    expect(quote.lines[2]?.lineDiscountMinor).toBe(0);

    // VAT is charged on the discounted base
    expect(quote.lines[0]?.lineVatMinor).toBe(5_088);
    expect(quote.totalMinor).toBe(quote.subtotalMinor - quote.discountMinor + quote.vatMinor);
  });

  it('applies a global coupon to the whole basket', () => {
    const quote = priceOrder({
      lines,
      country: 'GB', vatRateBp: 2000,
      currency: 'GBP',
      coupon: { code: 'WELCOME10', expired: false, discountPercentage: 10, category: null },
    });

    expect(quote.subtotalMinor).toBe(48_300);
    expect(quote.discountMinor).toBe(4_830);
    expect(quote.lines.reduce((sum, line) => sum + line.lineDiscountMinor, 0)).toBe(4_830);
  });

  it('rejects a coupon that matches no line', () => {
    expect(() =>
      priceOrder({
        lines: [{ productId: 'm', name: 'Mug', category: null, unitPriceMinor: 1_200, quantity: 1 }],
        country: 'GB', vatRateBp: 2000,
        currency: 'GBP',
        coupon: { code: 'FURN20', expired: false, discountPercentage: 20, category: 'furniture' },
      }),
    ).toThrowError(/does not apply/);
  });

  it('rejects invalid input', () => {
    const base = { country: 'GB' as const, vatRateBp: 2000, currency: 'GBP' as const };

    expect(() => priceOrder({ ...base, lines: [] })).toThrowError(/at least one line/);
    expect(() =>
      priceOrder({
        ...base,
        lines: [{ productId: 'a', name: 'A', category: null, unitPriceMinor: 100, quantity: 0 }],
      }),
    ).toThrowError(/positive integer/);
    expect(() =>
      priceOrder({
        ...base,
        lines,
        coupon: { code: 'BAD', expired: false, discountPercentage: 0, category: null },
      }),
    ).toThrowError(/invalid discount percentage/);
  });
});

describe('money helpers', () => {
  it('splits a total with largest remainder so the sum is exact', () => {
    expect(allocateProportionally(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocateProportionally(10, [0, 5, 5]).reduce((a, b) => a + b, 0)).toBe(10);
  });

  it('rounds percentages half-up', () => {
    expect(percentageOfMinor(333, 10)).toBe(33);
    expect(percentageOfMinor(335, 10)).toBe(34);
  });
});
