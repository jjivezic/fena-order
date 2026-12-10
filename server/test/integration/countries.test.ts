import type { Express } from 'express';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { prisma } from '../../src/db/prisma';
import { FakeMailer, FakeQueue, request, seedCatalog, truncateAll } from '../helpers';

let app: Express;

beforeAll(() => {
  app = buildApp({ db: prisma, queue: new FakeQueue(), mailer: new FakeMailer() });
});

beforeEach(async () => {
  await truncateAll();
  await seedCatalog();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('countries as reference data', () => {
  it('GET /api/countries lists active countries with their VAT rate', async () => {
    await prisma.country.create({
      data: { code: 'FR', name: 'France', vatRateBp: 2000, active: false },
    });

    const response = await request<Array<{ code: string; vatRateBp: number }>>(app, {
      method: 'GET',
      url: '/api/countries',
    });

    expect(response.statusCode).toBe(200);
    // Ordered by name: Ireland, United Kingdom. The inactive FR is hidden.
    expect(response.json().map((c) => [c.code, c.vatRateBp])).toEqual([
      ['IE', 2300],
      ['GB', 2000],
    ]);
  });
});
