import { Router } from 'express';
import type { AppContext } from '../../context';
import { createOrderController } from './orders.controller';

/**
 * Mounted at `/api/orders`. This file only wires HTTP paths to controller
 * methods; the OpenAPI document is generated from the Zod schemas in
 * `src/http/openapi.ts`, so no annotations are needed here.
 */
export function createOrderRouter(ctx: AppContext): Router {
  const router = Router();
  const controller = createOrderController(ctx);

  router.get('/', controller.list);

  // Registered before `/:id` so the literal path always wins.
  router.post('/quote', controller.quote);

  router.post('/', controller.create);

  router.get('/:id', controller.get);

  return router;
}
