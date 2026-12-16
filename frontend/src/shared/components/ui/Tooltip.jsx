import { cloneElement, isValidElement, useId } from 'react';
import { useTranslation } from 'react-i18next';

const position = {
  top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
  bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
  left: 'right-full top-1/2 -translate-y-1/2 mr-2',
  right: 'left-full top-1/2 -translate-y-1/2 ml-2',
};

/** Small, translated helper text shown on hover and keyboard focus. */
export function Tooltip({ children, content, contentKey, side = 'top', className = '' }) {
  const id = useId();
  const { t } = useTranslation();
  const message = contentKey ? t(contentKey, { defaultValue: content || '' }) : content;

  if (!message) return children;
  const trigger = isValidElement(children)
    ? cloneElement(children, {
        'aria-describedby': [children.props['aria-describedby'], id].filter(Boolean).join(' '),
      })
    : children;

  return (
    <span className={`group relative inline-flex ${className}`}>
      {trigger}
      <span
        id={id}
        role="tooltip"
        className={`pointer-events-none absolute z-[100] max-w-64 whitespace-normal rounded-md bg-navy-900 px-2.5 py-1.5 text-xs leading-relaxed text-white shadow-lg opacity-0 invisible transition-opacity group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 ${position[side] || position.top}`}
      >
        {message}
      </span>
    </span>
  );
}

export default Tooltip;
