import type { Express } from 'express';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { prisma } from '../../src/db/prisma';
import {
  FakeMailer,
  FakeQueue,
  request,
  seedCatalog,
  truncateAll,
  type SeededCatalog,
} from '../helpers';

let app: Express;
let queue: FakeQueue;
let mailer: FakeMailer;
let catalog: SeededCatalog;

beforeAll(async () => {
  queue = new FakeQueue();
  mailer = new FakeMailer();
  app = buildApp({ db: prisma, queue, mailer });
});

beforeEach(async () => {
  await truncateAll();
  queue.reset();
  mailer.reset();
  catalog = await seedCatalog();
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function createOrder(quantity = 2): Promise<string> {
  const response = await request(app, {
    method: 'POST',
    url: '/api/orders',
    payload: { email: 'gb@example.com', items: [{ productId: catalog.chairId, quantity }] },
  });
  expect(response.statusCode).toBe(201);
  return response.json().id as string;
}

function pay(orderId: string, outcome: 'SUCCESS' | 'FAILURE', idempotencyKey?: string) {
  return request(app, {
    method: 'POST',
    url: `/api/orders/${orderId}/payment`,
    payload: { outcome, ...(idempotencyKey ? { idempotencyKey } : {}) },
  });
}

describe('POST /api/orders/:id/payment', () => {
  it('marks the order paid, bumps the customer counter and queues one email', async () => {
    const orderId = await createOrder(2);

    const response = await pay(orderId, 'SUCCESS');
    expect(response.statusCode).toBe(200);

    const body = response.json();
    expect(body.replay).toBe(false);
    expect(body.order.status).toBe('COMPLETED');
    expect(body.order.paymentStatus).toBe('PAID');
    expect(body.order.paidAt).toBeTruthy();
    expect(body.order.payments).toHaveLength(1);
    expect(body.order.payments[0].type).toBe('CHARGE');
    expect(body.order.payments[0].outcome).toBe('SUCCESS');
    expect(body.order.notifications).toHaveLength(1);
    expect(body.order.notifications[0].status).toBe('QUEUED');

    const customer = await prisma.customer.findUniqueOrThrow({ where: { id: catalog.gbCustomerId } });
    expect(customer.completedOrdersCount).toBe(1);

    expect(queue.notificationJobs).toHaveLength(1);
    expect(queue.notificationJobs[0]).toBe(body.order.notifications[0].id);
  });

  it('records a failed attempt without changing the order status', async () => {
    const orderId = await createOrder(1);

    const response = await pay(orderId, 'FAILURE');
    expect(response.statusCode).toBe(402);
    expect(response.json().error.code).toBe('PAYMENT_FAILED');

    const order = await prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { payments: true, notifications: true },
    });
    expect(order.status).toBe('PENDING');
    expect(order.paymentStatus).toBe('FAILED');
    expect(order.payments).toHaveLength(1);
    expect(order.payments[0]?.type).toBe('CHARGE');
    expect(order.payments[0]?.outcome).toBe('FAILURE');
    expect(order.notifications).toHaveLength(0);
    expect(queue.notificationJobs).toHaveLength(0);
  });

  it('allows a retry after a failed attempt', async () => {
    const orderId = await createOrder(1);

    expect((await pay(orderId, 'FAILURE')).statusCode).toBe(402);
    const success = await pay(orderId, 'SUCCESS');

    expect(success.statusCode).toBe(200);
    expect(success.json().order.status).toBe('COMPLETED');
    expect(success.json().order.paymentStatus).toBe('PAID');
  });

  it('rejects a payment after the deadline', async () => {
    const orderId = await createOrder(1);
    await prisma.order.update({
      where: { id: orderId },
      data: { expiresAt: new Date(Date.now() - 1_000) },
    });

    const response = await pay(orderId, 'SUCCESS');
    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe('ORDER_EXPIRED');
  });

  it('rejects paying an order twice', async () => {
    const orderId = await createOrder(1);
    expect((await pay(orderId, 'SUCCESS')).statusCode).toBe(200);

    const second = await pay(orderId, 'SUCCESS');
    expect(second.statusCode).toBe(409);
    expect(second.json().error.code).toBe('ORDER_NOT_PAYABLE');
  });

  it('replays an idempotent payment instead of charging twice', async () => {
    const orderId = await createOrder(1);

    const first = await pay(orderId, 'SUCCESS', 'pay-key-1');
    const second = await pay(orderId, 'SUCCESS', 'pay-key-1');

    expect(first.statusCode).toBe(200);
    expect(second.statusCode).toBe(200);
    expect(second.json().replay).toBe(true);

    const notifications = await prisma.notification.count({ where: { orderId } });
    expect(notifications).toBe(1);
    expect(queue.notificationJobs).toHaveLength(1);
  });

  it('charges once when two requests race with the same idempotency key', async () => {
    const orderId = await createOrder(1);

    // Both requests read "no attempt with this key yet" before either commits, so the
    // unique constraint and the conditional order update have to keep the invariant.
    const [first, second] = await Promise.all([
      pay(orderId, 'SUCCESS', 'race-key-1'),
      pay(orderId, 'SUCCESS', 'race-key-1'),
    ]);

    const charges = await prisma.paymentAttempt.findMany({
      where: { orderId, type: 'CHARGE' },
    });
    expect(charges).toHaveLength(1);

    const notifications = await prisma.notification.count({ where: { orderId } });
    expect(notifications).toBe(1);
    expect(queue.notificationJobs).toHaveLength(1);

    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(order.status).toBe('COMPLETED');
    expect(order.paymentStatus).toBe('PAID');

    // One request wins; the other is either replayed (200) or rejected as no longer
    // payable (409). Neither may produce a server error.
    const codes = [first.statusCode, second.statusCode];

    expect(codes).toContain(200);
    expect(codes.every((code) => code === 200 || code === 409)).toBe(true);
  });

  it('rejects paying an expired order', async () => {
    const orderId = await createOrder(1);
    await prisma.order.update({
      where: { id: orderId },
      data: { status: 'EXPIRED', paymentStatus: 'EXPIRED' },
    });

    const response = await pay(orderId, 'SUCCESS');
    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe('ORDER_NOT_PAYABLE');
  });
});

