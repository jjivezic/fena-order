/** Shared domain primitives. Kept independent from Prisma so the core stays pure/testable. */

/** ISO 3166-1 alpha-2 code; the set of supported countries lives in the `countries` table. */
export type Country = string;
export type Currency = 'GBP' | 'EUR';
export type Category = 'furniture' | 'electronics';
/** Order lifecycle (where the order is in the fulfilment process). */
export type OrderStatus = 'PENDING' | 'COMPLETED' | 'EXPIRED' | 'REFUNDED';

/** Payment state of the order (where the money is). */
export type PaymentStatus = 'UNPAID' | 'FAILED' | 'PAID' | 'EXPIRED' | 'REFUNDED';

export const SUPPORTED_CURRENCIES: readonly Currency[] = ['GBP', 'EUR'];
export const CATEGORIES: readonly Category[] = ['furniture', 'electronics'];
