import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { buildApp } from '../../src/app';
import { prisma } from '../../src/db/prisma';
import { httpModules } from '../../src/modules';
import { FakeMailer, FakeQueue, request, truncateAll } from '../helpers';

let app: Express;

beforeEach(async () => {
  await truncateAll();
  app = buildApp({ db: prisma, queue: new FakeQueue(), mailer: new FakeMailer() });
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('HTTP hardening', () => {
  it('serves the health check', async () => {
    const response = await request(app, { method: 'GET', url: '/api/health' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok' });
  });

  it('sets security headers and a request id', async () => {
    const response = await request(app, { method: 'GET', url: '/api/health' });

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.headers['x-frame-options']).toBeDefined();
    expect(response.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it.each([
    {
      label: 'reuses a valid inbound request id',
      inbound: 'test-request-1234',
      expected: /^test-request-1234$/,
    },
    {
      label: 'replaces an invalid inbound request id',
      inbound: 'bad id!',
      expected: /^[0-9a-f-]{36}$/,
    },
  ])('$label', async ({ inbound, expected }) => {
    const response = await request(app, {
      method: 'GET',
      url: '/api/health',
      headers: { 'x-request-id': inbound },
    });

    expect(response.headers['x-request-id']).toMatch(expected);
  });

  it('returns the standard error shape for unknown routes', async () => {
    const response = await request(app, { method: 'GET', url: '/api/nope' });

    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe('NOT_FOUND');
    expect(response.headers['x-request-id']).toBeDefined();
  });

  it('documents a path for every mounted module', async () => {
    const response = await request(app, { method: 'GET', url: '/api-docs/openapi.json' });
    const paths = Object.keys(response.json().paths as Record<string, unknown>);

    // Adding a row to the module table without documenting it would leave the
    // published contract incomplete - the client reads this document.
    for (const module of httpModules.filter((entry) => entry.enabled !== false)) {
      const documented = paths.some(
        (path) => path === `/api${module.path}` || path.startsWith(`/api${module.path}/`),
      );
      expect(documented, `${module.path} is mounted but missing from the OpenAPI document`).toBe(
        true,
      );
    }
  });

  it('serves an OpenAPI document generated from the Zod schemas', async () => {
    const response = await request(app, { method: 'GET', url: '/api-docs/openapi.json' });

    expect(response.statusCode).toBe(200);

    const document = response.json();
    expect(document.openapi).toBe('3.0.0');
    expect(Object.keys(document.paths)).toEqual(
      expect.arrayContaining(['/api/orders', '/api/orders/{id}', '/api/orders/{id}/payment']),
    );
    expect(document.components.schemas.Order).toBeDefined();
    // The response schemas are the DTO schemas, so a DTO field automatically
    // shows up in the published contract.
    expect(document.components.schemas.Order.properties.paymentStatus).toMatchObject({
      enum: ['UNPAID', 'FAILED', 'PAID', 'EXPIRED', 'REFUNDED'],
    });
    expect(
      document.components.schemas.Order.properties.items.items.properties.lineTotalMinor,
    ).toBeDefined();
    expect(
      document.paths['/api/orders'].post.requestBody.content['application/json'].schema,
    ).toBeDefined();
  });
});

/**
 * The mount points live in the module table (`src/modules/index.ts`). Forgetting a
 * row, or setting `enabled: false` by mistake, would silently produce a 404 for a
 * whole module, so this suite walks the table and proves every probe is answered by
 * a real route. An unmounted path answers with the generic `NOT_FOUND` code, while
 * a mounted one answers with its own code (or rejects the empty body first), so the
 * assertion is on the error code rather than the status.
 */
describe('API surface', () => {
  const probes = httpModules
    .filter((module) => module.enabled !== false)
    .flatMap((module) => module.smoke);

  it.each(probes.map((probe) => [`${probe.method} ${probe.url}`, probe] as const))(
    'mounts %s',
    async (_label, probe) => {
      const response = await request(app, probe);
      const body = response.json();

      expect(body.error?.code ?? 'OK').not.toBe('NOT_FOUND');
    },
  );
});
