import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useOrders } from '../hooks';
import type { OrderStatus } from '../types';
import { ErrorNotice } from '@/shared/ui';
import { PaymentStatusBadge, StatusBadge } from '../components/StatusBadge';
import { formatDateTime } from '@/shared/lib/date';
import { formatMinor } from '@/shared/lib/money';
import { useSession } from '@/features/customer';

const FILTERS: Array<{ label: string; value: OrderStatus | undefined }> = [
  { label: 'All', value: undefined },
  { label: 'Awaiting payment', value: 'PENDING' },
  { label: 'Completed', value: 'COMPLETED' },
  { label: 'Refunded', value: 'REFUNDED' },
  { label: 'Expired', value: 'EXPIRED' },
];

export function OrdersPage() {
  const [filter, setFilter] = useState<OrderStatus | undefined>(undefined);
  const { email } = useSession();
  const orders = useOrders(email, filter);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">My orders</h1>
        <p className="text-sm text-slate-600">
          Orders for {email ?? 'your account'}. The list refreshes when you return to this tab, and at least once a minute, so background expiry stays visible.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((entry) => (
          <button
            key={entry.label}
            type="button"
            onClick={() => setFilter(entry.value)}
            className={`rounded-full px-3 py-2 text-xs font-semibold sm:py-1 ${
              filter === entry.value
                ? 'bg-brand-600 text-white'
                : 'border border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {entry.label}
          </button>
        ))}
      </div>

      <ErrorNotice error={orders.error} />

      <div className="card p-3 sm:p-0">
        <table className="table-base stack-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Order status</th>
              <th>Payment</th>
              <th className="whitespace-nowrap">Created</th>
              <th className="whitespace-nowrap text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {(orders.data ?? []).map((order) => (
              <tr key={order.id} className="hover:bg-slate-50">
                <td data-label="Order" className="cell-title">
                  <Link className="font-mono text-sm font-medium text-brand-700 hover:underline" to={`/orders/${order.id}`}>
                    {order.number}
                  </Link>
                </td>
                <td data-label="Order status">
                  <StatusBadge status={order.status} />
                </td>
                <td data-label="Payment">
                  <PaymentStatusBadge status={order.paymentStatus} />
                </td>
                <td data-label="Created" className="whitespace-nowrap text-sm text-slate-600">
                  {formatDateTime(order.createdAt)}
                </td>
                <td
                  data-label="Total"
                  className="num tabular-nums whitespace-nowrap text-sm font-medium"
                >
                  {formatMinor(order.totalMinor, order.currency)}
                </td>
              </tr>
            ))}

            {orders.data && orders.data.length === 0 ? (
              <tr>
                <td className="justify-center py-8 text-center text-sm text-slate-500" colSpan={5}>
                  No orders yet. <Link className="text-brand-700 underline" to="/products">Create one</Link>.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
