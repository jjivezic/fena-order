import { z } from 'zod';

/** Response contract for the country list; also registered in the OpenAPI document. */
export const countryDtoSchema = z.object({
  code: z.string(),
  name: z.string(),
  /** Standard VAT rate in basis points (2000 = 20%). */
  vatRateBp: z.number().int(),
});

export type CountryDto = z.infer<typeof countryDtoSchema>;
