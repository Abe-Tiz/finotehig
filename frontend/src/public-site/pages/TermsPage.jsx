import { useTranslation } from 'react-i18next';
import { SeoHead } from '../components/SeoHead';
import { PublicPageHero } from '../components/PublicPageHero';

export default function TermsPage() {
  const { t } = useTranslation();
  return (
    <>
      <SeoHead title={t('legalPages.terms_title')} />
      <PublicPageHero eyebrow={t('app.name')} title={t('legalPages.terms_title')} subtitle={t('legalPages.terms_subtitle')} align="left" />
      <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-6 text-sm leading-7 text-amber-950 shadow-sm">
          {t('legalPages.terms_placeholder')}
        </div>
      </section>
    </>
  );
}
