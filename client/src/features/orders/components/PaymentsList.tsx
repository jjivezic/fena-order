import { Card } from '@/shared/ui';
import { formatDateTime } from '@/shared/lib/date';
import type { Payment } from '../types';

export function PaymentsList({ payments }: { payments: Payment[] }) {
  return (
    <Card title="Payments">
      {payments.length === 0 ? (
        <p className="mt-2 text-sm text-slate-500">No payment attempts yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-slate-100 text-sm">
          {payments.map((payment) => (
            <li key={payment.id} className="flex flex-wrap items-center gap-2 py-2">
              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                {payment.type}
              </span>
              <span
                className={`rounded px-2 py-0.5 text-xs font-semibold ${
                  payment.outcome === 'SUCCESS'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {payment.outcome}
              </span>
              <span className="text-slate-600">{formatDateTime(payment.createdAt)}</span>
              {payment.failureReason ? (
                <span className="text-xs text-slate-500">{payment.failureReason}</span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
