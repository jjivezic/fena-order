import { Router } from 'express';
import type { AppContext } from '../../context';
import { createPaymentController } from './payments.controller';

/**
 * Mounted at `/api/orders`, so this module adds the money-movement sub-resources
 * of an order: `POST /api/orders/:id/payment` and `POST /api/orders/:id/refund`.
 */
export function createPaymentRouter(ctx: AppContext): Router {
  const router = Router();
  const controller = createPaymentController(ctx);

  router.post('/:id/payment', controller.pay);
  router.post('/:id/refund', controller.refund);

  return router;
}
