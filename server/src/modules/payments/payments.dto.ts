import { z } from 'zod';
import { orderDtoSchema } from '../orders/orders.dto';

/** Response contract for a simulated payment; also registered in the OpenAPI document. */
export const paymentResultDtoSchema = z.object({
  replay: z.boolean(),
  outcome: z.enum(['SUCCESS', 'FAILURE']),
  order: orderDtoSchema,
});

export type PaymentResult = z.infer<typeof paymentResultDtoSchema>;
