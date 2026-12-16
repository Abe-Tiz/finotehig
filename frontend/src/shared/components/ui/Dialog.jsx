// src/shared/components/ui/Dialog.jsx
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Button } from './Button';

/**
 * Dialog
 * ──────
 * Centered modal. Renders into document.body via portal.
 * Closes on ESC, backdrop click, and close button.
 *
 * Usage:
 *   <Dialog open={open} onClose={onClose} title="Reschedule">
 *     ...form...
 *   </Dialog>
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',           // sm | md | lg | xl
  closeOnBackdrop = true,
  closeOnEsc = true,
  showClose = true,
}) {
  const { t } = useTranslation();
  useEffect(() => {
    if (!open || !closeOnEsc) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, closeOnEsc, onClose]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  if (!open) return null;

  const widths = {
    sm: 'max-w-sm',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-navy-900/40 backdrop-blur-sm"
        onClick={closeOnBackdrop ? onClose : undefined}
      />

      {/* Panel */}
      <div
        className={`relative bg-white rounded-lg shadow-xl w-full ${widths[size]} max-h-[90vh] flex flex-col`}
      >
        {(title || showClose) && (
          <header className="flex items-start justify-between gap-3 px-5 py-4 border-b border-ink-100">
            <div className="min-w-0">
              {title && (
                <h2 className="text-base font-semibold text-navy-900 truncate">
                  {title}
                </h2>
              )}
              {description && (
                <p className="text-xs text-ink-500 mt-0.5">{description}</p>
              )}
            </div>
            {showClose && (
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded-md text-ink-500 hover:bg-ink-100 hover:text-navy-900"
                aria-label={t('common.close')}
                title={t('tooltips.close')}
              >
                <X size={16} />
              </button>
            )}
          </header>
        )}

        <div className="px-5 py-4 overflow-y-auto">
          {children}
        </div>

        {footer && (
          <footer className="px-5 py-3 border-t border-ink-100 bg-ink-50/50 flex justify-end gap-2">
            {footer}
          </footer>
        )}
      </div>
    </div>,
    document.body
  );
}

export default Dialog;
