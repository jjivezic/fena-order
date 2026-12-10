import type { Db } from '../db/prisma';
import type { Currency } from '../domain/types';
import type { Mailer } from '../mail/mailer';
import {
  buildOrderConfirmationEmail,
  type ConfirmationOrderView,
} from '../mail/templates';

export type NotificationResult = 'SENT' | 'FAILED' | 'SKIPPED';

function toErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

/**
 * Performs a single delivery attempt for a notification.
 *
 * - SKIPPED  : notification no longer exists or is not QUEUED (already handled)
 * - SENT     : the mailer accepted the message; notification marked SENT
 * - FAILED   : final attempt exhausted; row stays in the table as a dead letter
 * - throws   : transient failure - the queue retries with exponential backoff
 *
 * The notification row is the durable record, so a crash between "sent" and
 * "status updated" only ever causes a duplicate email, never a lost one.
 */
export async function processNotification(
  db: Db,
  mailer: Mailer,
  notificationId: string,
  maxAttempts: number,
): Promise<NotificationResult> {
  const notification = await db.notification.findUnique({
    where: { id: notificationId },
    include: { order: { include: { items: true, customer: true } } },
  });

  if (!notification || notification.status !== 'QUEUED') {
    return 'SKIPPED';
  }

  const { order } = notification;
  const view: ConfirmationOrderView = {
    number: order.number,
    currency: order.currency as Currency,
    deliveryCountry: order.deliveryCountry,
    customerName: order.customer.name,
    email: order.email,
    couponCode: order.couponCode,
    discountPercentage: order.discountPercentage,
    vatRateBp: order.vatRateBp,
    subtotalMinor: order.subtotalMinor,
    discountMinor: order.discountMinor,
    vatMinor: order.vatMinor,
    totalMinor: order.totalMinor,
    items: order.items.map((item) => ({
      name: item.name,
      quantity: item.quantity,
      unitPriceMinor: item.unitPriceMinor,
      lineDiscountMinor: item.lineDiscountMinor,
      lineVatMinor: item.lineVatMinor,
      lineTotalMinor: item.lineTotalMinor,
    })),
  };

  try {
    await mailer.send(buildOrderConfirmationEmail(view));

    await db.notification.update({
      where: { id: notification.id },
      data: {
        status: 'SENT',
        sentAt: new Date(),
        attempts: { increment: 1 },
        lastError: null,
      },
    });

    return 'SENT';
  } catch (error) {
    const attempts = notification.attempts + 1;
    const exhausted = attempts >= maxAttempts;

    await db.notification.update({
      where: { id: notification.id },
      data: {
        // Dead letters keep their row (and the order) so nothing is silently lost.
        status: exhausted ? 'FAILED' : 'QUEUED',
        attempts,
        lastError: toErrorMessage(error),
      },
    });

    if (exhausted) {
      return 'FAILED';
    }

    // Rethrow so the queue schedules the next attempt with backoff.
    throw error;
  }
}
