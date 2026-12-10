import type { AppContext } from '../../context';
import type { ProductDto } from './products.dto';

export async function listProducts(ctx: AppContext): Promise<ProductDto[]> {
  const products = await ctx.db.product.findMany({ orderBy: { name: 'asc' } });

  return products.map((product) => ({
    id: product.id,
    name: product.name,
    shortDescription: product.shortDescription,
    inStock: product.inStock,
    allowSellingWhenOutOfStock: product.allowSellingWhenOutOfStock,
    category: product.category,
    prices: {
      gbpMinor: product.priceGbpMinor,
      eurMinor: product.priceEurMinor,
    },
  }));
}
