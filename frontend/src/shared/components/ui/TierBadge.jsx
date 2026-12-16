// src/shared/components/ui/TierBadge.jsx
import { Star, ShieldCheck, Award } from 'lucide-react';

export function TierBadge({ tier, className = "" }) {
  if (!tier || !tier.name) return null;

  const name = tier.name.toLowerCase();
  
  let style = "bg-slate-100 text-slate-700 border-slate-200";
  let Icon = ShieldCheck;
  let iconColor = "text-slate-500";

  if (name.includes("expert") || name.includes("vip")) {
    style = "bg-amber-50 text-amber-800 border-amber-200 shadow-sm";
    Icon = Star;
    iconColor = "text-amber-500 fill-amber-500";
  } else if (name.includes("top rated")) {
    style = "bg-blue-50 text-blue-800 border-blue-200 shadow-sm";
    Icon = Award;
    iconColor = "text-blue-600";
  } else if (name.includes("established") || name.includes("valued")) {
    style = "bg-emerald-50 text-emerald-800 border-emerald-200";
    Icon = ShieldCheck;
    iconColor = "text-emerald-600";
  } else if (name.includes("rising")) {
    style = "bg-orange-50 text-orange-800 border-orange-200";
    Icon = Award;
    iconColor = "text-orange-600";
  }

  return (
    <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-bold uppercase tracking-wider ${style} ${className}`}>
      <Icon size={12} className={iconColor} />
      {tier.name}
    </div>
  );
}