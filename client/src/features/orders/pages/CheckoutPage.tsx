import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useCart } from '@/features/cart';
import { useCustomer, useSession } from '@/features/customer';
import { Card, ErrorNotice } from '@/shared/ui';
import { CouponPicker } from '../components/CouponPicker';
import { LineItemsTable } from '../components/LineItemsTable';
import { OrderTotals } from '../components/OrderTotals';
import { useCreateOrder, useQuote } from '../hooks';
import type { OrderInput } from '../types';

export function CheckoutPage() {
  const { email } = useSession();
  const cart = useCart();
  const navigate = useNavigate();
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);

  const orderInput: OrderInput | null =
    email && cart.items.length > 0 ? { email, items: cart.items, couponCode: appliedCoupon } : null;

  const customer = useCustomer(email);
  const quote = useQuote(orderInput);
  const createOrder = useCreateOrder();

  if (!email) return <Navigate to="/" replace />;

  if (cart.items.length === 0) {
    return (
      <div className="card mx-auto max-w-lg text-center">
        <h1 className="text-lg font-semibold">Your cart is empty</h1>
        <p className="mt-1 text-sm text-slate-600">Add a product before checking out.</p>
        <Link className="btn-primary mt-4" to="/products">
          Browse products
        </Link>
      </div>
    );
  }

  const unavailable = (quote.data?.lines ?? []).filter((line) => !line.available);
  const currency = quote.data?.currency ?? 'GBP';
  const coupon = quote.data?.coupon ?? null;

  const placeOrder = () => {
    if (!orderInput) return;
    createOrder.mutate(orderInput, {
      onSuccess: (order) => {
        cart.clear();
        navigate(`/orders/${order.id}`);
      },
    });
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section className="space-y-4">
        <div>
          <h1 className="text-xl font-bold">Checkout</h1>
          <p className="text-sm text-slate-600">
            Ordering as <span className="font-medium">{email}</span>
          </p>
        </div>

        <Card title="Review your order">
          {quote.data ? (
            <LineItemsTable lines={quote.data.lines} currency={currency} totalLabel="Line total" />
          ) : (
            <p className="mt-3 text-sm text-slate-500">Calculating…</p>
          )}
          {/* Fixed height, so the hint appearing does not shift the table. */}
          <p className="mt-2 h-4 text-xs text-slate-400" aria-live="polite">
            {quote.isPlaceholderData ? 'Updating price…' : ''}
          </p>
          <ErrorNotice error={quote.error} />
        </Card>

        <CouponPicker
          coupons={customer.data?.coupons ?? []}
          applied={appliedCoupon}
          appliedSummary={
            coupon
              ? `Coupon ${coupon.code} applied (${coupon.discountPercentage}% off${
                  coupon.category ? `, ${coupon.category} only` : ''
                }).`
              : null
          }
          onApply={setAppliedCoupon}
        />
      </section>

      <aside className="h-fit space-y-4 lg:sticky lg:top-4">
        {quote.data ? (
          <OrderTotals
            title="Totals"
            currency={currency}
            subtotalMinor={quote.data.subtotalMinor}
            discountMinor={quote.data.discountMinor}
            discountLabel={coupon ? ` (${coupon.code} · ${coupon.discountPercentage}%)` : ''}
            vatMinor={quote.data.vatMinor}
            vatRateBp={quote.data.vatRateBp}
            country={quote.data.country}
            totalMinor={quote.data.totalMinor}
            totalLabel="Total payable"
          >
            <CheckoutActions
              unavailableCount={unavailable.length}
              pending={createOrder.isPending}
              onPlace={placeOrder}
              error={createOrder.error}
            />
          </OrderTotals>
        ) : (
          <Card title="Totals">
            <p className="mt-3 text-sm text-slate-500">Waiting for pricing…</p>
          </Card>
        )}
      </aside>
    </div>
  );
}

function CheckoutActions(props: {
  unavailableCount: number;
  pending: boolean;
  onPlace: () => void;
  error: unknown;
}) {
  return (
    <>
      {props.unavailableCount > 0 ? (
        <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
          Some items are out of stock and cannot be ordered. Remove them from the cart to continue.
        </p>
      ) : null}
      <button
        type="button"
        className="btn-primary mt-4 w-full"
        disabled={props.unavailableCount > 0 || props.pending}
        onClick={props.onPlace}
      >
        {props.pending ? 'Placing order…' : 'Place order'}
      </button>
      <div className="mt-3">
        <ErrorNotice error={props.error} />
      </div>
      <p className="mt-3 text-xs text-slate-400">
        After placing the order you have a limited time to pay before it expires automatically.
      </p>
    </>
  );
}
