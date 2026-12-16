// src/shared/components/ui/Select.jsx
import { forwardRef } from 'react';
import clsx from 'clsx';

export const Select = forwardRef(function Select(
  { className, error, options, children, ...props },
  ref,
) {
  return (
    <select
      ref={ref}
      className={clsx('input', error && 'input-error', className)}
      {...props}
    >
      {options
        ? options.map((o) => {
            const v = o?.value ?? o;
            const l = o?.label ?? o;
            return (
              <option key={String(v)} value={v}>
                {l}
              </option>
            );
          })
        : children}
    </select>
  );
});

export default Select;