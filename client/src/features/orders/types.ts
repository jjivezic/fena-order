import type { Category, Country, Currency } from '@/shared/types';

export type OrderStatus = 'PENDING' | 'COMPLETED' | 'EXPIRED' | 'REFUNDED';
export type PaymentStatus = 'UNPAID' | 'FAILED' | 'PAID' | 'EXPIRED' | 'REFUNDED';
export type PaymentOutcome = 'SUCCESS' | 'FAILURE';
export type PaymentAttemptType = 'CHARGE' | 'REFUND';

/** Shape shared by quote lines and persisted order items - lets one table render both. */
export interface PricedLine {
  productId: string;
  name: string;
  category: Category | null;
  unitPriceMinor: number;
  quantity: number;
  lineDiscountMinor: number;
  lineVatMinor: number;
  lineTotalMinor: number;
}

export interface QuoteLine extends PricedLine {
  lineSubtotalMinor: number;
  vatRateBp: number;
  available: boolean;
  inStock: number;
}

export interface Quote {
  customer: {
    id: string;
    name: string;
    email: string;
    deliveryCountry: Country;
    orderCurrency: Currency;
  };
  currency: Currency;
  country: Country;
  vatRateBp: number;
  coupon: { code: string; discountPercentage: number; category: Category | null } | null;
  subtotalMinor: number;
  discountMinor: number;
  vatMinor: number;
  totalMinor: number;
  lines: QuoteLine[];
}

export interface OrderItem extends PricedLine {
  lineSubtotalMinor: number;
  vatRateBp: number;
}

export interface Payment {
  id: string;
  type: PaymentAttemptType;
  outcome: PaymentOutcome;
  idempotencyKey: string | null;
  failureReason: string | null;
  createdAt: string;
}

export interface Order {
  id: string;
  number: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  email: string;
  deliveryCountry: Country;
  currency: Currency;
  couponCode: string | null;
  discountPercentage: number | null;
  subtotalMinor: number;
  discountMinor: number;
  vatMinor: number;
  totalMinor: number;
  vatRateBp: number;
  createdAt: string;
  expiresAt: string;
  paidAt: string | null;
  refundedAt: string | null;
  items: OrderItem[];
  payments: Payment[];
  customer: {
    id: string;
    name: string;
    completedOrdersCount: number;
    abandonedOrdersCount: number;
  };
}

export interface OrderInput {
  email: string;
  items: Array<{ productId: string; quantity: number }>;
  couponCode?: string | null;
}

export interface PaymentResponse {
  replay: boolean;
  outcome: PaymentOutcome;
  order: Order;
}
