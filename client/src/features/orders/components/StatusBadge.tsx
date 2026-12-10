import type { OrderStatus, PaymentStatus } from '../types';
import {
  ORDER_STATUS_LABEL,
  ORDER_STATUS_STYLE,
  PAYMENT_STATUS_LABEL,
  PAYMENT_STATUS_STYLE,
} from '../status';

const base = 'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset';

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`${base} ${ORDER_STATUS_STYLE[status]}`}>{ORDER_STATUS_LABEL[status]}</span>;
}

/** Payment state of the order - rendered next to, and independently of, the order status. */
export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <span className={`${base} ${PAYMENT_STATUS_STYLE[status]}`}>{PAYMENT_STATUS_LABEL[status]}</span>
  );
}
