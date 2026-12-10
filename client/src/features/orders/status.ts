import type { OrderStatus, PaymentStatus } from './types';

/** Order lifecycle (where the order is), separate from the payment state. */
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: 'Awaiting payment',
  COMPLETED: 'Completed',
  EXPIRED: 'Expired',
  REFUNDED: 'Refunded',
};

export const ORDER_STATUS_STYLE: Record<OrderStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-800 ring-amber-200',
  COMPLETED: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  EXPIRED: 'bg-slate-200 text-slate-700 ring-slate-300',
  REFUNDED: 'bg-sky-100 text-sky-800 ring-sky-200',
};

/** Payment state (where the money is). */
export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  UNPAID: 'Unpaid',
  FAILED: 'Payment failed',
  PAID: 'Paid',
  EXPIRED: 'Payment expired',
  REFUNDED: 'Refunded',
};

export const PAYMENT_STATUS_STYLE: Record<PaymentStatus, string> = {
  UNPAID: 'bg-amber-50 text-amber-700 ring-amber-200',
  FAILED: 'bg-rose-100 text-rose-800 ring-rose-200',
  PAID: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  EXPIRED: 'bg-slate-100 text-slate-600 ring-slate-200',
  REFUNDED: 'bg-sky-50 text-sky-700 ring-sky-200',
};

/** Pure rules for which actions an order currently allows. */
export function orderActions(
  order: { status: OrderStatus; paymentStatus: PaymentStatus; expiresAt: string },
  now: number = Date.now(),
) {
  const windowClosed = new Date(order.expiresAt).getTime() <= now;
  const unpaid = order.paymentStatus === 'UNPAID' || order.paymentStatus === 'FAILED';
  return {
    windowClosed,
    canPay: order.status === 'PENDING' && unpaid && !windowClosed,
    canRefund: order.status === 'COMPLETED' && order.paymentStatus === 'PAID',
  };
}
