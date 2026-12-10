import type { Request, Response } from 'express';
import type { AppContext } from '../../context';
import { customerLookupQuerySchema } from '../orders/orders.schemas';
import { getCustomerByEmail } from './customers.service';

export interface CustomerController {
  lookup(req: Request, res: Response): Promise<void>;
}

/** HTTP layer for the customer lookup used to start an order. */
export function createCustomerController(ctx: AppContext): CustomerController {
  return {
    lookup: async (req, res) => {
      const { email } = customerLookupQuerySchema.parse(req.query);
      res.json(await getCustomerByEmail(ctx, email));
    },
  };
}
