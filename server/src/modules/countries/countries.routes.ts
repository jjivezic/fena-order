import { Router } from 'express';
import type { AppContext } from '../../context';
import { createCountryController } from './countries.controller';

/** Mounted at `/api/countries`. */
export function createCountryRouter(ctx: AppContext): Router {
  const router = Router();
  const controller = createCountryController(ctx);

  router.get('/', controller.list);

  return router;
}
