import { Card } from '@/shared/ui';
import { formatBp, formatMinor } from '@/shared/lib/money';
import type { Country, Currency } from '@/shared/types';

interface OrderTotalsProps {
  title: string;
  currency: Currency;
  subtotalMinor: number;
  discountMinor: number;
  discountLabel?: string;
  vatMinor: number;
  vatRateBp: number;
  country?: Country;
  totalMinor: number;
  totalLabel?: string;
  children?: React.ReactNode;
}

/** Subtotal / discount / VAT / total breakdown, used on checkout (quote) and order detail. */
export function OrderTotals(props: OrderTotalsProps) {
  const { currency } = props;
  return (
    <Card title={props.title}>
      <dl className="mt-3 space-y-2 text-sm">
        <div className="flex justify-between">
          <dt className="text-slate-600">Subtotal</dt>
          <dd className="tabular-nums whitespace-nowrap">
            {formatMinor(props.subtotalMinor, currency)}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-600">Discount{props.discountLabel ?? ''}</dt>
          <dd className="tabular-nums whitespace-nowrap">
            {props.discountMinor > 0 ? `−${formatMinor(props.discountMinor, currency)}` : '—'}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-600">
            VAT {formatBp(props.vatRateBp)}
            {props.country ? ` (${props.country})` : ''}
          </dt>
          <dd className="tabular-nums whitespace-nowrap">{formatMinor(props.vatMinor, currency)}</dd>
        </div>
        <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-semibold">
          <dt>{props.totalLabel ?? 'Total'}</dt>
          <dd className="tabular-nums whitespace-nowrap">{formatMinor(props.totalMinor, currency)}</dd>
        </div>
      </dl>
      {props.children}
    </Card>
  );
}
