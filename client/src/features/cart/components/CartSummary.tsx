import { Link } from 'react-router-dom';
import { Card, QuantityStepper } from '@/shared/ui';
import { formatMinor } from '@/shared/lib/money';
import type { Currency } from '@/shared/types';
import type { Product } from '@/features/catalog';
import { priceFor } from '@/features/catalog';
import { useCart } from '../cart';

interface CartSummaryProps {
  products: Product[];
  currency: Currency;
}

/** Sidebar cart on the products page. Prices here are indicative; checkout re-prices on the server. */
export function CartSummary({ products, currency }: CartSummaryProps) {
  const cart = useCart();

  return (
    <Card as="aside" id="cart" title="Your cart" className="h-fit lg:sticky lg:top-4">
      {cart.items.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">Nothing here yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-100">
          {cart.items.map((item) => {
            const product = products.find((entry) => entry.id === item.productId);
            const price = product ? priceFor(product, currency) : null;

            return (
              <li key={item.productId} className="py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{product?.name ?? item.productId}</span>
                  <button
                    type="button"
                    className="btn-remove"
                    onClick={() => cart.removeItem(item.productId)}
                  >
                    remove
                  </button>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <QuantityStepper
                    value={item.quantity}
                    onChange={(next) => cart.setQuantity(item.productId, next)}
                  />
                  <span className="text-sm text-slate-600">
                    {price === null ? '—' : formatMinor(price * item.quantity, currency)}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Link
        to="/checkout"
        className={`btn-primary mt-4 w-full ${cart.items.length === 0 ? 'pointer-events-none opacity-50' : ''}`}
      >
        Go to checkout
      </Link>
      <p className="mt-2 text-xs text-slate-400">
        Final VAT, discounts and totals are calculated at checkout.
      </p>
    </Card>
  );
}
