import { describe, expect, it } from 'vitest';
import { buildOrderConfirmationEmail, type ConfirmationOrderView } from '../../src/mail/templates';

const view: ConfirmationOrderView = {
  number: 'ORD-2026-0001',
  currency: 'GBP',
  deliveryCountry: 'GB',
  customerName: 'Amelia Hart',
  email: 'amelia@example.com',
  couponCode: 'FURNITURE20',
  discountPercentage: 20,
  vatRateBp: 2000,
  subtotalMinor: 25800,
  discountMinor: 5160,
  vatMinor: 4128,
  totalMinor: 24768,
  items: [
    {
      name: 'Elin Chair',
      quantity: 2,
      unitPriceMinor: 12900,
      lineDiscountMinor: 5160,
      lineVatMinor: 4128,
      lineTotalMinor: 24768,
    },
  ],
};

describe('order confirmation template', () => {
  it('puts the order details in both the text and the html body', () => {
    const email = buildOrderConfirmationEmail(view);

    expect(email.subject).toContain('ORD-2026-0001');
    expect(email.text).toContain('Elin Chair x2');
    expect(email.text).toContain('VAT (20%, GB)');
    expect(email.text).toContain('Total paid: 247.68 GBP');

    expect(email.html).toContain('<table');
    expect(email.html).toContain('Elin Chair');
    expect(email.html).toContain('FURNITURE20');
    expect(email.html).toContain('247.68 GBP');
  });

  it('escapes markup coming from the data instead of emitting it', () => {
    const email = buildOrderConfirmationEmail({
      ...view,
      customerName: '<script>alert(1)</script>',
      items: [{ ...view.items[0]!, name: '<b>Chair</b>' }],
    });

    expect(email.html).not.toContain('<script>');
    expect(email.html).toContain('&lt;script&gt;');
    expect(email.html).not.toContain('<b>Chair</b>');
    expect(email.html).toContain('&lt;b&gt;Chair&lt;/b&gt;');
  });
});
