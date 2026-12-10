import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { buildCustomer, buildOrder, buildProduct, buildQuote } from './fixtures';

/**
 * Default API behaviour for the happy path. Individual tests override routes with
 * `server.use(...)`; any request without a handler fails the test (`onUnhandledRequest: 'error'`).
 */
export const handlers = [
  http.get('*/api/countries', () =>
    HttpResponse.json([
      { code: 'IE', name: 'Ireland', vatRateBp: 2300 },
      { code: 'GB', name: 'United Kingdom', vatRateBp: 2000 },
    ]),
  ),
  http.get('*/api/customers', () => HttpResponse.json(buildCustomer())),
  http.get('*/api/products', () => HttpResponse.json([buildProduct()])),
  http.post('*/api/orders/quote', () => HttpResponse.json(buildQuote())),
  http.post('*/api/orders', () => HttpResponse.json(buildOrder(), { status: 201 })),
  http.get('*/api/orders', () => HttpResponse.json([])),
  http.get('*/api/orders/:id', () => HttpResponse.json(buildOrder())),
];

export const server = setupServer(...handlers);

export function apiError(status: number, code: string, message: string) {
  return HttpResponse.json({ error: { code, message } }, { status });
}
