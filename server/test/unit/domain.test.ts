import { describe, expect, it } from 'vitest';
import {
  couponEligibleLineIndexes,
  couponAppliesToCategory,
  isCouponUsable,
} from '../../src/domain/coupon';
import { isPayable, isRefundable } from '../../src/domain/orderStatus';

describe('coupon rules', () => {
  const activeCoupon = {
    code: 'WELCOME10',
    expired: false,
    discountPercentage: 10,
    category: null as null,
  };

  it('accepts an active unused coupon', () => {
    expect(isCouponUsable(activeCoupon)).toBe(true);
  });

  it('rejects an expired coupon', () => {
    expect(isCouponUsable({ ...activeCoupon, expired: true })).toBe(false);
  });

  it('rejects an already used coupon', () => {
    expect(isCouponUsable({ ...activeCoupon, usedAt: new Date() })).toBe(false);
  });

  it('treats a category-less coupon as basket-wide', () => {
    expect(couponAppliesToCategory(activeCoupon, 'furniture')).toBe(true);
    expect(couponAppliesToCategory(activeCoupon, 'electronics')).toBe(true);
    expect(couponAppliesToCategory(activeCoupon, null)).toBe(true);
  });

  it('restricts a category coupon to that category', () => {
    const furnitureCoupon = { ...activeCoupon, category: 'furniture' as const };
    expect(couponAppliesToCategory(furnitureCoupon, 'furniture')).toBe(true);
    expect(couponAppliesToCategory(furnitureCoupon, 'electronics')).toBe(false);
    expect(couponAppliesToCategory(furnitureCoupon, null)).toBe(false);
  });

  it('returns the indexes of eligible lines only', () => {
    const furnitureCoupon = { ...activeCoupon, category: 'furniture' as const };
    const lines = [
      { category: 'furniture' as const },
      { category: 'electronics' as const },
      { category: null },
      { category: 'furniture' as const },
    ];

    expect(couponEligibleLineIndexes(furnitureCoupon, lines)).toEqual([0, 3]);
  });
});

describe('payability and refundability guards', () => {
  const inTenMinutes = new Date(Date.now() + 10 * 60_000);
  const anHourAgo = new Date(Date.now() - 60 * 60_000);

  it('allows payment while pending, unpaid or failed, and inside the window', () => {
    expect(isPayable('PENDING', 'UNPAID', inTenMinutes)).toBe(true);
    expect(isPayable('PENDING', 'FAILED', inTenMinutes)).toBe(true);
  });

  it('rejects payment after the deadline or in a terminal state', () => {
    expect(isPayable('PENDING', 'UNPAID', anHourAgo)).toBe(false);
    expect(isPayable('COMPLETED', 'PAID', inTenMinutes)).toBe(false);
    expect(isPayable('EXPIRED', 'EXPIRED', inTenMinutes)).toBe(false);
  });

  it('allows refunds only for completed, paid orders', () => {
    expect(isRefundable('COMPLETED', 'PAID')).toBe(true);
    expect(isRefundable('PENDING', 'UNPAID')).toBe(false);
    expect(isRefundable('COMPLETED', 'UNPAID')).toBe(false);
    expect(isRefundable('EXPIRED', 'EXPIRED')).toBe(false);
  });
});
