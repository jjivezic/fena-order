import type { Product } from '@/features/catalog/types';
import type { Customer } from '@/features/customer';
import type { Order, OrderItem, Quote, QuoteLine } from '@/features/orders/types';

export function buildCustomer(overrides: Partial<Customer> = {}): Customer {
  return {
    id: 'cus_ciara',
    name: 'Ciara Murphy',
    email: 'ciara@example.com',
    deliveryCountry: 'IE',
    orderCurrency: 'EUR',
    completedOrdersCount: 2,
    abandonedOrdersCount: 0,
    coupons: [
      { code: 'IRELAND15', expired: false, discountPercentage: 15, category: null, used: false },
    ],
    ...overrides,
  };
}

export function buildProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'prod_chair',
    name: 'Oak Chair',
    shortDescription: 'A sturdy chair',
    inStock: 5,
    allowSellingWhenOutOfStock: false,
    category: 'furniture',
    prices: { gbpMinor: 15_900, eurMinor: 18_500 },
    ...overrides,
  };
}

export function buildQuoteLine(overrides: Partial<QuoteLine> = {}): QuoteLine {
  return {
    productId: 'prod_chair',
    name: 'Oak Chair',
    category: 'furniture',
    unitPriceMinor: 18_500,
    quantity: 1,
    lineSubtotalMinor: 18_500,
    lineDiscountMinor: 0,
    vatRateBp: 2300,
    lineVatMinor: 4_255,
    lineTotalMinor: 22_755,
    available: true,
    inStock: 5,
    ...overrides,
  };
}

export function buildQuote(overrides: Partial<Quote> = {}): Quote {
  return {
    customer: {
      id: 'cus_ciara',
      name: 'Ciara Murphy',
      email: 'ciara@example.com',
      deliveryCountry: 'IE',
      orderCurrency: 'EUR',
    },
    currency: 'EUR',
    country: 'IE',
    vatRateBp: 2300,
    coupon: null,
    subtotalMinor: 18_500,
    discountMinor: 0,
    vatMinor: 4_255,
    totalMinor: 22_755,
    lines: [buildQuoteLine()],
    ...overrides,
  };
}

export function buildOrderItem(overrides: Partial<OrderItem> = {}): OrderItem {
  return {
    productId: 'prod_chair',
    name: 'Oak Chair',
    category: 'furniture',
    quantity: 1,
    unitPriceMinor: 18_500,
    lineSubtotalMinor: 18_500,
    lineDiscountMinor: 0,
    vatRateBp: 2300,
    lineVatMinor: 4_255,
    lineTotalMinor: 22_755,
    ...overrides,
  };
}

export function buildOrder(overrides: Partial<Order> = {}): Order {
  const now = Date.now();
  return {
    id: 'ord_1',
    number: 'ORD-20261208-ABC123',
    status: 'PENDING',
    paymentStatus: 'UNPAID',
    email: 'ciara@example.com',
    deliveryCountry: 'IE',
    currency: 'EUR',
    couponCode: null,
    discountPercentage: null,
    subtotalMinor: 18_500,
    discountMinor: 0,
    vatMinor: 4_255,
    totalMinor: 22_755,
    vatRateBp: 2300,
    createdAt: new Date(now - 60_000).toISOString(),
    expiresAt: new Date(now + 9 * 60_000).toISOString(),
    paidAt: null,
    refundedAt: null,
    items: [buildOrderItem()],
    payments: [],
    customer: {
      id: 'cus_ciara',
      name: 'Ciara Murphy',
      completedOrdersCount: 2,
      abandonedOrdersCount: 0,
    },
    ...overrides,
  };
}
