import { couponEligibleLineIndexes, type CouponLike } from './coupon';
import { UnprocessableError, ValidationError } from './errors';
import { allocateProportionally, percentageOfMinor } from './money';
import type { Category, Country, Currency } from './types';
import { vatForMinor } from './vat';

export interface PricingLineInput {
  productId: string;
  name: string;
  category: Category | null;
  /** VAT-exclusive unit price in the order currency, in minor units. */
  unitPriceMinor: number;
  quantity: number;
}

export interface PricedLine extends PricingLineInput {
  lineSubtotalMinor: number;
  lineDiscountMinor: number;
  vatRateBp: number;
  lineVatMinor: number;
  lineTotalMinor: number;
}

export interface PriceOrderInput {
  lines: readonly PricingLineInput[];
  country: Country;
  /** Standard VAT rate of the delivery country, in basis points. Loaded from the countries table. */
  vatRateBp: number;
  currency: Currency;
  coupon?: CouponLike | null;
}

export interface Quote {
  currency: Currency;
  country: Country;
  vatRateBp: number;
  couponCode: string | null;
  discountPercentage: number | null;
  lines: PricedLine[];
  subtotalMinor: number;
  discountMinor: number;
  vatMinor: number;
  totalMinor: number;
}

function assertValidLine(line: PricingLineInput): void {
  if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
    throw new ValidationError(`Quantity for product ${line.productId} must be a positive integer`);
  }
  if (!Number.isInteger(line.unitPriceMinor) || line.unitPriceMinor < 0) {
    throw new ValidationError(`Unit price for product ${line.productId} must be a non-negative integer`);
  }
}

function assertValidCoupon(coupon: CouponLike): void {
  if (
    !Number.isFinite(coupon.discountPercentage) ||
    coupon.discountPercentage <= 0 ||
    coupon.discountPercentage > 100
  ) {
    throw new UnprocessableError(
      'COUPON_INVALID',
      `Coupon ${coupon.code} has an invalid discount percentage`,
    );
  }
}

/**
 * Pure pricing pipeline:
 *   1. line subtotal  = unit price x quantity
 *   2. basket discount = percentage of the eligible subtotal (single coupon)
 *   3. discount is allocated back to the eligible lines (largest remainder)
 *   4. VAT is calculated per line on the discounted base, then summed
 *
 * Invariant: total = subtotal - discount + vat, exactly, in minor units.
 */
export function priceOrder(input: PriceOrderInput): Quote {
  if (input.lines.length === 0) {
    throw new ValidationError('An order must contain at least one line');
  }

  input.lines.forEach(assertValidLine);

  const { vatRateBp } = input;
  if (!Number.isInteger(vatRateBp) || vatRateBp < 0) {
    throw new ValidationError('VAT rate must be a non-negative integer (basis points)');
  }
  const coupon = input.coupon ?? null;

  if (coupon) {
    assertValidCoupon(coupon);
  }

  const subtotals = input.lines.map((line) => line.unitPriceMinor * line.quantity);
  const subtotalMinor = subtotals.reduce((sum, value) => sum + value, 0);

  // Computed once: the same indexes drive the applicability check and the discount base.
  const eligibleIndexes = coupon ? couponEligibleLineIndexes(coupon, input.lines) : [];

  if (coupon && eligibleIndexes.length === 0) {
    throw new UnprocessableError(
      'COUPON_NOT_APPLICABLE',
      `Coupon ${coupon.code} does not apply to any product in this order`,
    );
  }
  const eligibleSet = new Set(eligibleIndexes);
  const eligibleSubtotal = eligibleIndexes.reduce(
    (sum, index) => sum + (subtotals[index] ?? 0),
    0,
  );

  const discountMinor = coupon ? percentageOfMinor(eligibleSubtotal, coupon.discountPercentage) : 0;

  // Weights are zero for ineligible lines, so they receive no discount.
  const discountAllocations = allocateProportionally(
    discountMinor,
    subtotals.map((subtotal, index) => (eligibleSet.has(index) ? subtotal : 0)),
  );

  const lines: PricedLine[] = input.lines.map((line, index) => {
    const lineSubtotalMinor = subtotals[index] ?? 0;
    const lineDiscountMinor = discountAllocations[index] ?? 0;
    const taxableBaseMinor = lineSubtotalMinor - lineDiscountMinor;
    const lineVatMinor = vatForMinor(taxableBaseMinor, vatRateBp);

    return {
      ...line,
      lineSubtotalMinor,
      lineDiscountMinor,
      vatRateBp,
      lineVatMinor,
      lineTotalMinor: taxableBaseMinor + lineVatMinor,
    };
  });

  const vatMinor = lines.reduce((sum, line) => sum + line.lineVatMinor, 0);
  const totalMinor = subtotalMinor - discountMinor + vatMinor;

  const allocatedDiscount = lines.reduce((sum, line) => sum + line.lineDiscountMinor, 0);
  if (allocatedDiscount !== discountMinor) {
    throw new Error(
      `Discount allocation mismatch: expected ${discountMinor}, allocated ${allocatedDiscount}`,
    );
  }

  return {
    currency: input.currency,
    country: input.country,
    vatRateBp,
    couponCode: coupon?.code ?? null,
    discountPercentage: coupon?.discountPercentage ?? null,
    lines,
    subtotalMinor,
    discountMinor,
    vatMinor,
    totalMinor,
  };
}
