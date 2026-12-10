import { Prisma } from '@prisma/client';
import { z } from 'zod';

/**
 * Response contract for the orders module.
 *
 * The Zod schemas are the single source of truth: the service return types are
 * inferred from them (`z.infer`) and `src/http/openapi.ts` registers the same
 * objects, so adding a field updates both the type and the published contract.
 */

export const orderInclude = {
  items: true,
  payments: { orderBy: { createdAt: 'asc' } },
  notifications: { orderBy: { enqueuedAt: 'asc' } },
  customer: true,
} satisfies Prisma.OrderInclude;

export type OrderWithRelations = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

const categorySchema = z.enum(['furniture', 'electronics']);
const countrySchema = z.string().length(2);
const currencySchema = z.enum(['GBP', 'EUR']);
const orderStatusSchema = z.enum(['PENDING', 'COMPLETED', 'EXPIRED', 'REFUNDED']);
const paymentStatusSchema = z.enum(['UNPAID', 'FAILED', 'PAID', 'EXPIRED', 'REFUNDED']);

export const orderItemDtoSchema = z.object({
  productId: z.string(),
  name: z.string(),
  category: categorySchema.nullable(),
  quantity: z.number().int(),
  unitPriceMinor: z.number().int(),
  lineSubtotalMinor: z.number().int(),
  lineDiscountMinor: z.number().int(),
  vatRateBp: z.number().int(),
  lineVatMinor: z.number().int(),
  lineTotalMinor: z.number().int(),
});

export const paymentAttemptDtoSchema = z.object({
  id: z.string(),
  type: z.enum(['CHARGE', 'REFUND']),
  outcome: z.enum(['SUCCESS', 'FAILURE']),
  idempotencyKey: z.string().nullable(),
  failureReason: z.string().nullable(),
  createdAt: z.string(),
});

export const notificationDtoSchema = z.object({
  id: z.string(),
  type: z.string(),
  status: z.enum(['QUEUED', 'SENT', 'FAILED']),
  attempts: z.number().int(),
  lastError: z.string().nullable(),
  enqueuedAt: z.string(),
  sentAt: z.string().nullable(),
});

export const orderDtoSchema = z.object({
  id: z.string(),
  number: z.string(),
  status: orderStatusSchema,
  paymentStatus: paymentStatusSchema,
  email: z.string(),
  deliveryCountry: countrySchema,
  currency: currencySchema,
  couponCode: z.string().nullable(),
  discountPercentage: z.number().nullable(),
  subtotalMinor: z.number().int(),
  discountMinor: z.number().int(),
  vatMinor: z.number().int(),
  totalMinor: z.number().int(),
  vatRateBp: z.number().int(),
  createdAt: z.string(),
  expiresAt: z.string(),
  paidAt: z.string().nullable(),
  refundedAt: z.string().nullable(),
  items: z.array(orderItemDtoSchema),
  payments: z.array(paymentAttemptDtoSchema),
  notifications: z.array(notificationDtoSchema),
  customer: z.object({
    id: z.string(),
    name: z.string(),
    completedOrdersCount: z.number().int(),
    abandonedOrdersCount: z.number().int(),
  }),
});

export const quoteLineDtoSchema = z.object({
  productId: z.string(),
  name: z.string(),
  category: categorySchema.nullable(),
  unitPriceMinor: z.number().int(),
  quantity: z.number().int(),
  lineSubtotalMinor: z.number().int(),
  lineDiscountMinor: z.number().int(),
  vatRateBp: z.number().int(),
  lineVatMinor: z.number().int(),
  lineTotalMinor: z.number().int(),
  available: z.boolean(),
  inStock: z.number().int(),
});

export const quoteDtoSchema = z.object({
  customer: z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    deliveryCountry: countrySchema,
    orderCurrency: currencySchema,
  }),
  currency: currencySchema,
  country: countrySchema,
  vatRateBp: z.number().int(),
  coupon: z
    .object({
      code: z.string(),
      discountPercentage: z.number(),
      category: categorySchema.nullable(),
    })
    .nullable(),
  subtotalMinor: z.number().int(),
  discountMinor: z.number().int(),
  vatMinor: z.number().int(),
  totalMinor: z.number().int(),
  lines: z.array(quoteLineDtoSchema),
});

export type OrderItemDto = z.infer<typeof orderItemDtoSchema>;
export type PaymentAttemptDto = z.infer<typeof paymentAttemptDtoSchema>;
export type NotificationDto = z.infer<typeof notificationDtoSchema>;
export type OrderDto = z.infer<typeof orderDtoSchema>;
export type QuoteResponseDto = z.infer<typeof quoteDtoSchema>;

export function toOrderDto(order: OrderWithRelations): OrderDto {
  return {
    id: order.id,
    number: order.number,
    status: order.status,
    paymentStatus: order.paymentStatus,
    email: order.email,
    deliveryCountry: order.deliveryCountry,
    currency: order.currency,
    couponCode: order.couponCode,
    discountPercentage: order.discountPercentage,
    subtotalMinor: order.subtotalMinor,
    discountMinor: order.discountMinor,
    vatMinor: order.vatMinor,
    totalMinor: order.totalMinor,
    vatRateBp: order.vatRateBp,
    createdAt: order.createdAt.toISOString(),
    expiresAt: order.expiresAt.toISOString(),
    paidAt: order.paidAt ? order.paidAt.toISOString() : null,
    refundedAt: order.refundedAt ? order.refundedAt.toISOString() : null,
    items: order.items.map((item) => ({
      productId: item.productId,
      name: item.name,
      category: item.category,
      quantity: item.quantity,
      unitPriceMinor: item.unitPriceMinor,
      lineSubtotalMinor: item.lineSubtotalMinor,
      lineDiscountMinor: item.lineDiscountMinor,
      vatRateBp: item.vatRateBp,
      lineVatMinor: item.lineVatMinor,
      lineTotalMinor: item.lineTotalMinor,
    })),
    payments: order.payments.map((payment) => ({
      id: payment.id,
      type: payment.type,
      outcome: payment.outcome,
      idempotencyKey: payment.idempotencyKey,
      failureReason: payment.failureReason,
      createdAt: payment.createdAt.toISOString(),
    })),
    notifications: order.notifications.map((notification) => ({
      id: notification.id,
      type: notification.type,
      status: notification.status,
      attempts: notification.attempts,
      lastError: notification.lastError,
      enqueuedAt: notification.enqueuedAt.toISOString(),
      sentAt: notification.sentAt ? notification.sentAt.toISOString() : null,
    })),
    customer: {
      id: order.customer.id,
      name: order.customer.name,
      completedOrdersCount: order.customer.completedOrdersCount,
      abandonedOrdersCount: order.customer.abandonedOrdersCount,
    },
  };
}
