import { BookOpen, CalendarDays, Mic, GraduationCap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SeoHead } from '../../components/SeoHead';
import { LearnPillarCard } from '../../components/LearnPillarCard';
import { PublicPageHero } from '../../components/PublicPageHero';

const PILLARS = [
  // { to: '/learn/guides', icon: BookOpen,      key: 'guides'   },
  { to: '/events',       icon: CalendarDays,  key: 'events'   },
  { to: '/media',        icon: Mic,           key: 'podcasts' },
  { to: '/courses',      icon: GraduationCap, key: 'courses'  },
];

export default function LearnHubPage() {
  const { t } = useTranslation();
  return (
    <>
      <SeoHead title={t('learn.title')} description={t('learn.subtitle')} />
      <PublicPageHero eyebrow={t('nav.learn')} title={t('learn.title')} subtitle={t('learn.subtitle')} />
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map((p) => (
            <LearnPillarCard key={p.to} to={p.to} icon={p.icon}
              title={t(`learn.pillars.${p.key}_title`)}
              text={t(`learn.pillars.${p.key}_text`)} />
          ))}
        </div>
      </section>
    </>
  );
}
