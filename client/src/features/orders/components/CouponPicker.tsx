import { Card } from '@/shared/ui';
import type { CustomerCoupon } from '@/features/customer';

interface CouponPickerProps {
  coupons: CustomerCoupon[];
  applied: string | null;
  appliedSummary: string | null;
  onApply: (code: string | null) => void;
}

/**
 * The customer's own coupons, each applied with a single click. There is no free-text
 * field: the server only accepts coupons that belong to this customer and they are all
 * listed here, so typing a code could only ever produce an error.
 */
export function CouponPicker({ coupons, applied, appliedSummary, onApply }: CouponPickerProps) {
  const usable = coupons.filter((coupon) => !coupon.expired && !coupon.used);

  if (usable.length === 0) {
    return (
      <Card title="Discount coupon">
        <p className="mt-3 text-sm text-slate-500">No coupons available for this account.</p>
      </Card>
    );
  }

  return (
    <Card title="Discount coupon">
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {usable.map((coupon) => {
          const isApplied = applied === coupon.code;
          return (
            <button
              key={coupon.code}
              type="button"
              aria-pressed={isApplied}
              disabled={isApplied}
              className={`rounded-full border px-3 py-1.5 font-mono text-xs transition ${
                isApplied
                  ? 'border-brand-600 bg-brand-600 text-white'
                  : 'border-brand-500 text-brand-700 hover:bg-brand-50'
              }`}
              onClick={() => onApply(coupon.code)}
            >
              {coupon.code} · {coupon.discountPercentage}%
              {coupon.category ? ` · ${coupon.category}` : ''}
            </button>
          );
        })}
        {applied ? (
          <button type="button" className="btn-remove" onClick={() => onApply(null)}>
            remove
          </button>
        ) : null}
      </div>

      {applied && appliedSummary ? (
        <p className="mt-2 text-sm font-medium text-emerald-700">{appliedSummary}</p>
      ) : (
        <p className="mt-2 text-xs text-slate-500">Pick a coupon to see the discount on your totals.</p>
      )}

      <p className="mt-2 text-xs text-slate-500">
        A category coupon discounts matching lines only.
      </p>
    </Card>
  );
}
