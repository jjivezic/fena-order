import type { Currency } from './types';

/**
 * All monetary values in the system are integers in minor currency units
 * (pence / cents). No floating point arithmetic is ever applied to a balance -
 * percentages are converted to integers and rounded exactly once per line.
 */

/** Half-up rounding for positive numbers (matches how VAT is conventionally rounded). */
export function roundHalfUp(value: number): number {
  return Math.round(value);
}

/** Returns `percentage` percent of `amountMinor`, rounded half-up to a whole minor unit. */
export function percentageOfMinor(amountMinor: number, percentage: number): number {
  return roundHalfUp((amountMinor * percentage) / 100);
}

/**
 * Splits `totalMinor` across `weights` proportionally using the largest-remainder
 * method, so the returned parts always sum exactly to `totalMinor`
 * (never loses or invents a penny).
 */
export function allocateProportionally(totalMinor: number, weights: number[]): number[] {
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);

  if (totalMinor === 0 || weightSum === 0) {
    return weights.map(() => 0);
  }

  const exact = weights.map((weight) => (totalMinor * weight) / weightSum);
  const parts = exact.map((value) => Math.floor(value));
  let remainder = totalMinor - parts.reduce((sum, part) => sum + part, 0);

  const byRemainder = exact
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => (b.fraction - a.fraction) || (a.index - b.index));

  for (const entry of byRemainder) {
    if (remainder <= 0) break;
    parts[entry.index] = (parts[entry.index] ?? 0) + 1;
    remainder -= 1;
  }

  return parts;
}

/** Formats a minor-unit amount for display, e.g. 1299 GBP -> "12.99 GBP". */
export function formatMinor(amountMinor: number, currency: Currency): string {
  const sign = amountMinor < 0 ? '-' : '';
  const abs = Math.abs(amountMinor);
  const major = Math.floor(abs / 100);
  const minor = String(abs % 100).padStart(2, '0');
  return `${sign}${major}.${minor} ${currency}`;
}
