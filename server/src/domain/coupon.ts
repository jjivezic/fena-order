import type { Category } from './types';

export interface CouponLike {
  code: string;
  expired: boolean;
  discountPercentage: number;
  category: Category | null;
  usedAt?: Date | null;
}

export interface CouponCandidateLine {
  category: Category | null;
}

/**
 * A coupon can be attached to an order only if it has not expired and has not
 * already been redeemed. (Single-use is an assumption: the brief describes a
 * per-customer coupon list, not reusable campaign codes.)
 */
export function isCouponUsable(coupon: CouponLike): boolean {
  return !coupon.expired && coupon.usedAt == null;
}

/** A coupon with `category: null` applies to the whole basket. */
export function couponAppliesToCategory(coupon: CouponLike, category: Category | null): boolean {
  return coupon.category === null || coupon.category === category;
}

/**
 * Indices of the lines a coupon applies to. A category-scoped coupon only
 * discounts matching products; an unscoped coupon discounts everything.
 */
export function couponEligibleLineIndexes(
  coupon: CouponLike,
  lines: readonly CouponCandidateLine[],
): number[] {
  return lines.flatMap((line, index) =>
    couponAppliesToCategory(coupon, line.category) ? [index] : [],
  );
}
