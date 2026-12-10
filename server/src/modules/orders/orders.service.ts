import { randomUUID } from 'node:crypto';
import { env } from '../../config/env';
import type { AppContext } from '../../context';
import { isCouponUsable } from '../../domain/coupon';
import { getOrderableCountry } from '../countries/countries.service';
import { logger } from '../../lib/logger';
import {
  ConflictError,
  NotFoundError,
  UnprocessableError,
  ValidationError,
} from '../../domain/errors';
import { priceOrder, type PricingLineInput } from '../../domain/pricing';
import { isSellable } from '../../domain/stock';
import type { Category, Country, Currency, OrderStatus, PaymentStatus } from '../../domain/types';
import { orderInclude, toOrderDto, type OrderDto, type QuoteResponseDto } from './orders.dto';

export interface OrderItemInput {
  productId: string;
  quantity: number;
}

export interface CreateOrderInput {
  email: string;
  items: OrderItemInput[];
  couponCode?: string | null;
}

interface ResolvedLine {
  pricing: PricingLineInput;
  inStock: number;
  allowSellingWhenOutOfStock: boolean;
}

interface PreparedOrder {
  customer: {
    id: string;
    name: string;
    email: string;
    deliveryCountry: Country;
    orderCurrency: Currency;
  };
  quote: ReturnType<typeof priceOrder>;
  couponId: string | null;
  couponCategory: Category | null;
  lines: ResolvedLine[];
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function generateOrderNumber(now: Date): string {
  const stamp = now.toISOString().slice(0, 10).replace(/-/g, '');
  const suffix = randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase();
  return `ORD-${stamp}-${suffix}`;
}

async function loadCustomer(ctx: AppContext, email: string) {
  const customer = await ctx.db.customer.findUnique({
    where: { email: normalizeEmail(email) },
  });

  if (!customer) {
    // Business rule: an order cannot be created for an unknown email address.
    throw new UnprocessableError(
      'CUSTOMER_NOT_FOUND',
      'No customer exists with the provided email address',
    );
  }

  return customer;
}

async function loadCoupon(ctx: AppContext, customerId: string, couponCode?: string | null) {
  if (!couponCode) return null;

  const code = couponCode.trim().toUpperCase();
  const coupon = await ctx.db.discountCoupon.findFirst({
    where: { customerId, code },
  });

  if (!coupon) {
    throw new UnprocessableError('COUPON_NOT_FOUND', `Coupon ${code} does not exist`);
  }

  if (!isCouponUsable(coupon)) {
    throw new ConflictError(
      'COUPON_NOT_AVAILABLE',
      `Coupon ${code} has already been used or has expired`,
    );
  }

  return coupon;
}

async function resolveLines(
  ctx: AppContext,
  customer: { orderCurrency: Currency },
  items: readonly OrderItemInput[],
): Promise<ResolvedLine[]> {
  if (items.length === 0) {
    throw new ValidationError('An order must contain at least one item');
  }

  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.productId)) {
      throw new ValidationError(`Product ${item.productId} appears more than once`);
    }
    seen.add(item.productId);
  }

  const products = await ctx.db.product.findMany({
    where: { id: { in: items.map((item) => item.productId) } },
  });
  const productsById = new Map(products.map((product) => [product.id, product]));

  return items.map((item) => {
    const product = productsById.get(item.productId);

    if (!product) {
      throw new UnprocessableError(
        'PRODUCT_NOT_FOUND',
        `Product ${item.productId} does not exist`,
      );
    }

    const unitPriceMinor =
      customer.orderCurrency === 'GBP' ? product.priceGbpMinor : product.priceEurMinor;

    if (unitPriceMinor == null) {
      throw new UnprocessableError(
        'PRICE_NOT_AVAILABLE',
        `Product ${product.id} has no price in ${customer.orderCurrency}`,
      );
    }

    return {
      pricing: {
        productId: product.id,
        name: product.name,
        category: product.category as Category | null,
        unitPriceMinor,
        quantity: item.quantity,
      },
      inStock: product.inStock,
      allowSellingWhenOutOfStock: product.allowSellingWhenOutOfStock,
    };
  });
}

async function prepareOrder(ctx: AppContext, input: CreateOrderInput): Promise<PreparedOrder> {
  const customer = await loadCustomer(ctx, input.email);
  const lines = await resolveLines(ctx, customer, input.items);
  const coupon = await loadCoupon(ctx, customer.id, input.couponCode);
  const country = await getOrderableCountry(ctx, customer.deliveryCountry);

  const quote = priceOrder({
    lines: lines.map((line) => line.pricing),
    country: country.code,
    vatRateBp: country.vatRateBp,
    currency: customer.orderCurrency,
    coupon: coupon
      ? {
          code: coupon.code,
          expired: coupon.expired,
          discountPercentage: coupon.discountPercentage,
          category: coupon.category as Category | null,
          usedAt: coupon.usedAt,
        }
      : null,
  });

  return {
    customer: {
      id: customer.id,
      name: customer.name,
      email: customer.email,
      deliveryCountry: customer.deliveryCountry,
      orderCurrency: customer.orderCurrency,
    },
    quote,
    couponId: coupon ? coupon.id : null,
    couponCategory: (coupon?.category as Category | null) ?? null,
    lines,
  };
}

