// src/shared/components/form/FormSection.jsx
/**
 * FormSection
 * ───────────
 * Card-wrapped group of fields with an optional title/description.
 * Pass `as="form"` to render as an actual <form> element and forward
 * onSubmit / noValidate / etc.
 *
 * Usage:
 *   <FormSection title="Details" description="...">
 *     <FormField ... />
 *   </FormSection>
 *
 *   <FormSection as="form" onSubmit={handleSubmit}>
 *     ...
 *   </FormSection>
 */
export function FormSection({
  title,
  description,
  children,
  as: As = 'div',
  className = '',
  bodyClassName = '',
  ...rest
}) {
  const hasHeader = Boolean(title || description);
  return (
    <As className={`card ${className}`} {...rest}>
      {hasHeader && (
        <header className="px-4 pt-4 pb-2 sm:px-5 sm:pt-5 border-b border-ink-100">
          {title && (
            <h3 className="text-sm font-semibold text-navy-900">{title}</h3>
          )}
          {description && (
            <p className="text-xs text-ink-500 mt-1">{description}</p>
          )}
        </header>
      )}
      <div className={`p-4 sm:p-5 space-y-4 ${bodyClassName}`}>
        {children}
      </div>
    </As>
  );
}

export default FormSection;