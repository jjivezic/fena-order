/**
 * This module owns money movement for an order: the simulated charge and the
 * full refund. Both write `PaymentAttempt` rows, so they change together.
 */
import type { AppContext } from '../../context';
import { ConflictError, NotFoundError, PaymentFailedError } from '../../domain/errors';
import { isPayable, isRefundable } from '../../domain/orderStatus';
import { logger } from '../../lib/logger';
import { orderInclude, toOrderDto, type OrderDto } from '../orders/orders.dto';
import type { PaymentResult } from './payments.dto';

export interface PaymentInput {
  outcome: 'SUCCESS' | 'FAILURE';
  idempotencyKey?: string | null;
}

/**
 * Simulated payment. No provider is called: the caller states the outcome.
 *
 * Concurrency/idempotency:
 * - `idempotencyKey` replays the stored result instead of charging twice.
 * - the transition is a conditional UPDATE, so two concurrent successful
 *   payments can never both win.
 * - a declined attempt sets `paymentStatus = FAILED` but leaves the order
 *   PENDING, so the customer can retry until the window closes.
 * - the notification and the counter update happen in the same transaction as
 *   the status change (transactional outbox), the queue send happens afterwards.
 */
export async function payOrder(
  ctx: AppContext,
  orderId: string,
  input: PaymentInput,
): Promise<PaymentResult> {
  const order = await ctx.db.order.findUnique({
    where: { id: orderId },
    include: orderInclude,
  });

  if (!order) {
    throw new NotFoundError('ORDER_NOT_FOUND', `Order ${orderId} does not exist`);
  }

  if (input.idempotencyKey) {
    const existing = await ctx.db.paymentAttempt.findFirst({
      where: { orderId, idempotencyKey: input.idempotencyKey },
    });

    if (existing) {
      const current = await ctx.db.order.findUniqueOrThrow({
        where: { id: orderId },
        include: orderInclude,
      });

      return {
        replay: true,
        outcome: existing.outcome,
        order: toOrderDto(current),
      };
    }
  }

  if (!isPayable(order.status, order.paymentStatus, order.expiresAt)) {
    if (order.status === 'PENDING' && order.expiresAt.getTime() <= Date.now()) {
      // The sweeper may not have run yet - never accept a payment after the deadline.
      throw new ConflictError('ORDER_EXPIRED', 'The payment window for this order has expired');
    }

    throw new ConflictError(
      'ORDER_NOT_PAYABLE',
      `Order is ${order.status} with payment ${order.paymentStatus} and cannot be paid`,
    );
  }

  if (input.outcome === 'FAILURE') {
    const attempt = await ctx.db.$transaction(async (tx) => {
      // Record the aggregate payment state on the order (UNPAID/FAILED -> FAILED).
      // `expiresAt` mirrors the success branch: a decline after the deadline must not
      // be recorded as a valid attempt.
      const marked = await tx.order.updateMany({
        where: {
          id: orderId,
          status: 'PENDING',
          paymentStatus: { in: ['UNPAID', 'FAILED'] },
          expiresAt: { gt: new Date() },
        },
        data: { paymentStatus: 'FAILED' },
      });

      if (marked.count === 0) {
        throw new ConflictError('ORDER_NOT_PAYABLE', 'Order can no longer be paid');
      }

      return tx.paymentAttempt.create({
        data: {
          orderId,
          type: 'CHARGE',
          outcome: 'FAILURE',
          idempotencyKey: input.idempotencyKey ?? null,
          failureReason: 'Simulated declined payment',
        },
      });
    });

    throw new PaymentFailedError('The payment was declined', {
      orderId,
      attemptId: attempt.id,
    });
  }

  const notificationId = await ctx.db.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: {
        id: orderId,
        status: 'PENDING',
        paymentStatus: { in: ['UNPAID', 'FAILED'] },
        expiresAt: { gt: new Date() },
      },
      data: { status: 'COMPLETED', paymentStatus: 'PAID', paidAt: new Date() },
    });

    if (claimed.count === 0) {
      throw new ConflictError('ORDER_NOT_PAYABLE', 'Order can no longer be paid');
    }

    await tx.customer.update({
      where: { id: order.customerId },
      data: { completedOrdersCount: { increment: 1 } },
    });

    await tx.paymentAttempt.create({
      data: {
        orderId,
        type: 'CHARGE',
        outcome: 'SUCCESS',
        idempotencyKey: input.idempotencyKey ?? null,
      },
    });

    const notification = await tx.notification.create({
      data: { orderId, type: 'ORDER_CONFIRMATION' },
    });

    return notification.id;
  });

  // Email delivery must not delay or affect the payment response.
  try {
    await ctx.queue.enqueueNotification(notificationId);
  } catch (error) {
    logger.error(
      { err: error, notificationId },
      'failed to enqueue confirmation email; sweeper will recover',
    );
  }

  const updated = await ctx.db.order.findUniqueOrThrow({
    where: { id: orderId },
    include: orderInclude,
  });

  return { replay: false, outcome: 'SUCCESS', order: toOrderDto(updated) };
}

/**
 * Simulated full refund. Only completed orders with a captured payment can be
 * refunded (partial refunds are out of scope). Stock is returned to inventory
 * because a full refund implies the goods come back.
 */
export async function refundOrder(ctx: AppContext, orderId: string): Promise<OrderDto> {
  const order = await ctx.db.order.findUnique({
    where: { id: orderId },
    include: orderInclude,
  });

  if (!order) {
    throw new NotFoundError('ORDER_NOT_FOUND', `Order ${orderId} does not exist`);
  }

  if (!isRefundable(order.status, order.paymentStatus)) {
    throw new ConflictError(
      'ORDER_NOT_REFUNDABLE',
      `Order is ${order.status} with payment ${order.paymentStatus}; only paid, completed orders can be refunded`,
    );
  }

  const refunded = await ctx.db.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: { id: orderId, status: 'COMPLETED', paymentStatus: 'PAID' },
      data: { status: 'REFUNDED', paymentStatus: 'REFUNDED', refundedAt: new Date() },
    });

    if (claimed.count === 0) {
      throw new ConflictError('ORDER_NOT_REFUNDABLE', 'Order is no longer refundable');
    }

    // Keep the money-movement history complete: a REFUND row alongside the CHARGE.
    await tx.paymentAttempt.create({
      data: {
        orderId,
        type: 'REFUND',
        outcome: 'SUCCESS',
      },
    });

    // Restock in a stable order (by product id) so parallel refunds cannot deadlock.
    const items = [...order.items].sort((a, b) => a.productId.localeCompare(b.productId));

    for (const item of items) {
      await tx.product.update({
        where: { id: item.productId },
        data: { inStock: { increment: item.quantity } },
      });
    }

    return tx.order.findUniqueOrThrow({
      where: { id: orderId },
      include: orderInclude,
    });
  });

  return toOrderDto(refunded);
}
