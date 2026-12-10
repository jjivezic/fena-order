import { Card } from '@/shared/ui';
import { addVat, formatMinor } from '@/shared/lib/money';
import type { Country, Currency } from '@/shared/types';
import { isSellable, priceFor, type Product } from '../types';

interface ProductCardProps {
  product: Product;
  currency: Currency;
  country: Country;
  /** VAT rate of the delivery country in basis points; null while reference data loads. */
  vatRateBp: number | null;
  inCart: number;
  onAdd: () => void;
}

export function ProductCard({ product, currency, country, vatRateBp, inCart, onAdd }: ProductCardProps) {
  const price = priceFor(product, currency);
  const sellable = isSellable(product);

  return (
    <Card as="article" className="flex flex-col">
      <div className="flex items-start justify-between gap-2">
        <h2 className="font-semibold">{product.name}</h2>
        {product.category ? (
          <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
            {product.category}
          </span>
        ) : null}
      </div>
      <p className="mt-1 text-sm text-slate-600">{product.shortDescription}</p>

      <p className="mt-3 text-lg font-semibold">
        {price === null ? (
          <span className="text-sm font-normal text-rose-600">Not available in {currency}</span>
        ) : (
          <>
            {formatMinor(price, currency)}
            <span className="ml-1 text-xs font-normal text-slate-500">excl. VAT</span>
            {vatRateBp !== null ? (
              <span className="block text-sm font-normal text-slate-600">
                {formatMinor(addVat(price, vatRateBp), currency)} incl. VAT ({country})
              </span>
            ) : null}
          </>
        )}
      </p>

      <p className="mt-1 text-xs text-slate-500">
        {product.inStock > 0
          ? `${product.inStock} in stock`
          : product.allowSellingWhenOutOfStock
            ? 'Out of stock · back-order available'
            : 'Out of stock'}
      </p>

      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          className="btn-add flex-1"
          disabled={!sellable || price === null}
          onClick={onAdd}
        >
          Add to cart
        </button>
        {inCart > 0 ? (
          <span className="text-xs font-semibold text-slate-600">{inCart} in cart</span>
        ) : null}
      </div>
    </Card>
  );
}
