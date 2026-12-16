// src/shared/components/ui/StarRating.jsx
import { Star } from 'lucide-react';

export function StarRating({
  value = 0,
  onChange,
  size = 18,
  readOnly = false,
  className = '',
  max = 5,
}) {
  return (
    <div className={`inline-flex items-center gap-0.5 ${className}`} role="radiogroup">
      {Array.from({ length: max }, (_, i) => {
        const filled = i < Math.round(value);
        return (
          <button
            key={i}
            type="button"
            disabled={readOnly}
            onClick={() => !readOnly && onChange?.(i + 1)}
            className={readOnly ? 'cursor-default' : 'cursor-pointer'}
            aria-label={`${i + 1} star${i ? 's' : ''}`}
          >
            <Star
              size={size}
              className={filled ? 'fill-amber-400 text-amber-400' : 'text-ink-300'}
            />
          </button>
        );
      })}
    </div>
  );
}

export default StarRating;