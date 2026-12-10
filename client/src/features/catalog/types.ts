import type { Category, Currency } from '@/shared/types';

export interface Product {
  id: string;
  name: string;
  shortDescription: string;
  inStock: number;
  allowSellingWhenOutOfStock: boolean;
  category: Category | null;
  prices: {
    gbpMinor: number | null;
    eurMinor: number | null;
  };
}

export function priceFor(product: Product, currency: Currency): number | null {
  return currency === 'GBP' ? product.prices.gbpMinor : product.prices.eurMinor;
}

export function isSellable(product: Product): boolean {
  return product.allowSellingWhenOutOfStock || product.inStock > 0;
}
