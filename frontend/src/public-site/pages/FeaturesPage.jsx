import { useTranslation } from 'react-i18next';
import { Users, Briefcase, FileText, MessageCircle, CreditCard, Star } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { FeatureGrid } from '../components/FeatureGrid';
import { PublicPageHero } from '../components/PublicPageHero';

const ICONS = [Users, Briefcase, FileText, MessageCircle, CreditCard, Star];

export default function FeaturesPage() {
  const { t } = useTranslation();
  const items = ['verified','cases','documents','consultations','payments','reviews'].map((k, i) => ({
    icon: ICONS[i],
    title: t(`features.items.${k}_title`),
    text:  t(`features.items.${k}_text`),
  }));

  return (
    <>
      <SeoHead title={t('features.title')} description={t('features.subtitle')} />
      <PublicPageHero eyebrow={t('features.eyebrow', t('nav.services'))} title={t('features.title')} subtitle={t('features.subtitle')} />
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
        <FeatureGrid items={items} />
      </section>
    </>
  );
}
