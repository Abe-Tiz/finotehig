import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Search, MapPin, ShieldCheck, Languages, LockKeyhole, ArrowRight, Scale } from 'lucide-react';
import { Button } from '../../shared/components/ui/Button';
import { Input } from '../../shared/components/ui/Input';
import { CTAButtons } from './CTAButtons';
import { useLawyerSpecialties } from '../../hooks/queries/useSearchQuery';

// Fallback list — only used while the API loads or if it returns nothing
const FALLBACK = [
  'Family & Marriage',
  'Labor & Employment',
  'Property & Land',
  'Business Registration',
  'Contracts',
  'Criminal Defense',
  'Inheritance',
  'Civil Disputes',
];

export function Hero() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [specialty, setSpecialty] = useState('');
  const [city, setCity] = useState('');

  const { data: apiSpecialties = [] } = useLawyerSpecialties();
  const specialties = apiSpecialties.length > 0 ? apiSpecialties : FALLBACK;

  const onSearch = () => {
    const params = new URLSearchParams();
    if (specialty) params.set('specialty', specialty);
    if (city) params.set('city', city);
    navigate(`/find-lawyer?${params.toString()}`);
  };

  const assurances = [
    { icon: ShieldCheck, title: t('home.assurances.verified_title'), text: t('home.assurances.verified_text') },
    { icon: Languages, title: t('home.assurances.language_title'), text: t('home.assurances.language_text') },
    { icon: LockKeyhole, title: t('home.assurances.privacy_title'), text: t('home.assurances.privacy_text') },
  ];

  return (
    <section className="relative isolate overflow-hidden bg-navy-950 text-white">
      <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="absolute -right-40 -top-48 h-[34rem] w-[34rem] rounded-full bg-brand-500/20 blur-3xl" />
        <div className="absolute -bottom-60 left-1/4 h-[30rem] w-[30rem] rounded-full bg-indigo-500/15 blur-3xl" />
        <div className="absolute inset-0 bg-[linear-gradient(115deg,rgba(7,20,48,.96),rgba(12,34,75,.83)_56%,rgba(12,34,75,.58))]" />
      </div>

      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-18 lg:px-8 lg:py-20">
        <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_.9fr] lg:gap-14">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold tracking-wide text-brand-100">
              <Scale size={14} aria-hidden="true" /> {t('home.hero_eyebrow')}
            </div>
            <h1 className="mt-6 text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              {t('home.hero_title_1')} <span className="text-brand-300">{t('home.hero_title_2')}</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-slate-200 sm:text-lg sm:leading-8">{t('home.hero_subtitle')}</p>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-200">
              <span className="inline-flex items-center gap-2"><ShieldCheck size={16} className="text-emerald-300" />{t('home.hero_trust_note')}</span>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <span>{t('home.pilot_line')}</span>
            </div>
          </div>

          <div className="rounded-3xl border border-white/15 bg-white/[0.07] p-4 shadow-2xl shadow-black/20 backdrop-blur sm:p-5">
            <div className="px-2 pb-4 pt-1">
              <h2 className="text-lg font-semibold text-white">{t('home.search_title')}</h2>
              <p className="mt-1 text-sm leading-6 text-slate-300">{t('home.search_hint')}</p>
            </div>
            <form onSubmit={(e) => { e.preventDefault(); onSearch(); }} className="space-y-3 rounded-2xl bg-white p-3 sm:p-4">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-ink-600">{t('home.search_specialty')}</span>
                <span className="relative block">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" aria-hidden="true" />
                  <select
                    className="input pl-9"
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                  >
                    <option value="">{t('home.search_specialty_any')}</option>
                    {specialties.map((s) => {
                      const key = s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
                      return <option key={s} value={s}>{t(`findLawyer.specialties.${key}`, { defaultValue: s })}</option>;
                    })}
                  </select>
                </span>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-ink-600">{t('home.search_location_label')}</span>
                <span className="relative block">
                  <MapPin size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" aria-hidden="true" />
                  <Input className="pl-9" placeholder={t('home.search_city')} value={city} onChange={(e) => setCity(e.target.value)} />
                </span>
              </label>
              <Button type="submit" className="w-full justify-center gap-2 py-3">
                {t('home.find_lawyer')} <ArrowRight size={16} aria-hidden="true" />
              </Button>
            </form>
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              {assurances.map(({ icon: Icon, title, text }) => (
                <div key={title} className="rounded-xl border border-white/10 bg-navy-900/50 p-3">
                  <Icon size={17} className="text-brand-200" aria-hidden="true" />
                  <p className="mt-2 text-xs font-semibold text-white">{title}</p>
                  <p className="mt-1 text-[11px] leading-4 text-slate-300">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-5 text-sm text-slate-300">
          <span>{t('home.lawyer_cta_note')}</span>
          <CTAButtons primaryTo="/for-lawyers" primaryLabel={t('home.join_lawyer')} secondaryTo="/how-it-works" secondaryLabel={t('home.learn_how')} />
        </div>
      </div>
    </section>
  );
}
