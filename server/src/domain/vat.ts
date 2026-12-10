/**
 * VAT rates are reference data (the `countries` table), not code. Rates are
 * expressed in basis points (1/100th of a percent) to keep the maths integer-only.
 */

/** VAT for a VAT-exclusive base amount, rounded half-up to a whole minor unit. */
export function vatForMinor(baseMinor: number, rateBp: number): number {
  return Math.round((baseMinor * rateBp) / 10_000);
}
