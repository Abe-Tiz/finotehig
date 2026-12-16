import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export function GuideCard({ guide }) {
  const { t } = useTranslation();
  return (
    <Link to={`/learn/guides/${guide.slug}`} className="card card-body hover:shadow-popover transition-shadow block">
      <h3 className="font-semibold text-navy-900">{guide.title}</h3>
      <p className="text-sm text-ink-500 mt-1">{guide.excerpt}</p>
      <span className="text-xs text-brand-700 mt-3 inline-block">{t('common.readMore')}</span>
    </Link>
  );
}