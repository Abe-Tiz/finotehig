import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  GraduationCap, Clock, Award, Star, Search, Filter, ShieldCheck,
  BookOpen, Sparkles, CheckCircle, ChevronRight, Users, PlayCircle
} from 'lucide-react';
import { SeoHead } from '../../components/SeoHead';
import * as cApi from '../../../api/endpoints/courses';
import { unwrap } from '../../../api/types';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { EmptyState } from '../../../shared/components/ui/EmptyState';
import { PublicPageHero } from '../../components/PublicPageHero';

function Stars({ rating = 0, count = 0 }) {
  const { t } = useTranslation();
  if (!rating) return <span className="text-xs text-ink-500">{t('publicCourses.new_course')}</span>;
  return (
    <div className="flex items-center gap-1 text-xs">
      <Star size={13} className="fill-amber-400 text-amber-400" />
      <span className="font-bold text-navy-900">{rating.toFixed(1)}</span>
      {count > 0 && <span className="text-ink-500">({count})</span>}
    </div>
  );
}

export default function PublicCoursesPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [selectedAudience, setSelectedAudience] = useState('all');
  const [cleOnly, setCleOnly] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['courses', 'public', { cleOnly, selectedAudience, search }],
    queryFn: async () => {
      const params = {};
      if (cleOnly) params.cle = 'true';
      if (selectedAudience !== 'all') params.audience = selectedAudience;
      if (search.trim()) params.search = search.trim();
      return unwrap(await cApi.listPublicCourses(params));
    },
  });

  const items = Array.isArray(data) ? data : data?.items || [];

  return (
    <>
      <SeoHead
        title={t('publicCourses.seo_title')}
        description={t('publicCourses.seo_description')}
      />

      <PublicPageHero tone="dark" align="left" eyebrow={t('publicCourses.eyebrow')} title={t('publicCourses.title')} subtitle={t('publicCourses.subtitle')}>
          {/* Learning highlights */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <ShieldCheck size={16} className="text-emerald-400 shrink-0" />
              <span>{t('publicCourses.cle_credits')}</span>
            </div>
            <div className="flex items-center gap-2">
              <Award size={16} className="text-amber-400 shrink-0" />
              <span>{t('publicCourses.certificates')}</span>
            </div>
            <div className="flex items-center gap-2">
              <Users size={16} className="text-blue-400 shrink-0" />
              <span>{t('publicCourses.instructors')}</span>
            </div>
            <div className="flex items-center gap-2">
              <BookOpen size={16} className="text-purple-400 shrink-0" />
              <span>{t('publicCourses.bilingual')}</span>
            </div>
          </div>
      </PublicPageHero>

      {/* ── Search & Filter Bar ── */}
      <section className="sticky top-16 z-20 bg-white border-b border-slate-200 shadow-xs py-3.5 px-4">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Search input */}
          <div className="relative w-full md:w-96">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('publicCourses.search_placeholder')}
              aria-label={t('publicCourses.search_placeholder')}
              className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-hidden transition"
            />
          </div>

          {/* Audience Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
            {[
              { id: 'all', label: t('publicCourses.all_courses') },
              { id: 'lawyer', label: t('publicCourses.for_lawyers') },
              { id: 'customer', label: t('publicCourses.for_customers') },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedAudience(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition shrink-0 ${
                  selectedAudience === tab.id
                    ? 'bg-navy-900 text-white shadow-xs'
                    : 'bg-slate-100 text-ink-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setCleOnly(!cleOnly)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition shrink-0 ${
                cleOnly
                  ? 'bg-brand-600 text-white shadow-xs'
                  : 'border border-brand-200 text-brand-700 hover:bg-brand-50 bg-white'
              }`}
            >
              <Award size={13} />
              <span>{t('publicCourses.cle_only')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* ── Courses Grid ── */}
      <section className="max-w-6xl mx-auto px-4 py-12">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-xl font-bold text-navy-900">
              {cleOnly ? t('publicCourses.cle_curriculum') : t('publicCourses.explore_curriculum')}
            </h2>
            <p className="text-xs text-ink-500 mt-0.5">
              {t('publicCourses.course_count', { count: items.length })}
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="card p-4 space-y-3">
                <Skeleton className="h-44 w-full rounded-xl" />
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <div role="alert" className="card mx-auto max-w-lg border border-rose-200 bg-white p-10 text-center">
            <h3 className="font-bold text-navy-900">{t('publicCourses.load_error')}</h3>
            <button type="button" onClick={() => refetch()} className="mt-4 font-semibold text-brand-700 hover:underline">{t('publicCourses.retry')}</button>
          </div>
        ) : items.length === 0 ? (
          <div className="card p-12 text-center max-w-lg mx-auto bg-slate-50 border-dashed border-slate-300">
            <BookOpen size={44} className="mx-auto text-slate-300 mb-3" />
            <h3 className="font-bold text-navy-900 text-base">{t('publicCourses.no_results')}</h3>
            <p className="text-xs text-ink-500 mt-1">
              {t('publicCourses.no_results_hint')}
            </p>
            <button
              onClick={() => { setSearch(''); setSelectedAudience('all'); setCleOnly(false); }}
              className="mt-4 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold rounded-lg transition"
            >
              {t('publicCourses.reset_filters')}
            </button>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((c) => {
              const courseId = c._id || c.id;
              const hasCle = Boolean(c.is_cle_accredited);
              const durationMin = c.estimated_duration_minutes || 60;

              return (
                <Link
                  key={courseId}
                  to={`/courses/${courseId}`}
                  className="group card overflow-hidden border border-slate-200 hover:border-brand-400 hover:shadow-lg transition-all duration-200 flex flex-col bg-white"
                >
                  {/* Thumbnail / Cover */}
                  <div className="relative aspect-video bg-navy-900 overflow-hidden">
                    {c.cover_image_url ? (
                      <img
                        src={c.cover_image_url}
                        alt={c.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-navy-900 via-navy-800 to-brand-950 flex flex-col items-center justify-center p-4 text-center">
                        <GraduationCap size={36} className="text-brand-300 mb-2 opacity-80" />
                        <span className="text-xs text-white/70 font-medium line-clamp-1">{c.title}</span>
                      </div>
                    )}

                    {/* CLE badge overlay */}
                    {hasCle && (
                      <div className="absolute top-2.5 left-2.5 bg-brand-600/90 backdrop-blur-xs text-white text-[11px] font-bold px-2 py-0.5 rounded shadow-sm flex items-center gap-1">
                        <Award size={12} />
                        <span>CLE · {c.cle_credit_hours || 1.0}h</span>
                      </div>
                    )}

                    {/* Duration badge */}
                    <div className="absolute bottom-2.5 right-2.5 bg-black/70 backdrop-blur-xs text-white text-[10px] font-medium px-2 py-0.5 rounded flex items-center gap-1">
                      <Clock size={11} />
                        <span>{t('publicCourses.duration_minutes', { count: durationMin })}</span>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      {/* Meta chips */}
                      <div className="flex items-center justify-between text-[11px] text-ink-500 mb-2">
                        <span className="capitalize font-semibold text-brand-700 bg-brand-50 px-2 py-0.5 rounded">
                          {c.difficulty ? t(`publicCourseDetail.levels.${c.difficulty.toLowerCase()}`, { defaultValue: c.difficulty }) : t('publicCourses.beginner')}
                        </span>
                        <Stars rating={c.avg_rating} count={c.rating_count} />
                      </div>

                      {/* Title */}
                      <h3 className="font-bold text-navy-900 text-base group-hover:text-brand-700 transition-colors line-clamp-2 leading-snug">
                        {c.title}
                      </h3>

                      {c.title_am && (
                        <p className="text-xs font-serif text-ink-500 mt-1 line-clamp-1">
                          {c.title_am}
                        </p>
                      )}

                      <p className="text-xs text-ink-500 mt-2 line-clamp-2 leading-relaxed">
                        {c.summary || c.description || t('publicCourses.course_fallback')}
                      </p>
                    </div>

                    {/* Footer */}
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="font-bold text-emerald-600">
                        {c.is_free ? t('publicCourses.free_access') : `${(c.price_minor || 0) / 100} ETB`}
                      </span>
                      <span className="text-brand-700 font-semibold flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                        {t('publicCourses.view_course')} <ChevronRight size={14} />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
