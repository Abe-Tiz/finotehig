import { Spinner } from '../ui/Spinner';

export function LoadingOverlay({ show, label }) {
  if (!show) return null;
  return (
    <div className="fixed inset-0 z-50 bg-navy-900/30 flex items-center justify-center">
      <div className="bg-white rounded-lg shadow-modal px-6 py-4 flex items-center gap-3">
        <Spinner />
        {label && <span className="text-sm text-navy-900">{label}</span>}
      </div>
    </div>
  );
}