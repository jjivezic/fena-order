import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { AppContext } from '../../src/context';
import { prisma } from '../../src/db/prisma';
import { expireOrder } from '../../src/jobs/expireOrder';
import { processNotification } from '../../src/jobs/processNotification';
import { requeueLostNotifications, sweepExpiredOrders } from '../../src/jobs/sweep';
import { createOrder } from '../../src/modules/orders/orders.service';
import { payOrder } from '../../src/modules/payments/payments.service';
import {
  FakeMailer,
  FakeQueue,
  seedCatalog,
  truncateAll,
  type SeededCatalog,
} from '../helpers';

let queue: FakeQueue;
let mailer: FakeMailer;
let ctx: AppContext;
let catalog: SeededCatalog;

beforeEach(async () => {
  await truncateAll();
  catalog = await seedCatalog();
  queue = new FakeQueue();
  mailer = new FakeMailer();
  ctx = { db: prisma, queue, mailer };
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function createPendingOrder(quantity = 2): Promise<string> {
  const order = await createOrder(ctx, {
    email: 'gb@example.com',
    items: [{ productId: catalog.chairId, quantity }],
  });
  return order.id;
}

async function createPaidOrder(quantity = 1): Promise<string> {
  const orderId = await createPendingOrder(quantity);
  await payOrder(ctx, orderId, { outcome: 'SUCCESS' });
  return orderId;
}

async function onlyNotificationId(orderId: string): Promise<string> {
  const notification = await prisma.notification.findFirstOrThrow({ where: { orderId } });
  return notification.id;
}

/** Brings `expiresAt` into the past so an expiry job is due now. */
async function moveDeadlineIntoThePast(orderId: string): Promise<void> {
  await prisma.order.update({
    where: { id: orderId },
    data: { expiresAt: new Date(Date.now() - 60_000) },
  });
}

describe('order expiry', () => {
  it('expires an unpaid order, counts it as abandoned and releases stock', async () => {
    const orderId = await createPendingOrder(2);
    await moveDeadlineIntoThePast(orderId);

    const result = await expireOrder(prisma, orderId);
    expect(result).toBe('EXPIRED');

    const order = await prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { customer: true },
    });
    expect(order.status).toBe('EXPIRED');
    expect(order.paymentStatus).toBe('EXPIRED');
    expect(order.customer.abandonedOrdersCount).toBe(1);

    const product = await prisma.product.findUniqueOrThrow({ where: { id: catalog.chairId } });
    expect(product.inStock).toBe(5);
  });

  it('is idempotent when the job runs twice', async () => {
    const orderId = await createPendingOrder(2);
    await moveDeadlineIntoThePast(orderId);

    expect(await expireOrder(prisma, orderId)).toBe('EXPIRED');
    expect(await expireOrder(prisma, orderId)).toBe('SKIPPED');

    const customer = await prisma.customer.findUniqueOrThrow({ where: { id: catalog.gbCustomerId } });
    expect(customer.abandonedOrdersCount).toBe(1);

    const product = await prisma.product.findUniqueOrThrow({ where: { id: catalog.chairId } });
    expect(product.inStock).toBe(5);
  });

  it('hands the coupon back, so an order the customer never paid for costs them nothing', async () => {
    const withCoupon = await createOrder(ctx, {
      email: 'gb@example.com',
      items: [{ productId: catalog.chairId, quantity: 1 }],
      couponCode: 'WELCOME10',
    });
    expect(withCoupon.discountMinor).toBeGreaterThan(0);
    await moveDeadlineIntoThePast(withCoupon.id);

    expect(await expireOrder(prisma, withCoupon.id)).toBe('EXPIRED');

    const coupon = await prisma.discountCoupon.findFirstOrThrow({
      where: { customerId: catalog.gbCustomerId, code: 'WELCOME10' },
    });
    expect(coupon.usedAt).toBeNull();

    // The real proof: the same coupon can be applied again on a new order.
    const retried = await createOrder(ctx, {
      email: 'gb@example.com',
      items: [{ productId: catalog.chairId, quantity: 1 }],
      couponCode: 'WELCOME10',
    });
    expect(retried.discountMinor).toBe(withCoupon.discountMinor);
  });

  it('never expires an order before its deadline has passed', async () => {
    const orderId = await createPendingOrder(1);

    // The job should only ever fire at expiresAt, but a retried or mis-scheduled job
    // must not end an order that is still payable.
    expect(await expireOrder(prisma, orderId)).toBe('SKIPPED');

    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(order.status).toBe('PENDING');
    expect(order.paymentStatus).toBe('UNPAID');
  });

  it('never expires an order that has already been paid', async () => {
    const orderId = await createPaidOrder(1);

    expect(await expireOrder(prisma, orderId)).toBe('SKIPPED');

    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(order.status).toBe('COMPLETED');
    expect(order.paymentStatus).toBe('PAID');
  });

  it('sweeps only orders whose deadline has passed', async () => {
    const overdue = await createPendingOrder(1);
    const stillValid = await createPendingOrder(1);

    await prisma.order.update({
      where: { id: overdue },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    const expired = await sweepExpiredOrders(prisma);
    expect(expired).toBe(1);

    const overdueOrder = await prisma.order.findUniqueOrThrow({ where: { id: overdue } });
    const validOrder = await prisma.order.findUniqueOrThrow({ where: { id: stillValid } });
    expect(overdueOrder.status).toBe('EXPIRED');
    expect(overdueOrder.paymentStatus).toBe('EXPIRED');
    expect(validOrder.status).toBe('PENDING');
    expect(validOrder.paymentStatus).toBe('UNPAID');
  });
});

describe('notification processing', () => {
  it('sends the confirmation and marks the notification as sent', async () => {
    const orderId = await createPaidOrder(2);
    const notificationId = await onlyNotificationId(orderId);

    const result = await processNotification(prisma, mailer, notificationId, 5);
    expect(result).toBe('SENT');

    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0]?.subject).toContain('confirmed');
    expect(mailer.sent[0]?.text).toContain('Chair');
    expect(mailer.sent[0]?.text).toContain('VAT');

    const notification = await prisma.notification.findUniqueOrThrow({ where: { id: notificationId } });
    expect(notification.status).toBe('SENT');
    expect(notification.attempts).toBe(1);
    expect(notification.sentAt).toBeTruthy();
  });

  it('retries transient failures and eventually succeeds', async () => {
    const orderId = await createPaidOrder(1);
    const notificationId = await onlyNotificationId(orderId);

    mailer.failuresRemaining = 2;

    await expect(processNotification(prisma, mailer, notificationId, 5)).rejects.toThrow();
    let notification = await prisma.notification.findUniqueOrThrow({ where: { id: notificationId } });
    expect(notification.status).toBe('QUEUED');
    expect(notification.attempts).toBe(1);

    await expect(processNotification(prisma, mailer, notificationId, 5)).rejects.toThrow();
    notification = await prisma.notification.findUniqueOrThrow({ where: { id: notificationId } });
    expect(notification.status).toBe('QUEUED');
    expect(notification.attempts).toBe(2);

    const result = await processNotification(prisma, mailer, notificationId, 5);
    expect(result).toBe('SENT');

    notification = await prisma.notification.findUniqueOrThrow({ where: { id: notificationId } });
    expect(notification.status).toBe('SENT');
    expect(notification.attempts).toBe(3);
    expect(notification.lastError).toBeNull();
  });

  it('marks the notification FAILED after the attempt budget is exhausted, keeping the row', async () => {
    const orderId = await createPaidOrder(1);
    const notificationId = await onlyNotificationId(orderId);

    mailer.failuresRemaining = 99;

    await expect(processNotification(prisma, mailer, notificationId, 2)).rejects.toThrow();
    const second = await processNotification(prisma, mailer, notificationId, 2);
    expect(second).toBe('FAILED');

    const notification = await prisma.notification.findUniqueOrThrow({ where: { id: notificationId } });
    expect(notification.status).toBe('FAILED');
    expect(notification.attempts).toBe(2);
    expect(notification.lastError).toContain('SMTP');

    // The order itself is unaffected by the delivery failure.
    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(order.status).toBe('COMPLETED');
    expect(order.paymentStatus).toBe('PAID');
  });

  it('skips notifications that were already sent', async () => {
    const orderId = await createPaidOrder(1);
    const notificationId = await onlyNotificationId(orderId);

    await processNotification(prisma, mailer, notificationId, 5);
    const again = await processNotification(prisma, mailer, notificationId, 5);

    expect(again).toBe('SKIPPED');
    expect(mailer.sent).toHaveLength(1);
  });
});

describe('sweeper', () => {
  it('re-enqueues notifications whose job was lost before any attempt', async () => {
    const orderId = await createPaidOrder(1);
    const notificationId = await onlyNotificationId(orderId);

    queue.reset();
    await prisma.notification.update({
      where: { id: notificationId },
      data: { enqueuedAt: new Date(Date.now() - 10 * 60_000) },
    });

    const requeued = await requeueLostNotifications(prisma, queue);
    expect(requeued).toBe(1);
    expect(queue.notificationJobs).toEqual([notificationId]);
  });

  it('does not re-enqueue fresh notifications', async () => {
    await createPaidOrder(1);
    queue.reset();

    const requeued = await requeueLostNotifications(prisma, queue);
    expect(requeued).toBe(0);
    expect(queue.notificationJobs).toHaveLength(0);
  });
});
