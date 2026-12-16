import { Link } from 'react-router-dom';
import { Briefcase, Users, Star, Award, BookOpen, Mic } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SeoHead } from '../components/SeoHead';
import { FeatureGrid } from '../components/FeatureGrid';
import { RequirementsList } from '../components/RequirementsList';
import { Button } from '../../shared/components/ui/Button';

const ICONS = { clients: Users, practice: Briefcase, credentials: Award,
                rewards: Star, learn: BookOpen, share: Mic };

export default function ForLawyersPage() {
  const { t } = useTranslation();
  const benefits = ['clients','practice','credentials','rewards','learn','share'].map((k) => ({
    icon: ICONS[k],
    title: t(`forLawyers.benefits.${k}_title`),
    text:  t(`forLawyers.benefits.${k}_text`),
  }));
  const requirements = ['license','identity','degree','address'].map((k) => t(`forLawyers.requirements.${k}`));

  return (
    <>
      <SeoHead title={t('forLawyers.title')} description={t('forLawyers.subtitle')} />
      <section className="bg-gradient-navy text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <h1 className="text-3xl md:text-5xl font-bold text-white max-w-3xl leading-tight">{t('forLawyers.title')}</h1>
          <p className="mt-4 text-ink-100/90 max-w-2xl">{t('forLawyers.subtitle')}</p>
          <div className="mt-8">
            <Link to="/register?type=lawyer"><Button size="lg">{t('forLawyers.register')}</Button></Link>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h2 className="text-2xl md:text-3xl font-bold text-navy-900 text-center">{t('forLawyers.benefits_title')}</h2>
        <div className="mt-10"><FeatureGrid items={benefits} /></div>
      </section>

      <section className="bg-ink-100 py-16">
        <div className="max-w-3xl mx-auto px-4">
          <h2 className="text-2xl font-bold text-navy-900 text-center">{t('forLawyers.requirements_title')}</h2>
          <div className="mt-8 card card-body"><RequirementsList items={requirements} /></div>
          <div className="text-center mt-8">
            <Link to="/register?type=lawyer"><Button size="lg">{t('forLawyers.register')}</Button></Link>
          </div>
        </div>
      </section>
    </>
  );
}