import { request } from '@/shared/api/http';
import type {
  Order,
  OrderInput,
  OrderStatus,
  PaymentOutcome,
  PaymentResponse,
  Quote,
} from './types';

export const ordersApi = {
  quote: (input: OrderInput) =>
    request<Quote>('/orders/quote', { method: 'POST', body: JSON.stringify(input) }),

  create: (input: OrderInput) =>
    request<Order>('/orders', { method: 'POST', body: JSON.stringify(input) }),

  list: (email: string, status?: OrderStatus) => {
    const params = new URLSearchParams({ email });
    if (status) params.set('status', status);
    return request<Order[]>(`/orders?${params.toString()}`);
  },

  get: (id: string) => request<Order>(`/orders/${encodeURIComponent(id)}`),

  pay: (id: string, outcome: PaymentOutcome, idempotencyKey?: string) =>
    request<PaymentResponse>(`/orders/${encodeURIComponent(id)}/payment`, {
      method: 'POST',
      body: JSON.stringify({ outcome, ...(idempotencyKey ? { idempotencyKey } : {}) }),
    }),

  refund: (id: string) =>
    request<Order>(`/orders/${encodeURIComponent(id)}/refund`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),
};
