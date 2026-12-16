import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  Eye,
  HeartHandshake,
  LockKeyhole,
  MapPin,
  Scale,
  ShieldCheck,
  UsersRound,
} from 'lucide-react';
import { SeoHead } from '../components/SeoHead';

const VALUE_ICONS = [ShieldCheck, Eye, MapPin, LockKeyhole];
const PILLAR_ICONS = [UsersRound, Scale, HeartHandshake];

export default function AboutPage() {
  const { t } = useTranslation();
  const values = ['trust', 'transparency', 'accessibility', 'privacy'];
  const pillars = ['discover', 'understand', 'connect'];

  return (
    <>
      <SeoHead
        title={t('about.title')}
        description={t('about.hero_text')}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'AboutPage',
          name: t('about.title'),
          description: t('about.hero_text'),
          mainEntity: {
            '@type': 'Organization',
            name: t('app.name'),
            description: t('about.mission_text'),
          },
        }}
      />

      <main className="overflow-hidden">
        <section className="relative isolate bg-navy-950 text-white">
          <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
            <div className="absolute -right-40 -top-44 h-[32rem] w-[32rem] rounded-full bg-brand-500/20 blur-3xl" />
            <div className="absolute -bottom-56 left-1/4 h-[30rem] w-[30rem] rounded-full bg-indigo-500/15 blur-3xl" />
            <div className="absolute inset-0 bg-[linear-gradient(115deg,rgba(7,20,48,.96),rgba(12,34,75,.83)_56%,rgba(12,34,75,.58))]" />
          </div>

          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.1fr_.9fr] lg:px-8 lg:py-24">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold tracking-wide text-brand-100">
                <Scale size={14} aria-hidden="true" />
                {t('about.eyebrow')}
              </div>
              <h1 className="mt-6 text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
                {t('about.hero_title')}
              </h1>
              <p className="mt-6 max-w-xl text-base leading-8 text-slate-200 sm:text-lg">
                {t('about.hero_text')}
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  to="/find-lawyer"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-950/20 transition hover:bg-brand-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  {t('about.primary_action')} <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link
                  to="/how-it-works"
                  className="inline-flex items-center justify-center rounded-lg border border-white/20 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  {t('about.secondary_action')}
                </Link>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-lg lg:ml-auto" aria-label={t('about.connection_illustration')}>
              <div className="absolute inset-8 rounded-full bg-brand-400/20 blur-3xl" aria-hidden="true" />
              <div className="relative rounded-3xl border border-white/15 bg-white/[0.07] p-5 shadow-2xl shadow-black/20 backdrop-blur sm:p-7">
                <div className="flex items-center justify-between border-b border-white/10 pb-5">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-200">{t('about.connection_label')}</p>
                    <p className="mt-1 text-lg font-semibold text-white">{t('about.connection_title')}</p>
                  </div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-400/15 text-brand-200">
                    <HeartHandshake size={22} aria-hidden="true" />
                  </div>
                </div>
                <div className="relative mt-6 space-y-4 before:absolute before:bottom-8 before:left-6 before:top-8 before:w-px before:bg-gradient-to-b before:from-brand-300 before:to-indigo-300/40">
                  {['citizen', 'platform', 'lawyer'].map((key, index) => (
                    <div key={key} className="relative flex items-center gap-4 rounded-2xl border border-white/10 bg-navy-900/60 p-4">
                      <div className={`z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${index === 1 ? 'bg-brand-400 text-navy-950' : 'bg-white/10 text-brand-100'}`}>
                        {index === 0 ? <UsersRound size={20} aria-hidden="true" /> : index === 1 ? <Scale size={20} aria-hidden="true" /> : <ShieldCheck size={20} aria-hidden="true" />}
                      </div>
                      <div>
                        <p className="font-semibold text-white">{t(`about.connection.${key}_title`)}</p>
                        <p className="mt-1 text-sm leading-6 text-slate-300">{t(`about.connection.${key}_text`)}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-5 flex items-center gap-2 text-xs leading-5 text-slate-300">
                  <LockKeyhole size={14} className="shrink-0 text-brand-200" aria-hidden="true" />
                  {t('about.connection_note')}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-[.75fr_1.25fr] lg:gap-16">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-700">{t('about.mission_eyebrow')}</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-navy-950 sm:text-4xl">{t('about.mission_title')}</h2>
            </div>
            <div className="space-y-5 text-base leading-8 text-ink-600 sm:text-lg">
              <p>{t('about.mission_text')}</p>
              <p>{t('about.body')}</p>
            </div>
          </div>
        </section>

        <section className="border-y border-ink-100 bg-slate-50/80">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-700">{t('about.approach_eyebrow')}</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-navy-950 sm:text-4xl">{t('about.approach_title')}</h2>
              <p className="mt-4 leading-7 text-ink-600">{t('about.approach_text')}</p>
            </div>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {pillars.map((key, index) => {
                const Icon = PILLAR_ICONS[index];
                return (
                  <article key={key} className="rounded-2xl border border-ink-100 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                      <Icon size={22} aria-hidden="true" />
                    </div>
                    <h3 className="mt-5 text-lg font-semibold text-navy-950">{t(`about.pillars.${key}_title`)}</h3>
                    <p className="mt-2 text-sm leading-6 text-ink-600">{t(`about.pillars.${key}_text`)}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-700">{t('about.values_eyebrow')}</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-navy-950 sm:text-4xl">{t('about.values_title')}</h2>
            </div>
            <p className="max-w-xl text-sm leading-6 text-ink-600">{t('about.values_intro')}</p>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {values.map((key, index) => {
              const Icon = VALUE_ICONS[index];
              return (
                <article key={key} className="group rounded-2xl border border-ink-100 bg-white p-5 shadow-sm transition hover:border-brand-200 hover:shadow-md">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-50 text-navy-800 transition group-hover:bg-brand-50 group-hover:text-brand-700">
                    <Icon size={20} aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 font-semibold text-navy-950">{t(`about.values.${key}`)}</h3>
                  <p className="mt-2 text-sm leading-6 text-ink-600">{t(`about.value_details.${key}`)}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="px-4 pb-16 sm:px-6 lg:px-8 lg:pb-20">
          <div className="mx-auto flex max-w-7xl flex-col gap-6 rounded-3xl bg-navy-950 px-6 py-9 text-white sm:px-10 sm:py-12 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold sm:text-3xl">{t('about.cta_title')}</h2>
              <p className="mt-3 leading-7 text-slate-300">{t('about.cta_text')}</p>
            </div>
            <Link to="/find-lawyer" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-semibold text-navy-950 transition hover:bg-brand-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-300">
              {t('about.primary_action')} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}
