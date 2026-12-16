import { AlertTriangle } from 'lucide-react';
import { Button } from '../../../../shared/components/ui/Button';

export function AiUnavailableFallback({ onRetry, message }) {
  return (
    <div className="card card-body border border-amber-200 bg-amber-50 text-amber-900 space-y-3">
      <div className="flex items-start gap-2">
        <AlertTriangle size={18} className="mt-0.5 shrink-0" />
        <div>
          <div className="font-medium">AI is temporarily unavailable</div>
          <p className="text-sm mt-1">
            {message || 'The model is overloaded or returned an error. Please try again.'}
          </p>
        </div>
      </div>
      {onRetry && (
        <div><Button variant="ghost" onClick={onRetry}>Retry</Button></div>
      )}
    </div>
  );
}