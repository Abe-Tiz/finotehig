import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

const TARGETS = 'button, a, input, select, textarea, [role="button"], [role="switch"]';

function getHint(target) {
  const control = target?.closest?.(TARGETS);
  if (!control || control.disabled || control.hasAttribute('title') || control.hasAttribute('aria-describedby')) return null;
  const label = control.getAttribute('aria-label') || control.getAttribute('data-tooltip');
  const placeholder = control.getAttribute('placeholder');
  const text = (label || placeholder || '').trim();
  if (!text) return null;
  return { control, text };
}

/** App-wide helper for icon-only controls and fields with an accessible hint. */
export function GlobalTooltipLayer() {
  const { t } = useTranslation();
  const [hint, setHint] = useState(null);

  useEffect(() => {
    const clearHint = () => setHint(null);
    const show = (event) => {
      const found = getHint(event.target);
      if (!found) return setHint(null);
      const rect = found.control.getBoundingClientRect();
      setHint({
        text: found.text,
        left: Math.min(Math.max(rect.left + rect.width / 2, 12), window.innerWidth - 12),
        top: rect.top < 52 ? rect.bottom + 8 : Math.max(rect.top - 8, 12),
        below: rect.top < 52,
      });
    };
    const hide = (event) => {
      if (!event.relatedTarget?.closest?.(TARGETS)) setHint(null);
    };

    document.addEventListener('pointerover', show);
    document.addEventListener('pointerout', hide);
    document.addEventListener('focusin', show);
    document.addEventListener('focusout', hide);
    window.addEventListener('scroll', clearHint, true);
    return () => {
      document.removeEventListener('pointerover', show);
      document.removeEventListener('pointerout', hide);
      document.removeEventListener('focusin', show);
      document.removeEventListener('focusout', hide);
      window.removeEventListener('scroll', clearHint, true);
    };
  }, []);

  if (!hint) return null;
  const key = hint.text.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const message = t(`tooltips.${key}`, { defaultValue: hint.text });
  return createPortal(
    <div
      role="tooltip"
      className={`pointer-events-none fixed z-[100] max-w-64 -translate-x-1/2 ${hint.below ? '' : '-translate-y-full'} rounded-md bg-navy-900 px-2.5 py-1.5 text-center text-xs leading-relaxed text-white shadow-lg`}
      style={{ left: hint.left, top: hint.top }}
    >
      {message}
    </div>,
    document.body,
  );
}

export default GlobalTooltipLayer;
