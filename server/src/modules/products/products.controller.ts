import type { Request, Response } from 'express';
import type { AppContext } from '../../context';
import { listProducts } from './products.service';

export interface ProductController {
  list(req: Request, res: Response): Promise<void>;
}

/** HTTP layer for the catalogue; the service owns the data access. */
export function createProductController(ctx: AppContext): ProductController {
  return {
    list: async (_req, res) => {
      res.json(await listProducts(ctx));
    },
  };
}