/**
 * Prices a basket without persisting anything. This backs the checkout review
 * screen ("review order details, discounts, taxes and total payable").
 */
export async function quoteOrder(
  ctx: AppContext,
  input: CreateOrderInput,
): Promise<QuoteResponseDto> {
  const prepared = await prepareOrder(ctx, input);
  const { quote } = prepared;

  return {
    customer: prepared.customer,
    currency: quote.currency,
    country: quote.country,
    vatRateBp: quote.vatRateBp,
    coupon: quote.couponCode
      ? {
          code: quote.couponCode,
          discountPercentage: quote.discountPercentage ?? 0,
          category: prepared.couponCategory,
        }
      : null,
    subtotalMinor: quote.subtotalMinor,
    discountMinor: quote.discountMinor,
    vatMinor: quote.vatMinor,
    totalMinor: quote.totalMinor,
    lines: quote.lines.map((line, index) => {
      const resolved = prepared.lines[index];
      return {
        ...line,
        available: resolved ? isSellable(resolved, line.quantity) : false,
        inStock: resolved ? resolved.inStock : 0,
      };
    }),
  };
}

/**
 * Creates the order, reserves stock and burns the coupon atomically, then hands
 * the 10 minute expiry check to the background queue.
 */
export async function createOrder(
  ctx: AppContext,
  input: CreateOrderInput,
): Promise<OrderDto> {
  const prepared = await prepareOrder(ctx, input);
  const { quote, customer } = prepared;

  const now = new Date();
  const expiresAt = new Date(now.getTime() + env.ORDER_EXPIRY_MINUTES * 60_000);

  const order = await ctx.db.$transaction(async (tx) => {
    // Conditional decrement: concurrent orders cannot oversell the same unit.
    // Rows are locked in product-id order so two orders containing the same products
    // (in any request order) cannot deadlock.
    const lines = [...prepared.lines].sort((a, b) =>
      a.pricing.productId.localeCompare(b.pricing.productId),
    );

    for (const line of lines) {
      const reserved = await tx.product.updateMany({
        where: {
          id: line.pricing.productId,
          OR: [
            { allowSellingWhenOutOfStock: true },
            { inStock: { gte: line.pricing.quantity } },
          ],
        },
        data: { inStock: { decrement: line.pricing.quantity } },
      });

      if (reserved.count === 0) {
        throw new ConflictError(
          'OUT_OF_STOCK',
          `${line.pricing.name} does not have enough stock`,
          { productId: line.pricing.productId, requested: line.pricing.quantity },
        );
      }
    }

    if (prepared.couponId) {
      const claimed = await tx.discountCoupon.updateMany({
        where: { id: prepared.couponId, usedAt: null, expired: false },
        data: { usedAt: now },
      });

      if (claimed.count === 0) {
        throw new ConflictError('COUPON_NOT_AVAILABLE', 'Coupon is no longer available');
      }
    }

    return tx.order.create({
      data: {
        number: generateOrderNumber(now),
        customerId: customer.id,
        email: customer.email,
        deliveryCountry: customer.deliveryCountry,
        currency: customer.orderCurrency,
        status: 'PENDING',
        paymentStatus: 'UNPAID',
        couponCode: quote.couponCode,
        discountPercentage: quote.discountPercentage,
        subtotalMinor: quote.subtotalMinor,
        discountMinor: quote.discountMinor,
        vatMinor: quote.vatMinor,
        totalMinor: quote.totalMinor,
        vatRateBp: quote.vatRateBp,
        expiresAt,
        items: {
          create: quote.lines.map((line) => ({
            productId: line.productId,
            name: line.name,
            category: line.category,
            quantity: line.quantity,
            unitPriceMinor: line.unitPriceMinor,
            lineSubtotalMinor: line.lineSubtotalMinor,
            lineDiscountMinor: line.lineDiscountMinor,
            vatRateBp: line.vatRateBp,
            lineVatMinor: line.lineVatMinor,
            lineTotalMinor: line.lineTotalMinor,
          })),
        },
      },
      include: orderInclude,
    });
  });

  // Enqueue after commit: the sweeper re-schedules the expiry if this call fails.
  try {
    await ctx.queue.enqueueOrderExpiry(order.id, order.expiresAt);
  } catch (error) {
    logger.error(
      { err: error, orderId: order.id },
      'failed to enqueue expiry job; sweeper will recover',
    );
  }

  return toOrderDto(order);
}

export async function getOrder(ctx: AppContext, orderId: string): Promise<OrderDto> {
  const order = await ctx.db.order.findUnique({
    where: { id: orderId },
    include: orderInclude,
  });

  if (!order) {
    throw new NotFoundError('ORDER_NOT_FOUND', `Order ${orderId} does not exist`);
  }

  return toOrderDto(order);
}

export interface ListOrdersFilters {
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  email?: string;
  limit?: number;
}

export async function listOrders(
  ctx: AppContext,
  filters: ListOrdersFilters = {},
): Promise<OrderDto[]> {
  const orders = await ctx.db.order.findMany({
    where: {
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.paymentStatus ? { paymentStatus: filters.paymentStatus } : {}),
      ...(filters.email ? { email: normalizeEmail(filters.email) } : {}),
    },
    include: orderInclude,
    orderBy: { createdAt: 'desc' },
    take: Math.min(filters.limit ?? 50, 100),
  });

  return orders.map(toOrderDto);
}
