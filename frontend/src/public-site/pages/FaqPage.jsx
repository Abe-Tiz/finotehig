import { useTranslation } from 'react-i18next';
import { SeoHead } from '../components/SeoHead';
import { FaqAccordion } from '../components/FaqAccordion';
import { PublicPageHero } from '../components/PublicPageHero';

const KEYS = ['law_firm','real_lawyer','free','amharic','safe','internet','cancel'];

export default function FaqPage() {
  const { t } = useTranslation();
  const items = KEYS.map((k) => ({ q: t(`faq.items.${k}_q`), a: t(`faq.items.${k}_a`) }));
  return (
    <>
      <SeoHead title={t('faq.title')} />
      <PublicPageHero eyebrow={t('nav.faq')} title={t('faq.title')} subtitle={t('faq.subtitle', '')} />
      <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
        <div className="rounded-3xl border border-ink-100 bg-white p-4 shadow-sm sm:p-8"><FaqAccordion items={items} /></div>
      </section>
    </>
  );
}
