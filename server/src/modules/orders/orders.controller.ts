import type { Request, Response } from 'express';
import type { AppContext } from '../../context';
import {
  listOrdersQuerySchema,
  orderIdParamsSchema,
  orderInputSchema,
} from './orders.schemas';
import {
  createOrder,
  getOrder,
  listOrders,
  quoteOrder,
} from './orders.service';

export interface OrderController {
  list(req: Request, res: Response): Promise<void>;
  get(req: Request, res: Response): Promise<void>;
  quote(req: Request, res: Response): Promise<void>;
  create(req: Request, res: Response): Promise<void>;
}

/**
 * HTTP layer for the orders module: parse the request, call the service,
 * choose the status code and response body. Business rules live in the service
 * and domain layers.
 */
export function createOrderController(ctx: AppContext): OrderController {
  return {
    list: async (req, res) => {
      const query = listOrdersQuerySchema.parse(req.query);
      res.json(
        await listOrders(ctx, {
          status: query.status,
          paymentStatus: query.paymentStatus,
          email: query.email,
          limit: query.limit,
        }),
      );
    },

    get: async (req, res) => {
      const { id } = orderIdParamsSchema.parse(req.params);
      res.json(await getOrder(ctx, id));
    },

    quote: async (req, res) => {
      const input = orderInputSchema.parse(req.body);
      res.json(await quoteOrder(ctx, input));
    },

    create: async (req, res) => {
      const input = orderInputSchema.parse(req.body);
      const order = await createOrder(ctx, input);
      res.status(201).json(order);
    },
  };
}
