import { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import clsx from 'clsx';
import { Tooltip } from './Tooltip';

const SIZES = { sm: 'btn-sm', md: 'btn-md', lg: 'btn-lg' };
const VARIANTS = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  accent: 'btn-accent',
  ghost: 'btn-ghost',
  danger: 'btn-danger',
  link: 'btn-link',
};

export const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', className, type = 'button', tooltip, title, ...props },
  ref
) {
  const { t } = useTranslation();
  const message = tooltip || title;
  const key = message?.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const translated = message ? t(`tooltips.${key}`, { defaultValue: message }) : '';
  const button = (
    <button
      ref={ref}
      type={type}
      className={clsx(VARIANTS[variant], SIZES[size], className)}
      title={translated ? undefined : title}
      {...props}
    />
  );
  return translated ? <Tooltip content={translated}>{button}</Tooltip> : button;
});
