import { Router } from 'express';
import type { AppContext } from '../../context';
import { createProductController } from './products.controller';

/** Mounted at `/api/products`; paths here are relative to that prefix. */
export function createProductRouter(ctx: AppContext): Router {
  const router = Router();
  const controller = createProductController(ctx);

  router.get('/', controller.list);

  return router;
}
