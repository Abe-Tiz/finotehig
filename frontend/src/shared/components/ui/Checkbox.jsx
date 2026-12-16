import { forwardRef } from 'react';
import clsx from 'clsx';

export const Checkbox = forwardRef(function Checkbox(
  { className, ...props },
  ref
) {
  return (
    <input
      ref={ref}
      type="checkbox"
      className={clsx(
        'h-4 w-4 rounded border-ink-300 text-brand-700 focus:ring-brand-500',
        className
      )}
      {...props}
    />
  );
});