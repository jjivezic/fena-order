import type { Express } from 'express';
import supertest from 'supertest';
import type { EmailMessage, Mailer } from '../src/mail/mailer';
import type { JobQueue } from '../src/queue/types';
import { prisma } from '../src/db/prisma';

/** In-memory queue: lets tests assert what would have been enqueued. */
export class FakeQueue implements JobQueue {
  public expiryJobs: Array<{ orderId: string; expiresAt: Date }> = [];
  public notificationJobs: string[] = [];

  async enqueueOrderExpiry(orderId: string, expiresAt: Date): Promise<void> {
    this.expiryJobs.push({ orderId, expiresAt });
  }

  async enqueueNotification(notificationId: string): Promise<void> {
    this.notificationJobs.push(notificationId);
  }

  reset(): void {
    this.expiryJobs = [];
    this.notificationJobs = [];
  }
}

/** Fake mailer with a controllable number of consecutive failures. */
export class FakeMailer implements Mailer {
  public sent: EmailMessage[] = [];
  public failuresRemaining = 0;

  async send(message: EmailMessage): Promise<void> {
    if (this.failuresRemaining > 0) {
      this.failuresRemaining -= 1;
      throw new Error('SMTP connection refused (simulated)');
    }
    this.sent.push(message);
  }

  reset(): void {
    this.sent = [];
    this.failuresRemaining = 0;
  }
}

export async function truncateAll(): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "notifications", "payment_attempts", "order_items", "orders", "discount_coupons", "products", "customers", "countries" RESTART IDENTITY CASCADE',
  );
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface TestResponse<T = any> {
  statusCode: number;
  headers: Record<string, string | string[] | undefined>;
  json: () => T;
}

/**
 * Supertest wrapper that executes requests against the Express app in-process
 * (no port binding, no network). Keeps the call sites in the suites terse.
 */
export async function request<T = any>(
  app: Express,
  options: {
    method: 'GET' | 'POST';
    url: string;
    payload?: unknown;
    headers?: Record<string, string>;
  },
): Promise<TestResponse<T>> {
  const pending =
    options.method === 'GET'
      ? supertest(app).get(options.url)
      : supertest(app)
          .post(options.url)
          .send((options.payload ?? {}) as object);

  if (options.headers) {
    pending.set(options.headers);
  }

  const response = await pending;

  return {
    statusCode: response.status,
    headers: response.headers,
    json: () => response.body as T,
  };
}

export interface SeededCatalog {
  gbCustomerId: string;
  ieCustomerId: string;
  chairId: string;
  headphonesId: string;
  mugId: string;
  lastChairId: string;
  soldOutId: string;
  backorderId: string;
  gbOnlyPriceId: string;
}

/**
 * Deterministic fixture set with easy-to-verify prices:
 *   chair       15900 GBP / 18500 EUR, furniture, 5 in stock
 *   headphones  12900 GBP / 14900 EUR, electronics, 10 in stock
 *   mug          1200 GBP /  1400 EUR, no category, 20 in stock
 *   last chair  15900 GBP, furniture, exactly 1 in stock (concurrency test)
 *   sold out     8900 GBP / 10200 EUR, electronics, 0 in stock, no back-order
 *   backorder   45900 GBP / 52900 EUR, furniture, 0 in stock, back-order allowed
 *   gb only      2900 GBP, electronics, no EUR price
 */
export async function seedCatalog(): Promise<SeededCatalog> {
  await prisma.country.createMany({
    data: [
      { code: 'GB', name: 'United Kingdom', vatRateBp: 2000 },
      { code: 'IE', name: 'Ireland', vatRateBp: 2300 },
    ],
  });

  await prisma.customer.createMany({
    data: [
      {
        id: 'cus_test_gb',
        name: 'Test GB',
        email: 'gb@example.com',
        deliveryCountry: 'GB',
        orderCurrency: 'GBP',
      },
      {
        id: 'cus_test_ie',
        name: 'Test IE',
        email: 'ie@example.com',
        deliveryCountry: 'IE',
        orderCurrency: 'EUR',
      },
    ],
  });

  await prisma.discountCoupon.createMany({
    data: [
      { customerId: 'cus_test_gb', code: 'WELCOME10', discountPercentage: 10, category: null },
      { customerId: 'cus_test_gb', code: 'FURN20', discountPercentage: 20, category: 'furniture' },
      { customerId: 'cus_test_gb', code: 'OLDPROMO', discountPercentage: 30, expired: true },
      { customerId: 'cus_test_ie', code: 'IRELAND15', discountPercentage: 15, category: null },
    ],
  });

  await prisma.product.createMany({
    data: [
      {
        id: 'prod_chair',
        name: 'Chair',
        shortDescription: 'Test chair',
        inStock: 5,
        allowSellingWhenOutOfStock: false,
        category: 'furniture',
        priceGbpMinor: 15_900,
        priceEurMinor: 18_500,
      },
      {
        id: 'prod_headphones',
        name: 'Headphones',
        shortDescription: 'Test headphones',
        inStock: 10,
        allowSellingWhenOutOfStock: false,
        category: 'electronics',
        priceGbpMinor: 12_900,
        priceEurMinor: 14_900,
      },
      {
        id: 'prod_mug',
        name: 'Mug',
        shortDescription: 'Test mug',
        inStock: 20,
        allowSellingWhenOutOfStock: false,
        category: null,
        priceGbpMinor: 1_200,
        priceEurMinor: 1_400,
      },
      {
        id: 'prod_last_chair',
        name: 'Last Chair',
        shortDescription: 'Only one in stock',
        inStock: 1,
        allowSellingWhenOutOfStock: false,
        category: 'furniture',
        priceGbpMinor: 15_900,
        priceEurMinor: 18_500,
      },
      {
        id: 'prod_sold_out',
        name: 'Sold Out Speaker',
        shortDescription: 'No stock, no back-order',
        inStock: 0,
        allowSellingWhenOutOfStock: false,
        category: 'electronics',
        priceGbpMinor: 8_900,
        priceEurMinor: 10_200,
      },
      {
        id: 'prod_backorder',
        name: 'Backorder Table',
        shortDescription: 'Back-order allowed',
        inStock: 0,
        allowSellingWhenOutOfStock: true,
        category: 'furniture',
        priceGbpMinor: 45_900,
        priceEurMinor: 52_900,
      },
      {
        id: 'prod_gb_only',
        name: 'GB Only Charger',
        shortDescription: 'No EUR price configured',
        inStock: 10,
        allowSellingWhenOutOfStock: false,
        category: 'electronics',
        priceGbpMinor: 2_900,
        priceEurMinor: null,
      },
    ],
  });

  return {
    gbCustomerId: 'cus_test_gb',
    ieCustomerId: 'cus_test_ie',
    chairId: 'prod_chair',
    headphonesId: 'prod_headphones',
    mugId: 'prod_mug',
    lastChairId: 'prod_last_chair',
    soldOutId: 'prod_sold_out',
    backorderId: 'prod_backorder',
    gbOnlyPriceId: 'prod_gb_only',
  };
}
