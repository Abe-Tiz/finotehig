import { ShieldCheck, ShieldAlert } from 'lucide-react';

export function HumanVerifiedBadge({ verified, className = '' }) {
  if (verified) {
    return (
      <span className={`inline-flex items-center gap-1 text-xs text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded ${className}`}>
        <ShieldCheck size={12} /> Human verified
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1 text-xs text-amber-700 bg-amber-50 px-2 py-0.5 rounded ${className}`}>
      <ShieldAlert size={12} /> Pending review
    </span>
  );
}