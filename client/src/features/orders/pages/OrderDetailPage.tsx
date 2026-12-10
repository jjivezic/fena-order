import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Card, ErrorNotice } from '@/shared/ui';
import { formatCountdown, formatDateTime } from '@/shared/lib/date';
import { formatBp } from '@/shared/lib/money';
import { LineItemsTable } from '../components/LineItemsTable';
import { OrderTotals } from '../components/OrderTotals';
import { PaymentActions } from '../components/PaymentActions';
import { PaymentsList } from '../components/PaymentsList';
import { PaymentStatusBadge, StatusBadge } from '../components/StatusBadge';
import { useOrder } from '../hooks';
import { orderActions } from '../status';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-slate-500">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

export function OrderDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const order = useOrder(id);

  // A real value, not a dummy tick: the React Compiler memoizes render results by
  // their dependencies, so a counter nobody reads would leave the countdown and the
  // "window closed" flag frozen at their first render.
  const [now, setNow] = useState(() => Date.now());
  const isPending = order.data?.status === 'PENDING';

  useEffect(() => {
    if (!isPending) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [isPending]);

  if (order.isLoading) {
    return <p className="text-sm text-slate-500">Loading order…</p>;
  }

  if (order.error || !order.data) {
    return (
      <div className="space-y-3">
        <ErrorNotice error={order.error ?? new Error('Order not found')} />
        <Link className="btn-secondary" to="/orders">
          Back to orders
        </Link>
      </div>
    );
  }

  const data = order.data;
  const { windowClosed } = orderActions(data, now);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link className="py-2 text-sm text-brand-700 hover:underline" to="/orders">
          ← My orders
        </Link>
        <h1 className="font-mono text-lg font-bold">{data.number}</h1>
        <StatusBadge status={data.status} />
        <PaymentStatusBadge status={data.paymentStatus} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* On mobile the totals + actions come first so paying never needs a long scroll. */}
        <div className="order-2 space-y-4 lg:order-1">
          <Card title="Order details">
            <dl className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
              <Field label="Customer">{data.customer.name}</Field>
              <Field label="Email">{data.email}</Field>
              <Field label="Delivery country">
                {data.deliveryCountry} · VAT {formatBp(data.vatRateBp)}
              </Field>
              <Field label="Currency">{data.currency}</Field>
              <Field label="Created">{formatDateTime(data.createdAt)}</Field>
              <Field label="Payment window">
                {data.status === 'PENDING'
                  ? windowClosed
                    ? 'Closed'
                    : `Closes in ${formatCountdown(data.expiresAt, now)}`
                  : `Closed ${formatDateTime(data.expiresAt)}`}
              </Field>
              {data.paidAt ? <Field label="Paid at">{formatDateTime(data.paidAt)}</Field> : null}
              {data.refundedAt ? (
                <Field label="Refunded at">{formatDateTime(data.refundedAt)}</Field>
              ) : null}
              {data.couponCode ? (
                <Field label="Coupon">
                  {data.couponCode} ({data.discountPercentage}%)
                </Field>
              ) : null}
            </dl>
          </Card>

          <Card title="Items">
            <LineItemsTable lines={data.items} currency={data.currency} />
          </Card>

          <PaymentsList payments={data.payments} />
        </div>

        <aside className="order-1 space-y-4 lg:order-2">
          <OrderTotals
            title="Totals"
            currency={data.currency}
            subtotalMinor={data.subtotalMinor}
            discountMinor={data.discountMinor}
            vatMinor={data.vatMinor}
            vatRateBp={data.vatRateBp}
            totalMinor={data.totalMinor}
          />
          <PaymentActions order={data} now={now} />
          <Card title="Customer history">
            <p className="mt-2 text-sm text-slate-600">
              Paid orders: <strong>{data.customer.completedOrdersCount}</strong>
              <br />
              Expired/Unpaid: <strong>{data.customer.abandonedOrdersCount}</strong>
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
