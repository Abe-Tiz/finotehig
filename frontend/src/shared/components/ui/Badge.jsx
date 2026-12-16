import clsx from 'clsx';

export function Badge({ className, children, tone = 'pilot' }) {
  const toneClass =
    tone === 'verified' ? 'badge-verified' :
    tone === 'pilot'    ? 'badge-pilot'    :
    'badge-pilot';
  return <span className={clsx(toneClass, className)}>{children}</span>;
}