describe('POST /api/orders/:id/refund', () => {
  it('refunds a paid order once and returns the stock', async () => {
    const orderId = await createOrder(2);
    await pay(orderId, 'SUCCESS');

    const response = await request(app, { method: 'POST', url: `/api/orders/${orderId}/refund` });
    expect(response.statusCode).toBe(200);
    expect(response.json().status).toBe('REFUNDED');
    expect(response.json().paymentStatus).toBe('REFUNDED');
    expect(response.json().refundedAt).toBeTruthy();

    const refundAttempt = response
      .json()
      .payments.find((payment: { type: string }) => payment.type === 'REFUND');
    expect(refundAttempt).toBeTruthy();
    expect(refundAttempt.outcome).toBe('SUCCESS');

    const product = await prisma.product.findUniqueOrThrow({ where: { id: catalog.chairId } });
    expect(product.inStock).toBe(5);
  });

  it('does not refund a pending order', async () => {
    const orderId = await createOrder(1);

    const response = await request(app, { method: 'POST', url: `/api/orders/${orderId}/refund` });
    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe('ORDER_NOT_REFUNDABLE');
  });

  it('does not refund twice', async () => {
    const orderId = await createOrder(1);
    await pay(orderId, 'SUCCESS');
    expect((await request(app, { method: 'POST', url: `/api/orders/${orderId}/refund` })).statusCode).toBe(200);

    const second = await request(app, { method: 'POST', url: `/api/orders/${orderId}/refund` });
    expect(second.statusCode).toBe(409);
  });
});

describe('unknown order', () => {
  it.each([
    { label: 'payment', path: 'payment', payload: { outcome: 'SUCCESS' } },
    { label: 'refund', path: 'refund', payload: {} },
  ])('returns 404 rather than 500 when $label targets a missing order', async ({ path, payload }) => {
    const response = await request(app, {
      method: 'POST',
      url: `/api/orders/does-not-exist/${path}`,
      payload,
    });

    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe('ORDER_NOT_FOUND');
  });
});
