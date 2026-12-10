import {
  extendZodWithOpenApi,
  OpenAPIRegistry,
  OpenApiGeneratorV3,
} from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import {
  customerLookupQuerySchema,
  listOrdersQuerySchema,
  orderIdParamsSchema,
  orderInputSchema,
  paymentBodySchema,
} from '../modules/orders/orders.schemas';
import { orderDtoSchema, quoteDtoSchema } from '../modules/orders/orders.dto';
import { productDtoSchema } from '../modules/products/products.dto';
import { customerDtoSchema } from '../modules/customers/customers.dto';
import { countryDtoSchema } from '../modules/countries/countries.dto';
import { paymentResultDtoSchema } from '../modules/payments/payments.dto';

/**
 * OpenAPI document generated from the same Zod schemas that validate requests,
 * so the contract cannot drift from the implementation.
 *
 * Response shapes are declared here because the server returns plain DTOs; they
 * mirror the `*.dto.ts` files in each module.
 */

// Adds `.openapi()` to every Zod schema; required by the registry below.
extendZodWithOpenApi(z);

function buildDocument() {
  const registry = new OpenAPIRegistry();

  const ErrorResponse = registry.register(
    'ErrorResponse',
    z.object({
      error: z.object({
        code: z.string(),
        message: z.string(),
        // Validation failures: [{ field, message }]. Domain conflicts: a context object.
        details: z
          .union([
            z.array(z.object({ field: z.string(), message: z.string() })),
            z.record(z.unknown()),
          ])
          .optional(),
      }),
    }),
  );

  // Response shapes come from the DTO modules: the same schemas the services are
  // typed against, so the contract cannot drift from the implementation.
  const Product = registry.register('Product', productDtoSchema);

  const Country = registry.register('Country', countryDtoSchema);

  const Customer = registry.register('Customer', customerDtoSchema);

  const Quote = registry.register('Quote', quoteDtoSchema);

  const Order = registry.register('Order', orderDtoSchema);

  const PaymentResult = registry.register('PaymentResult', paymentResultDtoSchema);

  const json = <T extends z.ZodTypeAny>(schema: T) => ({
    content: { 'application/json': { schema } },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/health',
    tags: ['System'],
    summary: 'Liveness probe',
    responses: {
      200: { description: 'Service is up', ...json(z.object({ status: z.string() })) },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/products',
    tags: ['Catalog'],
    summary: 'List products with both currency prices',
    responses: {
      200: { description: 'Product catalogue', ...json(z.array(Product)) },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/countries',
    tags: ['Catalog'],
    summary: 'Active delivery countries with their standard VAT rate',
    responses: {
      200: { description: 'Active countries, ordered by name', ...json(z.array(Country)) },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/customers',
    tags: ['Catalog'],
    summary: 'Look up a customer by email',
    request: { query: customerLookupQuerySchema },
    responses: {
      200: { description: 'Customer profile', ...json(Customer) },
      404: { description: 'Unknown customer', ...json(ErrorResponse) },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/orders',
    tags: ['Orders'],
    summary: 'List orders, newest first',
    request: { query: listOrdersQuerySchema },
    responses: {
      200: { description: 'Orders', ...json(z.array(Order)) },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/orders/quote',
    tags: ['Orders'],
    summary: 'Price a basket without creating an order',
    request: { body: { ...json(orderInputSchema) } },
    responses: {
      200: { description: 'Quote', ...json(Quote) },
      400: { description: 'Invalid request', ...json(ErrorResponse) },
      422: { description: 'Unknown customer, product or price', ...json(ErrorResponse) },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/orders',
    tags: ['Orders'],
    summary: 'Create an order, reserve stock and schedule expiry',
    request: { body: { ...json(orderInputSchema) } },
    responses: {
      201: { description: 'Created', ...json(Order) },
      409: { description: 'Out of stock or coupon unavailable', ...json(ErrorResponse) },
      422: { description: 'Unknown customer, product or price', ...json(ErrorResponse) },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/orders/{id}',
    tags: ['Orders'],
    summary: 'Get a single order',
    request: { params: orderIdParamsSchema },
    responses: {
      200: { description: 'Order', ...json(Order) },
      404: { description: 'Unknown order', ...json(ErrorResponse) },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/orders/{id}/payment',
    tags: ['Payments'],
    summary: 'Simulate a payment attempt',
    request: { params: orderIdParamsSchema, body: { ...json(paymentBodySchema) } },
    responses: {
      200: { description: 'Payment accepted (or idempotent replay)', ...json(PaymentResult) },
      402: { description: 'Payment declined', ...json(ErrorResponse) },
      409: { description: 'Order is not payable', ...json(ErrorResponse) },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/orders/{id}/refund',
    tags: ['Payments'],
    summary: 'Refund a paid order in full',
    request: { params: orderIdParamsSchema },
    responses: {
      200: { description: 'Refunded order', ...json(Order) },
      409: { description: 'Order is not refundable', ...json(ErrorResponse) },
    },
  });

  return new OpenApiGeneratorV3(registry.definitions).generateDocument({
    openapi: '3.0.0',
    info: {
      title: 'Fena Orders API',
      version: '1.0.0',
      description:
        'Orders module: pricing, VAT, coupons, simulated payments, automatic expiry, ' +
        'email notifications and refunds.',
    },
    servers: [{ url: '/' }],
    tags: [
      { name: 'System' },
      { name: 'Catalog' },
      { name: 'Orders' },
      { name: 'Payments' },
    ],
  });
}

let cached: ReturnType<typeof buildDocument> | null = null;

/** Generated once on first request; skipped entirely when docs are disabled. */
export function getOpenApiDocument(): ReturnType<typeof buildDocument> {
  if (!cached) {
    cached = buildDocument();
  }
  return cached;
}
