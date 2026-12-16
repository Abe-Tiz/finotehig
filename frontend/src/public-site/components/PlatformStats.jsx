import { Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { usePublicStats } from '../../hooks/queries/usePublicQuery';

function fmt(value) {
  if (value == null) return '—';
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K+`;
  return `${value}+`;
}

export function PlatformStats() {
  const { t } = useTranslation();
  const { data = {}, isLoading } = usePublicStats();

  const items = [
    { value: fmt(data.verified_lawyers),        label: t('home.stats.lawyers') },
    { value: fmt(data.citizens_served),         label: t('home.stats.citizens') },
    { value: fmt(data.consultations_completed), label: t('home.stats.consultations') },
    { value: fmt(data.appointments_completed),  label: t('home.stats.appointments') },
    { value: fmt(data.cases_handled),           label: t('home.stats.cases') },
    // { value: data.average_rating ? Number(data.average_rating).toFixed(1) : '—',
    //   label: t('home.stats.rating'), icon: Star },
  ];

  return (
    <section className="bg-white border-b border-ink-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-2 md:grid-cols-6 gap-6">
          {items.map((s) => (
            <div key={s.label} className="text-center">
              <div className="flex items-center justify-center gap-1 text-2xl md:text-3xl font-bold text-navy-900">
                {s.icon && <s.icon size={22} className="text-brand-700" fill="currentColor" />}
                {isLoading ? <span className="text-ink-300">…</span> : s.value}
              </div>
              <div className="text-xs md:text-sm text-ink-500 mt-1">{s.label}</div>
            </div>
          ))}
        </div>
        <p className="text-center text-xs text-ink-500 mt-6">
          {t('home.stats_note', { date: data.updated_at || '—' })}
        </p>
      </div>
    </section>
  );
}