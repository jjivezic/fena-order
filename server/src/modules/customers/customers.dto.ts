import { z } from 'zod';

/** Response contract for the customer lookup; also registered in the OpenAPI document. */
export const customerCouponDtoSchema = z.object({
  code: z.string(),
  expired: z.boolean(),
  discountPercentage: z.number(),
  category: z.enum(['furniture', 'electronics']).nullable(),
  used: z.boolean(),
});

export const customerDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  deliveryCountry: z.string(),
  orderCurrency: z.enum(['GBP', 'EUR']),
  completedOrdersCount: z.number().int(),
  abandonedOrdersCount: z.number().int(),
  coupons: z.array(customerCouponDtoSchema),
});

export type CustomerCouponDto = z.infer<typeof customerCouponDtoSchema>;
export type CustomerDto = z.infer<typeof customerDtoSchema>;
