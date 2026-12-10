import { PrismaClient } from '@prisma/client';

/**
 * Initial data.
 *
 * The brief describes the customer/product structures but does not ship a
 * dataset, so a representative one is provided here. It deliberately covers the
 * edge cases the Orders module has to handle:
 *   - GB (GBP) and IE (EUR) customers, with and without coupons
 *   - valid, expired and category-scoped coupons
 *   - products that are in stock, out of stock, back-orderable, missing an EUR
 *     price, and without a category
 *
 * Idempotent: safe to re-run. Counters/stock are not overwritten so that local
 * play-testing is not reset by a subsequent seed.
 */
const prisma = new PrismaClient();

interface SeedCoupon {
  code: string;
  expired: boolean;
  discountPercentage: number;
  category: 'furniture' | 'electronics' | null;
}

interface SeedCustomer {
  id: string;
  name: string;
  email: string;
  deliveryCountry: string;
  orderCurrency: 'GBP' | 'EUR';
  coupons: SeedCoupon[];
}

const customers: SeedCustomer[] = [
  {
    id: 'cus_amelia',
    name: 'Amelia Clarke',
    email: 'amelia@example.com',
    deliveryCountry: 'GB',
    orderCurrency: 'GBP',
    coupons: [
      { code: 'WELCOME10', expired: false, discountPercentage: 10, category: null },
      { code: 'FURNITURE20', expired: false, discountPercentage: 20, category: 'furniture' },
      { code: 'OLDPROMO', expired: true, discountPercentage: 30, category: null },
    ],
  },
  {
    id: 'cus_ben',
    name: 'Ben Osei',
    email: 'ben@example.com',
    deliveryCountry: 'GB',
    orderCurrency: 'GBP',
    coupons: [],
  },
  {
    id: 'cus_ciara',
    name: 'Ciara Murphy',
    email: 'ciara@example.com',
    deliveryCountry: 'IE',
    orderCurrency: 'EUR',
    coupons: [
      { code: 'IRELAND15', expired: false, discountPercentage: 15, category: null },
    ],
  },
  {
    id: 'cus_declan',
    name: 'Declan Byrne',
    email: 'declan@example.com',
    deliveryCountry: 'IE',
    orderCurrency: 'EUR',
    coupons: [
      { code: 'ELECTRONICS25', expired: false, discountPercentage: 25, category: 'electronics' },
      { code: 'EXPIRED15', expired: true, discountPercentage: 15, category: null },
    ],
  },
];

interface SeedProduct {
  id: string;
  name: string;
  shortDescription: string;
  inStock: number;
  allowSellingWhenOutOfStock: boolean;
  category: 'furniture' | 'electronics' | null;
  priceGbpMinor: number | null;
  priceEurMinor: number | null;
}

