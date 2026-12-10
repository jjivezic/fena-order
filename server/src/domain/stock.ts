export interface StockInfo {
  inStock: number;
  allowSellingWhenOutOfStock: boolean;
}

/**
 * A product can be ordered when it has enough stock, or when the product is
 * explicitly allowed to be sold while out of stock (back-order). In the latter
 * case stock is still decremented and may become negative - which is recorded
 * as back-ordered inventory rather than rejected.
 */
export function isSellable(product: StockInfo, quantity: number): boolean {
  if (quantity <= 0) return false;
  return product.allowSellingWhenOutOfStock || product.inStock >= quantity;
}
