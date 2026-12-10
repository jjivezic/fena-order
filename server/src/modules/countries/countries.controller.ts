import type { Request, Response } from 'express';
import type { AppContext } from '../../context';
import { listActiveCountries } from './countries.service';

export interface CountryController {
  list(req: Request, res: Response): Promise<void>;
}

/** HTTP layer for the country reference data; the service owns the query. */
export function createCountryController(ctx: AppContext): CountryController {
  return {
    list: async (_req, res) => {
      res.json(await listActiveCountries(ctx));
    },
  };
}
