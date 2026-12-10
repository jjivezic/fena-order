import type { Router } from 'express';
import type { AppContext } from '../context';
import { createCountryRouter } from './countries/countries.routes';
import { createCustomerRouter } from './customers/customers.routes';
import { createOrderRouter } from './orders/orders.routes';
import { createPaymentRouter } from './payments/payments.routes';
import { createProductRouter } from './products/products.routes';

/**
 * One request that proves a module is mounted. The HTTP suite loops over these, so
 * a module cannot be added to the table and then silently stay unreachable.
 */
export interface HttpProbe {
  method: 'GET' | 'POST';
  url: string;
  payload?: unknown;
}

export interface HttpModule {
  /** Prefix the module is mounted on. Several modules may share one prefix. */
  path: string;
  createRouter: (ctx: AppContext) => Router;
  /** Evaluated when the router is built; omit for always-on modules. */
  enabled?: boolean;
  /**
   * Mount middleware for the whole module here (auth, tenant scope, feature
   * flags). Per-route guards belong in the module's own `*.routes.ts`.
   */
  middleware?: (ctx: AppContext) => import('express').RequestHandler[];
  smoke: HttpProbe[];
}

/**
 * The HTTP surface of the application: one row per module, in mount order.
 *
 * This table is the single place where you can see and control what is exposed.
 * Modules own their paths and business rules; they know nothing about the prefix
 * they live under, so the same router can be reused or re-mounted.
 */
export const httpModules: HttpModule[] = [
  {
    path: '/products',
    createRouter: createProductRouter,
    smoke: [{ method: 'GET', url: '/api/products' }],
  },
  {
    path: '/countries',
    createRouter: createCountryRouter,
    smoke: [{ method: 'GET', url: '/api/countries' }],
  },
  {
    path: '/customers',
    createRouter: createCustomerRouter,
    smoke: [{ method: 'GET', url: '/api/customers?email=nobody@example.com' }],
  },
  {
    path: '/orders',
    createRouter: createOrderRouter,
    smoke: [
      { method: 'GET', url: '/api/orders' },
      { method: 'GET', url: '/api/orders/does-not-exist' },
      { method: 'POST', url: '/api/orders', payload: {} },
      { method: 'POST', url: '/api/orders/quote', payload: {} },
    ],
  },
  {
    // Payments owns the money-movement sub-resources of an order (charge + refund).
    path: '/orders',
    createRouter: createPaymentRouter,
    smoke: [
      { method: 'POST', url: '/api/orders/does-not-exist/payment', payload: {} },
      { method: 'POST', url: '/api/orders/does-not-exist/refund', payload: {} },
    ],
  },
];
