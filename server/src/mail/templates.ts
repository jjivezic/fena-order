import { formatMinor } from '../domain/money';
import type { Currency } from '../domain/types';
import type { EmailMessage } from './mailer';

export interface ConfirmationItemView {
  name: string;
  quantity: number;
  unitPriceMinor: number;
  lineDiscountMinor: number;
  lineVatMinor: number;
  lineTotalMinor: number;
}

export interface ConfirmationOrderView {
  number: string;
  currency: Currency;
  deliveryCountry: string;
  customerName: string;
  email: string;
  couponCode: string | null;
  discountPercentage: number | null;
  vatRateBp: number;
  subtotalMinor: number;
  discountMinor: number;
  vatMinor: number;
  totalMinor: number;
  items: ConfirmationItemView[];
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildOrderConfirmationEmail(order: ConfirmationOrderView): EmailMessage {
  const money = (amountMinor: number): string => formatMinor(amountMinor, order.currency);
  const vatPercent = (order.vatRateBp / 100).toFixed(1).replace(/\.0$/, '');

  const lines = order.items.map((item) => {
    const discounts: string[] = [];
    if (item.lineDiscountMinor > 0) discounts.push(`discount -${money(item.lineDiscountMinor)}`);
    discounts.push(`VAT ${money(item.lineVatMinor)}`);
    return `- ${item.name} x${item.quantity} @ ${money(item.unitPriceMinor)} (${discounts.join(', ')}) = ${money(item.lineTotalMinor)}`;
  });

  const couponLine = order.couponCode
    ? `Coupon: ${order.couponCode} (-${order.discountPercentage ?? 0}%)\n`
    : '';

  const text = [
    `Hi ${order.customerName},`,
    '',
    `Thanks for your order ${order.number}. Payment received.`,
    '',
    ...lines,
    '',
    couponLine + `Subtotal: ${money(order.subtotalMinor)}`,
    `Discount: -${money(order.discountMinor)}`,
    `VAT (${vatPercent}%, ${order.deliveryCountry}): ${money(order.vatMinor)}`,
    `Total paid: ${money(order.totalMinor)}`,
    '',
    'We will let you know when your order ships.',
    '',
    'Fena Orders',
  ].join('\n');

  const rows = order.items
    .map(
      (item) => `
        <tr>
          <td>${escapeHtml(item.name)}</td>
          <td style="text-align:center">${item.quantity}</td>
          <td style="text-align:right">${money(item.unitPriceMinor)}</td>
          <td style="text-align:right">${item.lineDiscountMinor > 0 ? '-' + money(item.lineDiscountMinor) : '-'}</td>
          <td style="text-align:right">${money(item.lineVatMinor)}</td>
          <td style="text-align:right">${money(item.lineTotalMinor)}</td>
        </tr>`,
    )
    .join('');

  const couponRow = order.couponCode
    ? `<tr><td colspan="5">Coupon ${escapeHtml(order.couponCode)} (${order.discountPercentage ?? 0}%)</td>
       <td style="text-align:right">-${money(order.discountMinor)}</td></tr>`
    : '';

  const html = `<!doctype html>
<html>
  <body style="font-family: system-ui, sans-serif; color: #111">
    <h2>Order ${escapeHtml(order.number)} confirmed</h2>
    <p>Hi ${escapeHtml(order.customerName)}, thanks for your order. We received your payment.</p>
    <table cellpadding="6" cellspacing="0" style="border-collapse: collapse; border: 1px solid #ddd">
      <thead>
        <tr>
          <th align="left">Item</th>
          <th>Qty</th>
          <th align="right">Unit</th>
          <th align="right">Discount</th>
          <th align="right">VAT</th>
          <th align="right">Total</th>
        </tr>
      </thead>
      <tbody>${rows}${couponRow}</tbody>
      <tfoot>
        <tr><td colspan="5">Subtotal</td><td align="right">${money(order.subtotalMinor)}</td></tr>
        <tr><td colspan="5">Discount</td><td align="right">-${money(order.discountMinor)}</td></tr>
        <tr><td colspan="5">VAT (${vatPercent}%, ${escapeHtml(order.deliveryCountry)})</td><td align="right">${money(order.vatMinor)}</td></tr>
        <tr><td colspan="5"><strong>Total paid</strong></td><td align="right"><strong>${money(order.totalMinor)}</strong></td></tr>
      </tfoot>
    </table>
    <p style="color:#666">Fena Orders &middot; ${escapeHtml(order.email)}</p>
  </body>
</html>`;

  return {
    to: order.email,
    subject: `Your Fena order ${order.number} is confirmed`,
    text,
    html,
  };
}
