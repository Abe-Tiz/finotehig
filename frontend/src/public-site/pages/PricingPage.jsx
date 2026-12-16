import { useTranslation } from 'react-i18next';
import { CreditCard, Wallet, Building2, Smartphone } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { PilotPricingBanner } from '../components/PilotPricingBanner';
import { FaqAccordion } from '../components/FaqAccordion';
import { usePaymentToggle } from '../../store/paymentToggleStore';
import { PublicPageHero } from '../components/PublicPageHero';

export default function PricingPage() {
  const { t } = useTranslation();
  const { pilot_mode } = usePaymentToggle();

  const faqs = [
    { q: t('pricing.faq_auto_q'),   a: t('pricing.faq_auto_a') },
    { q: t('pricing.faq_double_q'), a: t('pricing.faq_double_a') },
  ];

  return (
    <>
      <SeoHead title={t('pricing.title')} />
      <PublicPageHero eyebrow={t('pricing.eyebrow', t('nav.pricing'))} title={t('pricing.title')} subtitle={t('pricing.subtitle', '')} />
      <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">

        {pilot_mode && <div className="mt-8"><PilotPricingBanner /></div>}

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          <div className="rounded-2xl border border-ink-100 bg-white p-6 shadow-sm">
            <h3 className="font-semibold text-navy-900">{t('pricing.one_time_title')}</h3>
            <p className="text-sm text-ink-500 mt-2">{t('pricing.one_time_text')}</p>
          </div>
          <div className="rounded-2xl border border-ink-100 bg-white p-6 shadow-sm">
            <h3 className="font-semibold text-navy-900">{t('pricing.ways_title')}</h3>
            <p className="text-sm text-ink-500 mt-2">{t('pricing.ways_text')}</p>
            <div className="flex gap-3 mt-4 text-ink-600">
              <CreditCard size={20} /><Smartphone size={20} /><Building2 size={20} /><Wallet size={20} />
            </div>
          </div>
          <div className="rounded-2xl border border-ink-100 bg-white p-6 shadow-sm">
            <h3 className="font-semibold text-navy-900">{t('pricing.pilot_title')}</h3>
            <p className="text-sm text-ink-500 mt-2">{t('pricing.pilot_text')}</p>
            <div className="mt-4"><span className="badge-pilot">{t('pilot.badge')}</span></div>
          </div>
        </div>

        <div className="mt-12 max-w-3xl mx-auto">
          <h2 className="text-xl font-semibold text-navy-900 mb-4">{t('pricing.billing_questions')}</h2>
          <FaqAccordion items={faqs} />
        </div>
      </section>
    </>
  );
}
