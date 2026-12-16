// src/platform/components/PricingBadge.jsx
import { AmountDisplay } from '../../../../shared/components/money/AmountDisplay';
import { Sparkles } from 'lucide-react';

export function PricingBadge({ offering }) {
  // ✅ Trust the backend flag directly. No need for extra API calls.
  const isPilotMode = offering?.is_free_pilot === true;
  
  if (isPilotMode) {
    return (
      <div className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-700 px-3 py-1 rounded-full border border-amber-200">
        <Sparkles size={14} className="text-amber-500" />
        <span className="font-extrabold text-sm uppercase tracking-wide">Free (Pilot)</span>
      </div>
    );
  }

  const isHourly = offering.pricing_type === 'hourly';
  const isMonthly = offering.pricing_type === 'monthly_retainer';

  return (
    <div className="inline-flex items-baseline gap-1 bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full border border-emerald-100">
      <span className="font-extrabold text-sm">
        <AmountDisplay amountMinor={offering.price_minor || 0} currency={offering.currency || 'ETB'} />
      </span>
      {isHourly && <span className="text-xs font-medium">/ hr</span>}
      {isMonthly && <span className="text-xs font-medium">/ mo</span>}
    </div>
  );
}