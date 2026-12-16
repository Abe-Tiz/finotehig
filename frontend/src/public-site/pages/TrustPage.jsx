import { Shield, Star, Lock, MapPin, Users, Scale } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SeoHead } from '../components/SeoHead';
import { TrustPillarCard } from '../components/TrustPillarCard';
import { AiDisclaimerBlock } from '../components/AiDisclaimerBlock';
import { PublicPageHero } from '../components/PublicPageHero';

const ICONS = { verification: Shield, reviews: Star, encryption: Lock,
                location: MapPin, sharing: Users, data: Scale };

export default function TrustPage() {
  const { t } = useTranslation();
  const keys = ['verification','reviews','encryption','location','sharing','data'];
  return (
    <>
      <SeoHead title={t('trust.title')} />
      <PublicPageHero eyebrow={t('nav.trust')} title={t('trust.title')} subtitle={t('trust.subtitle', '')} />
      <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-6 md:grid-cols-2">
          {keys.map((k) => (
            <TrustPillarCard key={k} icon={ICONS[k]}
              title={t(`trust.pillars.${k}_title`)}
              text={t(`trust.pillars.${k}_text`)} />
          ))}
        </div>
        <div className="mt-8"><AiDisclaimerBlock /></div>
      </section>
    </>
  );
}
