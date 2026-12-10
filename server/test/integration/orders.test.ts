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

interface OrderBody {
  id: string;
  number: string;
  status: string;
  paymentStatus: string;
  subtotalMinor: number;
  discountMinor: number;
  vatMinor: number;
  totalMinor: number;
  expiresAt: string;
  createdAt: string;
  items: Array<{ productId: string; quantity: number; lineDiscountMinor: number }>;
}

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

function createOrder(payload: unknown) {
  return request(app, { method: 'POST', url: '/api/orders', payload: payload as object });
}

function quoteOrder(payload: unknown) {
  return request(app, { method: 'POST', url: '/api/orders/quote', payload: payload as object });
}

describe('POST /api/orders/quote', () => {
  it('prices the basket without persisting anything', async () => {
    const response = await quoteOrder({
      email: 'gb@example.com',
      items: [{ productId: catalog.chairId, quantity: 2 }],
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.subtotalMinor).toBe(31_800);
    expect(body.vatMinor).toBe(6_360);
    expect(body.totalMinor).toBe(38_160);
    expect(await prisma.order.count()).toBe(0);
  });

  it('exposes stock availability per line', async () => {
    const response = await quoteOrder({
      email: 'gb@example.com',
      items: [
        { productId: catalog.chairId, quantity: 2 },
        { productId: catalog.soldOutId, quantity: 1 },
      ],
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.lines[0].available).toBe(true);
    expect(body.lines[1].available).toBe(false);
  });
});

describe('POST /api/orders', () => {
  it('creates a pending order, reserves stock and schedules expiry', async () => {
    const response = await createOrder({
      email: 'gb@example.com',
      items: [{ productId: catalog.chairId, quantity: 2 }],
    });

    expect(response.statusCode).toBe(201);
    const order = response.json() as OrderBody;

    expect(order.status).toBe('PENDING');
    expect(order.paymentStatus).toBe('UNPAID');
    expect(order.number).toMatch(/^ORD-\d{8}-[A-Z0-9]{6}$/);
    expect(order.totalMinor).toBe(38_160);

    // createdAt is stamped by Postgres, expiresAt in the app, so allow a small skew.
    const lifetimeMs = new Date(order.expiresAt).getTime() - new Date(order.createdAt).getTime();
    expect(lifetimeMs).toBeGreaterThanOrEqual(9 * 60 * 1000);
    expect(lifetimeMs).toBeLessThanOrEqual(11 * 60 * 1000);

    const product = await prisma.product.findUniqueOrThrow({ where: { id: catalog.chairId } });
    expect(product.inStock).toBe(3);

    expect(queue.expiryJobs).toHaveLength(1);
    expect(queue.expiryJobs[0]?.orderId).toBe(order.id);
  });

  it('rejects an unknown customer email', async () => {
    const response = await createOrder({
      email: 'nobody@example.com',
      items: [{ productId: catalog.chairId, quantity: 1 }],
    });

    expect(response.statusCode).toBe(422);
    expect(response.json().error.code).toBe('CUSTOMER_NOT_FOUND');
    expect(await prisma.order.count()).toBe(0);
  });

  it('applies a category-scoped coupon only to matching lines', async () => {
    const response = await createOrder({
      email: 'gb@example.com',
      couponCode: 'FURN20',
      items: [
        { productId: catalog.chairId, quantity: 2 },
        { productId: catalog.headphonesId, quantity: 1 },
        { productId: catalog.mugId, quantity: 3 },
      ],
    });

    expect(response.statusCode).toBe(201);
    const order = response.json() as OrderBody;

    expect(order.subtotalMinor).toBe(48_300);
    expect(order.discountMinor).toBe(6_360);
    expect(order.vatMinor).toBe(8_388);
    expect(order.totalMinor).toBe(48_300 - 6_360 + 8_388);
    expect(order.items.find((item) => item.productId === catalog.headphonesId)?.lineDiscountMinor).toBe(0);
  });

  it('marks the coupon as used and rejects a second use', async () => {
    const first = await createOrder({
      email: 'gb@example.com',
      couponCode: 'WELCOME10',
      items: [{ productId: catalog.chairId, quantity: 1 }],
    });
    expect(first.statusCode).toBe(201);

    const second = await createOrder({
      email: 'gb@example.com',
      couponCode: 'WELCOME10',
      items: [{ productId: catalog.headphonesId, quantity: 1 }],
    });

    expect(second.statusCode).toBe(409);
    expect(second.json().error.code).toBe('COUPON_NOT_AVAILABLE');
  });

  it('rejects an expired coupon', async () => {
    const response = await createOrder({
      email: 'gb@example.com',
      couponCode: 'OLDPROMO',
      items: [{ productId: catalog.chairId, quantity: 1 }],
    });

    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe('COUPON_NOT_AVAILABLE');
  });

  it('rejects a coupon that does not exist for the customer', async () => {
    const response = await createOrder({
      email: 'gb@example.com',
      couponCode: 'IRELAND15',
      items: [{ productId: catalog.chairId, quantity: 1 }],
    });

    expect(response.statusCode).toBe(422);
    expect(response.json().error.code).toBe('COUPON_NOT_FOUND');
  });

  it('calculates Irish VAT at 23% for an EUR customer', async () => {
    const response = await createOrder({
      email: 'ie@example.com',
      items: [{ productId: catalog.headphonesId, quantity: 2 }],
    });

    expect(response.statusCode).toBe(201);
    const order = response.json() as { totalMinor: number; currency: string };

    // The unique value of this test is the EUR price column and the persisted
    // total; the VAT arithmetic itself is covered by the pricing unit tests.
    expect(order.currency).toBe('EUR');
    expect(order.totalMinor).toBe(36_654);
  });

  it('rejects a product with no price in the customer currency', async () => {
    const response = await createOrder({
      email: 'ie@example.com',
      items: [{ productId: catalog.gbOnlyPriceId, quantity: 1 }],
    });

    expect(response.statusCode).toBe(422);
    expect(response.json().error.code).toBe('PRICE_NOT_AVAILABLE');
  });

  it('rejects an out-of-stock product that cannot be back-ordered', async () => {
    const response = await createOrder({
      email: 'gb@example.com',
      items: [{ productId: catalog.soldOutId, quantity: 1 }],
    });

    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe('OUT_OF_STOCK');
    expect(response.json().error.details).toEqual({
      productId: catalog.soldOutId,
      requested: 1,
    });
  });

  it('accepts a back-order and lets stock go negative', async () => {
    const response = await createOrder({
      email: 'gb@example.com',
      items: [{ productId: catalog.backorderId, quantity: 2 }],
    });

    expect(response.statusCode).toBe(201);
    const product = await prisma.product.findUniqueOrThrow({ where: { id: catalog.backorderId } });
    expect(product.inStock).toBe(-2);
  });

  it('prevents overselling when two orders race for the last unit', async () => {
    const payload = {
      email: 'gb@example.com',
      items: [{ productId: catalog.lastChairId, quantity: 1 }],
    };

    const [first, second] = await Promise.all([createOrder(payload), createOrder(payload)]);
    const statuses = [first.statusCode, second.statusCode].sort();

    expect(statuses).toEqual([201, 409]);
    const product = await prisma.product.findUniqueOrThrow({ where: { id: catalog.lastChairId } });
    expect(product.inStock).toBe(0);
  });

  it('validates the request body', async () => {
    const response = await createOrder({ email: 'not-an-email', items: [] });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('VALIDATION_ERROR');

    // The published contract is field + message only - no Zod internals.
    const details = response.json().error.details as Array<{ field: string; message: string }>;
    expect(details.map((entry) => entry.field)).toEqual(['email', 'items']);
    expect(details.every((entry) => typeof entry.message === 'string')).toBe(true);
    expect(Object.keys(details[0] ?? {})).toEqual(['field', 'message']);
  });
});

// The countries table is reference data that pricing reads at order time; these
// tests live here because they exercise the order services, not the countries
// endpoint. They are what proves VAT is not a constant in code.
describe('VAT from reference data', () => {
  it('prices with the rate stored for the delivery country, not a constant', async () => {
    await prisma.country.update({ where: { code: 'GB' }, data: { vatRateBp: 1000 } });

    const response = await quoteOrder({
      email: 'gb@example.com',
      items: [{ productId: catalog.chairId, quantity: 1 }],
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().vatRateBp).toBe(1000);
    expect(response.json().vatMinor).toBe(1_590); // 10% of 15900
    expect(response.json().totalMinor).toBe(15_900 + 1_590);
  });

  it('keeps the VAT rate snapshot on existing orders when the rate later changes', async () => {
    const created = await createOrder({
      email: 'gb@example.com',
      items: [{ productId: catalog.chairId, quantity: 1 }],
    });
    expect(created.statusCode).toBe(201);

    await prisma.country.update({ where: { code: 'GB' }, data: { vatRateBp: 500 } });

    const fetched = await request<{ vatRateBp: number; vatMinor: number }>(app, {
      method: 'GET',
      url: `/api/orders/${created.json().id}`,
    });
    expect(fetched.json().vatRateBp).toBe(2000);
    expect(fetched.json().vatMinor).toBe(3_180);
  });

  it('rejects orders for a country that is no longer active', async () => {
    await prisma.country.update({ where: { code: 'IE' }, data: { active: false } });

    const response = await createOrder({
      email: 'ie@example.com',
      items: [{ productId: catalog.chairId, quantity: 1 }],
    });

    expect(response.statusCode).toBe(422);
    expect(response.json().error.code).toBe('COUNTRY_NOT_SUPPORTED');
  });
});

describe('GET /api/orders', () => {
  it('lists orders and filters by status and email', async () => {
    await createOrder({ email: 'gb@example.com', items: [{ productId: catalog.chairId, quantity: 1 }] });
    await createOrder({ email: 'ie@example.com', items: [{ productId: catalog.mugId, quantity: 1 }] });

    const all = await request(app, { method: 'GET', url: '/api/orders' });
    expect(all.json()).toHaveLength(2);

    const gbOnly = await request(app, { method: 'GET', url: '/api/orders?email=gb@example.com' });
    expect(gbOnly.json()).toHaveLength(1);

    const paid = await request(app, { method: 'GET', url: '/api/orders?status=COMPLETED' });
    expect(paid.json()).toHaveLength(0);

    const unpaid = await request(app, { method: 'GET', url: '/api/orders?paymentStatus=UNPAID' });
    expect(unpaid.json()).toHaveLength(2);
  });

  it('returns 404 for an unknown order', async () => {
    const response = await request(app, { method: 'GET', url: '/api/orders/does-not-exist' });
    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe('ORDER_NOT_FOUND');
  });
});
