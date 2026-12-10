import { z } from 'zod';

/** Response contract for the catalogue; also registered in the OpenAPI document. */
export const productDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  shortDescription: z.string(),
  inStock: z.number().int(),
  allowSellingWhenOutOfStock: z.boolean(),
  category: z.enum(['furniture', 'electronics']).nullable(),
  prices: z.object({
    gbpMinor: z.number().int().nullable(),
    eurMinor: z.number().int().nullable(),
  }),
});

export type ProductDto = z.infer<typeof productDtoSchema>;
