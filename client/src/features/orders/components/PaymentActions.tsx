import { Card, ErrorNotice } from '@/shared/ui';
import { usePayOrder, useRefundOrder } from '../hooks';
import { orderActions } from '../status';
import type { Order } from '../types';

/** Pay / fail / refund controls plus the explanatory state messages. */
export function PaymentActions({ order, now }: { order: Order; now: number }) {
  const pay = usePayOrder(order.id);
  const refund = useRefundOrder(order.id);
  const { canPay, canRefund, windowClosed } = orderActions(order, now);

  const runPayment = (outcome: 'SUCCESS' | 'FAILURE') =>
    pay.mutate({ outcome, idempotencyKey: crypto.randomUUID() });

  return (
    <Card title="Actions">
      {order.status === 'PENDING' ? (
        <div className="mt-3 space-y-2">
          <button
            type="button"
            className="btn-success w-full"
            disabled={!canPay || pay.isPending}
            onClick={() => runPayment('SUCCESS')}
          >
            Simulate successful payment
          </button>
          <button
            type="button"
            className="btn-warning w-full"
            disabled={!canPay || pay.isPending}
            onClick={() => runPayment('FAILURE')}
          >
            Simulate failed payment
          </button>
          {windowClosed ? (
            <p className="text-xs text-amber-700">
              The payment window has closed. The sweeper will expire this order shortly.
            </p>
          ) : null}
        </div>
      ) : null}

      {canRefund ? (
        <button
          type="button"
          className="btn-danger mt-3 w-full"
          disabled={refund.isPending}
          onClick={() => refund.mutate()}
        >
          {refund.isPending ? 'Refunding…' : 'Refund order (full)'}
        </button>
      ) : null}

      {order.status === 'EXPIRED' ? (
        <p className="mt-3 text-sm text-slate-600">
          This order expired because it was not paid in time. The reserved stock has been released.
        </p>
      ) : null}

      {order.paymentStatus === 'FAILED' && order.status === 'PENDING' ? (
        <p className="mt-3 text-sm text-rose-700">
          The last payment attempt was declined. You can try again until the payment window closes.
        </p>
      ) : null}

      {order.status === 'REFUNDED' ? (
        <p className="mt-3 text-sm text-slate-600">This order has been fully refunded.</p>
      ) : null}

      <div className="mt-3 space-y-2">
        <ErrorNotice error={pay.error} />
        <ErrorNotice error={refund.error} />
      </div>
    </Card>
  );
}
