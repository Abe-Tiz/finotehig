// src/shared/components/form/FormField.jsx
import { AlertCircle } from 'lucide-react';

/**
 * FormField
 * ─────────
 * Wraps a label + control + optional hint/error in a consistent vertical layout.
 *
 * Usage:
 *   <FormField label="Email" htmlFor="email" error={errors.email} required>
 *     <Input id="email" ... />
 *   </FormField>
 */
export function FormField({
  label,
  htmlFor,
  error,
  hint,
  required,
  className = '',
  children,
}) {
  const hasError = Boolean(error);
  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="block text-sm font-medium text-navy-900"
        >
          {label}
          {required && <span className="text-danger-600 ml-0.5">*</span>}
        </label>
      )}

      <div className={hasError ? '[&_input]:border-danger-400 [&_select]:border-danger-400 [&_textarea]:border-danger-400' : ''}>
        {children}
      </div>

      {hint && !hasError && (
        <p className="text-xs text-ink-500">{hint}</p>
      )}

      {hasError && (
        <p className="text-xs text-danger-600 inline-flex items-center gap-1">
          <AlertCircle size={12} />
          {error}
        </p>
      )}
    </div>
  );
}

export default FormField;