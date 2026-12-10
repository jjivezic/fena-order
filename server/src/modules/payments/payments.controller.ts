import type { Request, Response } from 'express';
import type { AppContext } from '../../context';
import { orderIdParamsSchema, paymentBodySchema } from '../orders/orders.schemas';
import { payOrder, refundOrder } from './payments.service';

export interface PaymentController {
  pay(req: Request, res: Response): Promise<void>;
  refund(req: Request, res: Response): Promise<void>;
}

/** HTTP layer for simulated charges and full refunds. */
export function createPaymentController(ctx: AppContext): PaymentController {
  return {
    pay: async (req, res) => {
      const { id } = orderIdParamsSchema.parse(req.params);
      const body = paymentBodySchema.parse(req.body);

      const result = await payOrder(ctx, id, {
        outcome: body.outcome,
        idempotencyKey: body.idempotencyKey ?? null,
      });

      res.json(result);
    },

    refund: async (req, res) => {
      const { id } = orderIdParamsSchema.parse(req.params);
      res.json(await refundOrder(ctx, id));
    },
  };
}
