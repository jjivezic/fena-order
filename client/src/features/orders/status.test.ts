import { describe, expect, it } from 'vitest';
import {
  ORDER_STATUS_LABEL,
  ORDER_STATUS_STYLE,
  PAYMENT_STATUS_LABEL,
  PAYMENT_STATUS_STYLE,
  orderActions,
} from './status';
import type { OrderStatus, PaymentStatus } from './types';

const NOW = new Date('2026-12-08T10:00:00Z').getTime();
const OPEN = '2026-12-08T10:05:00Z';
const CLOSED = '2026-12-08T09:55:00Z';

const actions = (status: OrderStatus, paymentStatus: PaymentStatus, expiresAt = OPEN) =>
  orderActions({ status, paymentStatus, expiresAt }, NOW);

describe('orderActions', () => {
  it('allows paying a pending unpaid order inside the payment window', () => {
    expect(actions('PENDING', 'UNPAID')).toMatchObject({ canPay: true, canRefund: false });
  });

  it('allows retrying after a failed payment while the window is open', () => {
    expect(actions('PENDING', 'FAILED').canPay).toBe(true);
  });

  it('blocks paying once the window has closed, even before the sweeper expires it', () => {
    expect(actions('PENDING', 'UNPAID', CLOSED)).toMatchObject({
      canPay: false,
      windowClosed: true,
    });
  });

  it('treats the exact expiry instant as closed', () => {
    expect(actions('PENDING', 'UNPAID', new Date(NOW).toISOString()).canPay).toBe(false);
  });

  it('allows a refund only for completed, paid orders', () => {
    expect(actions('COMPLETED', 'PAID')).toMatchObject({ canPay: false, canRefund: true });
    expect(actions('REFUNDED', 'REFUNDED')).toMatchObject({ canPay: false, canRefund: false });
  });

  it('offers nothing on an expired order', () => {
    expect(actions('EXPIRED', 'EXPIRED')).toMatchObject({ canPay: false, canRefund: false });
  });
});

describe('status presentation', () => {
  it('has a label and style for every order and payment status', () => {
    const orderStatuses: OrderStatus[] = ['PENDING', 'COMPLETED', 'EXPIRED', 'REFUNDED'];
    const paymentStatuses: PaymentStatus[] = ['UNPAID', 'FAILED', 'PAID', 'EXPIRED', 'REFUNDED'];

    for (const status of orderStatuses) {
      expect(ORDER_STATUS_LABEL[status]).toBeTruthy();
      expect(ORDER_STATUS_STYLE[status]).toBeTruthy();
    }
    for (const status of paymentStatuses) {
      expect(PAYMENT_STATUS_LABEL[status]).toBeTruthy();
      expect(PAYMENT_STATUS_STYLE[status]).toBeTruthy();
    }
  });
});
