import { Link } from 'react-router-dom';
import { Button } from '../../shared/components/ui/Button';

export function CTAButtons({
  primaryTo = '/find-lawyer',
  primaryLabel,
  secondaryTo = '/for-lawyers',
  secondaryLabel,
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Link to={primaryTo}><Button size="lg">{primaryLabel}</Button></Link>
      <Link to={secondaryTo}><Button size="lg" variant="accent">{secondaryLabel}</Button></Link>
    </div>
  );
}