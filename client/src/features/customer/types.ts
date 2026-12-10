import type { Category, Country, Currency } from '@/shared/types';

export interface CustomerCoupon {
  code: string;
  expired: boolean;
  discountPercentage: number;
  category: Category | null;
  used: boolean;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  deliveryCountry: Country;
  orderCurrency: Currency;
  completedOrdersCount: number;
  abandonedOrdersCount: number;
  coupons: CustomerCoupon[];
}