const products: SeedProduct[] = [
  {
    id: 'prod_sofa_oslo',
    name: 'Oslo Sofa',
    shortDescription: 'Three-seat sofa in brushed linen.',
    inStock: 4,
    allowSellingWhenOutOfStock: false,
    category: 'furniture',
    priceGbpMinor: 89_900,
    priceEurMinor: 104_900,
  },
  {
    id: 'prod_chair_elin',
    name: 'Elin Chair',
    shortDescription: 'Oak dining chair with woven seat.',
    inStock: 12,
    allowSellingWhenOutOfStock: false,
    category: 'furniture',
    priceGbpMinor: 15_900,
    priceEurMinor: 18_500,
  },
  {
    id: 'prod_table_vega',
    name: 'Vega Dining Table',
    shortDescription: 'Extendable table, back-order available.',
    inStock: 0,
    allowSellingWhenOutOfStock: true,
    category: 'furniture',
    priceGbpMinor: 45_900,
    priceEurMinor: 52_900,
  },
  {
    id: 'prod_lamp_nord',
    name: 'Nord Table Lamp',
    shortDescription: 'Warm-white LED lamp, only two left.',
    inStock: 2,
    allowSellingWhenOutOfStock: false,
    category: 'furniture',
    priceGbpMinor: 4_900,
    priceEurMinor: 5_700,
  },
  {
    id: 'prod_headphones_aura',
    name: 'Aura Headphones',
    shortDescription: 'Over-ear noise cancelling headphones.',
    inStock: 25,
    allowSellingWhenOutOfStock: false,
    category: 'electronics',
    priceGbpMinor: 12_900,
    priceEurMinor: 14_900,
  },
  {
    id: 'prod_speaker_helm',
    name: 'Helm Speaker',
    shortDescription: 'Sold out - not available for back-order.',
    inStock: 0,
    allowSellingWhenOutOfStock: false,
    category: 'electronics',
    priceGbpMinor: 8_900,
    priceEurMinor: 10_200,
  },
  {
    id: 'prod_charger_flux',
    name: 'Flux Charger',
    shortDescription: 'UK-only pricing (no EUR price configured).',
    inStock: 30,
    allowSellingWhenOutOfStock: false,
    category: 'electronics',
    priceGbpMinor: 2_900,
    priceEurMinor: null,
  },
  {
    id: 'prod_desk_kai',
    name: 'Kai Desk',
    shortDescription: 'Compact solid-wood writing desk.',
    inStock: 7,
    allowSellingWhenOutOfStock: false,
    category: 'furniture',
    priceGbpMinor: 32_900,
    priceEurMinor: 37_900,
  },
  {
    id: 'prod_watch_pulse',
    name: 'Pulse Watch',
    shortDescription: 'Fitness watch, back-order available.',
    inStock: 3,
    allowSellingWhenOutOfStock: true,
    category: 'electronics',
    priceGbpMinor: 19_900,
    priceEurMinor: 22_900,
  },
  {
    id: 'prod_mug_fena',
    name: 'Fena Mug',
    shortDescription: 'Stoneware mug without a product category.',
    inStock: 40,
    allowSellingWhenOutOfStock: false,
    category: null,
    priceGbpMinor: 1_200,
    priceEurMinor: 1_400,
  },
];

const countries = [
  { code: 'GB', name: 'United Kingdom', vatRateBp: 2000 },
  { code: 'IE', name: 'Ireland', vatRateBp: 2300 },
];

async function main(): Promise<void> {
  // Reference data first: customers reference countries by code.
  for (const country of countries) {
    await prisma.country.upsert({
      where: { code: country.code },
      create: { ...country, active: true },
      update: { name: country.name, vatRateBp: country.vatRateBp },
    });
  }

  for (const customer of customers) {
    await prisma.customer.upsert({
      where: { id: customer.id },
      create: {
        id: customer.id,
        name: customer.name,
        email: customer.email,
        deliveryCountry: customer.deliveryCountry,
        orderCurrency: customer.orderCurrency,
        // Counters are not set here: they come from the schema default (0) and are
        // maintained only by the payment and expiry flows. `update` leaves them
        // alone too, so re-seeding never overwrites a real history.
      },
      update: {
        name: customer.name,
        email: customer.email,
        deliveryCountry: customer.deliveryCountry,
        orderCurrency: customer.orderCurrency,
      },
    });

    for (const coupon of customer.coupons) {
      await prisma.discountCoupon.upsert({
        where: { customerId_code: { customerId: customer.id, code: coupon.code } },
        create: {
          customerId: customer.id,
          code: coupon.code,
          expired: coupon.expired,
          discountPercentage: coupon.discountPercentage,
          category: coupon.category,
        },
        update: {
          expired: coupon.expired,
          discountPercentage: coupon.discountPercentage,
          category: coupon.category,
        },
      });
    }
  }

  for (const product of products) {
    await prisma.product.upsert({
      where: { id: product.id },
      create: product,
      update: {
        name: product.name,
        shortDescription: product.shortDescription,
        allowSellingWhenOutOfStock: product.allowSellingWhenOutOfStock,
        category: product.category,
        priceGbpMinor: product.priceGbpMinor,
        priceEurMinor: product.priceEurMinor,
      },
    });
  }

  // eslint-disable-next-line no-console
  console.log(
    `Seeded ${customers.length} customers, ${products.length} products. ` +
      'Sign in with amelia@example.com (GB/GBP), ciara@example.com or declan@example.com (IE/EUR).',
  );
}

main()
  .catch((error) => {
    // eslint-disable-next-line no-console
    console.error('Seeding failed', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
