// src/shared/components/ui/IconButton.jsx
import { useTranslation } from 'react-i18next';
import { Tooltip } from './Tooltip';

export function IconButton({
  children,
  onClick,
  title,
  'aria-label': ariaLabel,
  disabled,
  variant = 'ghost',
  size = 'md',
  className = '',
  ...rest
}) {
  const { t } = useTranslation();
  const helpText = title || ariaLabel || '';
  const helpKey = helpText.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const translatedHelp = helpText ? t(`tooltips.${helpKey}`, { defaultValue: helpText }) : '';
  const sizes = { sm: 'p-1', md: 'p-2', lg: 'p-3' };
  const variants = {
    ghost: 'text-ink-600 hover:bg-ink-100 hover:text-navy-900',
    danger: 'text-danger-600 hover:bg-danger-50',
    brand: 'text-brand-700 hover:bg-brand-50',
  };
  const button = (
    <button
      type="button"
      onClick={onClick}
      aria-label={translatedHelp || ariaLabel || undefined}
      disabled={disabled}
      className={`rounded-md inline-flex items-center justify-center disabled:opacity-50 ${sizes[size]} ${variants[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );

  return translatedHelp ? (
    <Tooltip content={translatedHelp} className="align-middle">
      {button}
    </Tooltip>
  ) : button;
}

export default IconButton;
