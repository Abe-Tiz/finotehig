import { Link } from 'react-router-dom';
import { Button } from '../../shared/components/ui/Button';

export function CtaBanner({
  title,
  subtitle,
  ctaLabel,
  ctaTo = '/register',
}) {
  return (
    <section className="bg-gradient-brand text-white">
      <div className="max-w-5xl mx-auto px-6 py-14 text-center">
        <h2 className="text-2xl md:text-3xl font-bold text-white">{title}</h2>
        {subtitle && <p className="mt-2 text-white/80 max-w-2xl mx-auto">{subtitle}</p>}
        <div className="mt-6">
          <Link to={ctaTo}><Button size="lg" variant="accent">{ctaLabel}</Button></Link>
        </div>
      </div>
    </section>
  );
}