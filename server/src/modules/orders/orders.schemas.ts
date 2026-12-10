import { z } from 'zod';

export const orderItemSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().positive().max(999),
});

export const orderInputSchema = z.object({
  email: z.string().email(),
  items: z.array(orderItemSchema).min(1).max(50),
  couponCode: z.string().trim().min(1).max(64).nullish(),
});

export const listOrdersQuerySchema = z.object({
  status: z.enum(['PENDING', 'COMPLETED', 'EXPIRED', 'REFUNDED']).optional(),
  paymentStatus: z.enum(['UNPAID', 'FAILED', 'PAID', 'EXPIRED', 'REFUNDED']).optional(),
  email: z.string().email().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

export const orderIdParamsSchema = z.object({
  id: z.string().min(1),
});

export const paymentBodySchema = z.object({
  outcome: z.enum(['SUCCESS', 'FAILURE']),
  idempotencyKey: z.string().min(1).max(128).nullish(),
});

export const customerLookupQuerySchema = z.object({
  email: z.string().email(),
});
