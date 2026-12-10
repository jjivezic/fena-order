import type { AppContext } from '../../context';
import { NotFoundError } from '../../domain/errors';
import { normalizeEmail } from '../orders/orders.service';
import type { CustomerDto } from './customers.dto';

/**
 * Minimal read model used by the storefront to start an order without a login:
 * the customer is identified by their email address (authentication is out of
 * scope for the assessment).
 */
export async function getCustomerByEmail(ctx: AppContext, email: string): Promise<CustomerDto> {
  const customer = await ctx.db.customer.findUnique({
    where: { email: normalizeEmail(email) },
    include: { coupons: { orderBy: { code: 'asc' } } },
  });

  if (!customer) {
    throw new NotFoundError(
      'CUSTOMER_NOT_FOUND',
      'No customer exists with the provided email address',
    );
  }

  return {
    id: customer.id,
    name: customer.name,
    email: customer.email,
    deliveryCountry: customer.deliveryCountry,
    orderCurrency: customer.orderCurrency,
    completedOrdersCount: customer.completedOrdersCount,
    abandonedOrdersCount: customer.abandonedOrdersCount,
    coupons: customer.coupons.map((coupon) => ({
      code: coupon.code,
      expired: coupon.expired,
      discountPercentage: coupon.discountPercentage,
      category: coupon.category,
      used: coupon.usedAt !== null,
    })),
  };
}
