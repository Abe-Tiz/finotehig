// src/shared/components/form/FormError.jsx
import { AlertCircle } from 'lucide-react';

/**
 * FormError
 * ─────────
 * Inline error message. Renders nothing when `children` is falsy.
 *
 * Usage:
 *   <FormError>{errors.email}</FormError>
 *   <FormError className="mt-2">Server error</FormError>
 */
export function FormError({ children, className = '' }) {
  if (!children) return null;
  return (
    <p
      role="alert"
      className={`text-xs text-danger-600 inline-flex items-center gap-1 ${className}`}
    >
      <AlertCircle size={12} className="shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export default FormError;