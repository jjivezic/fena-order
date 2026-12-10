import type { OrderStatus, PaymentStatus } from './types';

/**
 * Two independent lifecycles, because the brief asks for "order and payment
 * statuses" as separate things.
 *
 * Order lifecycle:
 *
 *   PENDING --payment--> COMPLETED --refund--> REFUNDED
 *      |
 *      +--10 minutes without payment--> EXPIRED
 *
 * Payment state:
 *
 *   UNPAID --decline--> FAILED --retry--> PAID
 *     |                  |
 *     +------------------+--10 minutes--> EXPIRED
 *                        |
 *   PAID --refund--> REFUNDED
 *
 * A failed charge does not end the order: the customer may retry until the
 * 10 minute window closes.
 *
 * The diagram is documentation, not a table to validate against: every state
 * change is a conditional `UPDATE ... WHERE status = <expected>` inside the
 * transaction that performs its side effects (`payOrder`, `refundOrder`,
 * `expireOrder`). The guard therefore sits next to the data it protects and two
 * concurrent requests can never both win, which a separate transition table
 * checked before the write could not guarantee.
 */

/** Payment is allowed while the order is pending, not yet paid, and inside the window. */
export function isPayable(
  status: OrderStatus,
  paymentStatus: PaymentStatus,
  expiresAt: Date,
  now: Date = new Date(),
): boolean {
  const unpaid = paymentStatus === 'UNPAID' || paymentStatus === 'FAILED';
  return status === 'PENDING' && unpaid && now < expiresAt;
}

/** Only a fully paid, completed order can be refunded. */
export function isRefundable(status: OrderStatus, paymentStatus: PaymentStatus): boolean {
  return status === 'COMPLETED' && paymentStatus === 'PAID';
}
