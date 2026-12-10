import type { Db } from '../db/prisma';

export type ExpireOrderResult = 'EXPIRED' | 'SKIPPED';

/**
 * Transitions a still-unpaid order to EXPIRED.
 *
 * Idempotent by construction: the `WHERE status = 'PENDING' AND expiresAt <= now`
 * guard means a duplicate, late or incorrectly scheduled job is a no-op once the
 * order is paid, already expired, or not actually due yet. The customer counter and
 * the stock release happen in the same transaction.
 */
export async function expireOrder(db: Db, orderId: string): Promise<ExpireOrderResult> {
  return db.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: { id: orderId, status: 'PENDING', expiresAt: { lte: new Date() } },
      data: { status: 'EXPIRED', paymentStatus: 'EXPIRED' },
    });

    if (claimed.count === 0) {
      return 'SKIPPED' as const;
    }

    const order = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { items: true },
    });

    // The customer data structure tracks abandoned orders - keep it accurate.
    await tx.customer.update({
      where: { id: order.customerId },
      data: { abandonedOrdersCount: { increment: 1 } },
    });

    // Release the stock that was reserved when the order was created. Restock in a
    // stable order (by product id) so parallel expiries cannot deadlock on row locks.
    const items = [...order.items].sort((a, b) => a.productId.localeCompare(b.productId));

    for (const item of items) {
      await tx.product.update({
        where: { id: item.productId },
        data: { inStock: { increment: item.quantity } },
      });
    }

    // An order that was never paid cannot have consumed its coupon, so hand it back.
    // The coupon row is taken last, after the product rows - the same lock order as
    // `createOrder` - so the two paths cannot deadlock.
    if (order.couponCode) {
      await tx.discountCoupon.updateMany({
        where: { customerId: order.customerId, code: order.couponCode },
        data: { usedAt: null },
      });
    }

    return 'EXPIRED' as const;
  });
}
