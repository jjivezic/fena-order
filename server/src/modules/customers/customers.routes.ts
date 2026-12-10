import { Router } from 'express';
import type { AppContext } from '../../context';
import { createCustomerController } from './customers.controller';

/** Mounted at `/api/customers`. */
export function createCustomerRouter(ctx: AppContext): Router {
  const router = Router();
  const controller = createCustomerController(ctx);

  router.get('/', controller.lookup);

  return router;
}
