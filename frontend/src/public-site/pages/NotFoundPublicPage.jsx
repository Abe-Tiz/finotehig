import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../../shared/components/ui/Button';

export default function NotFoundPublicPage() {
  const { t } = useTranslation();
  return (
    <section className="min-h-[60vh] flex flex-col items-center justify-center text-center px-6">
      <h1 className="text-5xl font-bold text-navy-900">404</h1>
      <p className="text-ink-500 mt-3">{t('notFound.title')}</p>
      <Link to="/" className="mt-6"><Button>{t('notFound.home')}</Button></Link>
    </section>
  );
}