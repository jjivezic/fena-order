import { Link, Navigate } from 'react-router-dom';
import { CartSummary, StickyCartBar, useCart } from '@/features/cart';
import { useCountries, useCustomer, useSession } from '@/features/customer';
import { ErrorNotice } from '@/shared/ui';
import type { Currency } from '@/shared/types';
import { ProductCard } from '../components/ProductCard';
import { useProducts } from '../hooks';

export function ProductsPage() {
  const { email } = useSession();
  const customer = useCustomer(email);
  const countries = useCountries();
  const products = useProducts();
  const cart = useCart();

  if (!email) {
    return <Navigate to="/" replace />;
  }

  const currency: Currency = customer.data?.orderCurrency ?? 'GBP';
  const country = customer.data?.deliveryCountry ?? '';
  const vatRateBp = countries.data?.find((entry) => entry.code === country)?.vatRateBp ?? null;

  if (customer.error) {
    return (
      <div className="space-y-4">
        <ErrorNotice error={customer.error} />
        <Link className="btn-secondary" to="/">
          Choose a customer
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold">Products</h1>
            <p className="text-sm text-slate-600">
              {customer.data ? (
                <>
                  {customer.data.name} · delivers to {customer.data.deliveryCountry} · pays in{' '}
                  {customer.data.orderCurrency}
                </>
              ) : (
                'Loading customer…'
              )}
            </p>
          </div>
          {customer.data && customer.data.coupons.length > 0 ? (
            <p className="text-xs text-slate-500">
              Coupons: {customer.data.coupons.map((coupon) => coupon.code).join(', ')}
            </p>
          ) : null}
        </div>

        {products.isLoading ? <p className="text-sm text-slate-500">Loading products…</p> : null}
        <ErrorNotice error={products.error} />

        <div className="grid gap-3 sm:grid-cols-2">
          {(products.data ?? []).map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              currency={currency}
              country={country}
              vatRateBp={vatRateBp}
              inCart={cart.items.find((item) => item.productId === product.id)?.quantity ?? 0}
              onAdd={() => cart.addItem(product.id)}
            />
          ))}
        </div>
      </section>

      <CartSummary products={products.data ?? []} currency={currency} />
      <StickyCartBar />
    </div>
  );
}
