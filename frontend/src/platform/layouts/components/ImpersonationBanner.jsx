import { Eye } from 'lucide-react';
import { useImpersonationStore } from '../../../store/impersonationStore';

export function ImpersonationBanner() {
  const { target, stopImpersonating } = useImpersonationStore();
  if (!target) return null;

  return (
    <div className="bg-warning-50 border-b border-warning-200 text-warning-900">
      <div className="max-w-7xl mx-auto px-4 py-2 flex items-center justify-between text-sm">
        <span className="flex items-center gap-2">
          <Eye size={16} /> Impersonating <strong>{target.full_name}</strong> ({target.user_type})
        </span>
        <button
          onClick={stopImpersonating}
          className="text-warning-800 underline text-xs"
        >
          Stop
        </button>
      </div>
    </div>
  );
}