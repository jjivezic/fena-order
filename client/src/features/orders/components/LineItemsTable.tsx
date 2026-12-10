import { formatAmount, formatMinor } from '@/shared/lib/money';
import type { Currency } from '@/shared/types';
import type { PricedLine, QuoteLine } from '../types';

interface LineItemsTableProps {
  lines: Array<PricedLine | QuoteLine>;
  currency: Currency;
  totalLabel?: string;
}

/** Table on >=sm, stacked cards on mobile (see `.stack-table` in index.css). */
export function LineItemsTable({ lines, currency, totalLabel = 'Total' }: LineItemsTableProps) {
  return (
    <table className="table-base stack-table mt-3">
      <thead>
        <tr>
          <th>Item</th>
          <th className="whitespace-nowrap text-right">Qty</th>
          <th className="whitespace-nowrap text-right">Unit</th>
          <th className="whitespace-nowrap text-right">Discount</th>
          <th className="whitespace-nowrap text-right">VAT</th>
          <th className="whitespace-nowrap text-right">{totalLabel}</th>
        </tr>
      </thead>
      <tbody>
        {lines.map((line) => (
          <tr key={`${line.productId}-${line.name}`}>
            <td className="cell-title">
              <p className="font-medium">{line.name}</p>
              {'available' in line && !line.available ? (
                <p className="text-xs font-semibold text-rose-600">
                  Not enough stock ({line.inStock} left)
                </p>
              ) : line.category ? (
                <p className="text-xs text-slate-500">{line.category}</p>
              ) : null}
            </td>
            <td data-label="Qty" className="num tabular-nums whitespace-nowrap">
              {line.quantity}
            </td>
            <td data-label="Unit" className="num tabular-nums whitespace-nowrap">
              {formatAmount(line.unitPriceMinor)}
            </td>
            <td data-label="Discount" className="num tabular-nums whitespace-nowrap">
              {line.lineDiscountMinor > 0 ? `−${formatAmount(line.lineDiscountMinor)}` : '—'}
            </td>
            <td data-label="VAT" className="num tabular-nums whitespace-nowrap">
              {formatAmount(line.lineVatMinor)}
            </td>
            <td data-label={totalLabel} className="num tabular-nums whitespace-nowrap font-medium">
              {formatMinor(line.lineTotalMinor, currency)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
