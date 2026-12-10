import type { AppContext } from '../../context';
import { UnprocessableError } from '../../domain/errors';
import type { CountryDto } from './countries.dto';

/** Countries currently open for orders, with their standard VAT rate. */
export async function listActiveCountries(ctx: AppContext): Promise<CountryDto[]> {
  const countries = await ctx.db.country.findMany({
    where: { active: true },
    orderBy: { name: 'asc' },
  });

  return countries.map(({ code, name, vatRateBp }) => ({ code, name, vatRateBp }));
}

/**
 * Loads the delivery country used to price an order. A single primary-key read;
 * add a short-TTL cache here if this ever shows up in profiles.
 */
export async function getOrderableCountry(ctx: AppContext, code: string): Promise<CountryDto> {
  const country = await ctx.db.country.findUnique({ where: { code } });

  if (!country || !country.active) {
    throw new UnprocessableError(
      'COUNTRY_NOT_SUPPORTED',
      `Orders are not currently supported for delivery country ${code}`,
    );
  }

  return { code: country.code, name: country.name, vatRateBp: country.vatRateBp };
}
