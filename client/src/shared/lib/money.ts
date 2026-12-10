import type { Currency } from '../types';

/** Mirrors the server formatting so both sides render money identically. */
export function formatMinor(amountMinor: number, currency: Currency): string {
  return `${formatAmount(amountMinor)} ${currency}`;
}

/**
 * The amount on its own, without the ISO code. For tables that state the currency
 * once (the order total) instead of repeating it in every numeric column.
 */
export function formatAmount(amountMinor: number): string {
  const sign = amountMinor < 0 ? '-' : '';
  const abs = Math.abs(amountMinor);
  const major = Math.floor(abs / 100);
  const minor = String(abs % 100).padStart(2, '0');
  return `${sign}${major}.${minor}`;
}

export function formatBp(rateBp: number): string {
  return `${(rateBp / 100).toFixed(1).replace(/\.0$/, '')}%`;
}

/** Gross price for display. VAT rate comes from the country reference data, never from a constant. */
export function addVat(netMinor: number, vatRateBp: number): number {
  return netMinor + Math.round((netMinor * vatRateBp) / 10_000);
}
