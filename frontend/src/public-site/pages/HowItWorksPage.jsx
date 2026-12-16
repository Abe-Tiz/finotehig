import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SeoHead } from '../components/SeoHead';
import { RoleTabSwitcher } from '../components/RoleTabSwitcher';
import { StepList } from '../components/StepList';
import { PublicPageHero } from '../components/PublicPageHero';

export default function HowItWorksPage() {
  const { t } = useTranslation();
  const [role, setRole] = useState('citizens');

  const steps = role === 'citizens'
    ? [1,2,3,4,5,6].map((n) => ({
        title: t(`howItWorks.citizens.s${n}_title`),
        text:  t(`howItWorks.citizens.s${n}_text`),
        tag:   n === 3 ? t('howItWorks.voice_video_soon') : null,
      }))
    : [1,2,3,4,5].map((n) => ({
        title: t(`howItWorks.lawyers.s${n}_title`),
        text:  t(`howItWorks.lawyers.s${n}_text`),
      }));

  return (
    <>
      <SeoHead title={t('howItWorks.title')} description={t('howItWorks.subtitle')} />
      <PublicPageHero eyebrow={t('howItWorks.eyebrow', t('nav.howItWorks'))} title={t('howItWorks.title')} subtitle={t('howItWorks.subtitle')} />
      <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
        <div className="flex justify-center"><RoleTabSwitcher role={role} onChange={setRole} /></div>
        <div className="mt-10 rounded-3xl border border-ink-100 bg-white p-4 shadow-sm sm:p-8"><StepList steps={steps} orientation="vertical" /></div>
      </section>
    </>
  );
}
