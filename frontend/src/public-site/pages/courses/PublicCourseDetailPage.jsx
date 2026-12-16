import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  GraduationCap, Clock, Award, Star, CheckCircle2,
  BookOpen, ChevronDown, ChevronUp, Users, ArrowRight,
  Globe, Video, FileText, HelpCircle
} from 'lucide-react';
import { SeoHead } from '../../components/SeoHead';
import * as cApi from '../../../api/endpoints/courses';
import { unwrap } from '../../../api/types';
import { Button } from '../../../shared/components/ui/Button';
import { useAuthStore } from '../../../store/authStore';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { InstructorCard } from '../../../platform/pages/courses/components/InstructorCard';

function StarRating({ rating = 0, size = 15 }) {
  const full = Math.floor(rating);
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <Star
          key={s}
          size={size}
          className={s <= full ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}
        />
      ))}
    </div>
  );
}

export default function PublicCourseDetailPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const accessToken = useAuthStore((s) => s.accessToken);

  const { data: detailData, isLoading, isError, refetch } = useQuery({
    queryKey: ['course', id],
    queryFn: async () => unwrap(await cApi.getPublicCourse(id)),
    enabled: Boolean(id),
  });

  const course = detailData?.course || detailData;
  const modules = detailData?.modules || [];
  const instructor = detailData?.instructor || null;
  const ratingSummary = detailData?.rating_summary || { avg_rating: course?.avg_rating, rating_count: course?.rating_count || 0, distribution: {} };
  const recentRatings = detailData?.recent_ratings || [];

  const [openModuleIndex, setOpenModuleIndex] = useState(0);

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 space-y-8">
        <Skeleton className="h-64 rounded-2xl" />
        <div className="grid md:grid-cols-3 gap-8">
          <div className="md:col-span-2 space-y-4">
            <Skeleton className="h-40 rounded-xl" />
            <Skeleton className="h-60 rounded-xl" />
          </div>
          <Skeleton className="h-96 rounded-xl" />
        </div>
      </div>
    );
  }

  if (isError) {
    return <div role="alert" className="mx-auto max-w-2xl px-4 py-20 text-center"><h1 className="text-xl font-bold text-navy-900">{t('publicCourseDetail.load_error')}</h1><button type="button" onClick={() => refetch()} className="mt-4 font-semibold text-brand-700 hover:underline">{t('publicCourseDetail.retry')}</button></div>;
  }

  if (!course) {
    return (
      <div className="max-w-md mx-auto my-24 text-center p-8 card bg-white border border-slate-200">
        <BookOpen size={40} className="mx-auto text-ink-300 mb-3" />
        <h2 className="text-xl font-bold text-navy-900">{t('publicCourseDetail.not_found')}</h2>
        <p className="text-xs text-ink-500 mt-1">{t('publicCourseDetail.not_found_hint')}</p>
        <Link to="/courses" className="mt-4 inline-block btn btn-primary text-xs">
          {t('publicCourseDetail.browse_courses')}
        </Link>
      </div>
    );
  }

  const enrollHref = accessToken
    ? `/app/courses/${id}`
    : `/login?next=${encodeURIComponent(`/app/courses/${id}`)}`;

  const allLessons = modules.flatMap((m) => m.lessons || []);
  const totalMinutes = allLessons.reduce((sum, l) => sum + Math.round((l.duration_seconds || 0) / 60), 0) || course.estimated_duration_minutes || 60;
  const learningOutcomes = Array.isArray(course.learning_outcomes) ? course.learning_outcomes : [];

  return (
    <>
      <SeoHead
        title={`${course.title} | ${t('publicCourseDetail.seo_suffix')}`}
        description={course.description || course.summary}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Course',
          name: course.title,
          description: course.description || course.summary,
          provider: { '@type': 'Organization', name: 'Catchy Finote-hig' },
        }}
      />

      {/* ── LinkedIn-Style Hero Banner ── */}
      <section className="bg-gradient-to-b from-navy-950 via-navy-900 to-navy-950 text-white py-12 md:py-16 px-4 border-b border-navy-800">
        <div className="max-w-6xl mx-auto">
          <Link to="/courses" className="text-xs text-brand-300 hover:text-brand-200 inline-flex items-center gap-1 mb-4 transition">
            ← {t('publicCourseDetail.back_to_courses')}
          </Link>

          <div className="grid lg:grid-cols-3 gap-8 items-start">
            <div className="lg:col-span-2 space-y-4">
              {/* Badges row */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {course.is_cle_accredited && (
                  <span className="bg-brand-500/20 text-brand-300 border border-brand-500/40 px-2.5 py-0.5 rounded font-bold flex items-center gap-1">
                    <Award size={13} />
                    <span>{t('publicCourseDetail.cle_hours', { count: course.cle_credit_hours || 1.0 })}</span>
                  </span>
                )}
                <span className="bg-white/10 text-white/90 px-2.5 py-0.5 rounded font-semibold capitalize">
                  {course.difficulty ? t(`publicCourseDetail.levels.${course.difficulty.toLowerCase()}`, { defaultValue: course.difficulty }) : t('publicCourseDetail.beginner')}
                </span>
                <span className="bg-white/10 text-white/90 px-2.5 py-0.5 rounded">
                  {course.language === 'am' ? t('publicCourseDetail.amharic') : t('publicCourseDetail.english')}
                </span>
              </div>

              {/* Title & subtitle */}
              <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
                {course.title}
              </h1>

              {course.title_am && (
                <p className="text-sm sm:text-base font-serif text-ink-300">
                  {course.title_am}
                </p>
              )}

              <p className="text-ink-300 text-sm sm:text-base leading-relaxed">
                {course.summary || course.description}
              </p>

              {/* Rating and Learner Stats */}
              <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-ink-300">
                <div className="flex items-center gap-1.5">
                  <StarRating rating={ratingSummary.avg_rating || 0} size={14} />
                  <span className="font-bold text-white">
                    {ratingSummary.avg_rating ? Number(ratingSummary.avg_rating).toFixed(1) : t('publicCourseDetail.new_rating')}
                  </span>
                  <span>{t('publicCourseDetail.rating_count', { count: ratingSummary.rating_count || 0 })}</span>
                </div>
                <span>•</span>
                <div className="flex items-center gap-1">
                  <Users size={14} className="text-brand-400" />
                  <span>{t('publicCourseDetail.enrollment_count', { count: course.enrollment_count || 0 })}</span>
                </div>
                <span>•</span>
                <div className="flex items-center gap-1">
                  <Clock size={14} className="text-amber-400" />
                  <span>{t('publicCourseDetail.duration_minutes', { count: totalMinutes })}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Main Layout with Sticky Card ── */}
      <section className="max-w-6xl mx-auto px-4 py-10">
        <div className="grid lg:grid-cols-3 gap-10 items-start">
          {/* Left Column: Course Details */}
          <div className="lg:col-span-2 space-y-10">
            {/* What you'll learn */}
            {learningOutcomes.length > 0 && <div className="card p-6 border border-slate-200 bg-white">
              <h2 className="text-lg font-bold text-navy-900 mb-4 flex items-center gap-2">
                <CheckCircle2 size={18} className="text-brand-700" />
                {t('publicCourseDetail.learning_outcomes')}
              </h2>
              <div className="grid sm:grid-cols-2 gap-3 text-sm text-ink-700">
                {learningOutcomes.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2.5">
                    <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>}

            {/* Course Description */}
            {(course.description || course.summary) && <div className="space-y-3">
              <h2 className="text-lg font-bold text-navy-900">{t('publicCourseDetail.about')}</h2>
              <div className="text-sm text-ink-700 leading-relaxed space-y-3 whitespace-pre-line">
                {course.description || course.summary}
              </div>
            </div>}

            {/* Instructor */}
            <InstructorCard instructor={instructor} />

            {/* Curriculum Syllabus Accordion */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-lg font-bold text-navy-900">{t('publicCourseDetail.curriculum')}</h2>
                  <p className="text-xs text-ink-500 mt-0.5">
                    {t('publicCourseDetail.curriculum_summary', { modules: modules.length, lessons: allLessons.length })}
                  </p>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden bg-white">
                {modules.length === 0 ? (
                  <p className="text-xs text-ink-500 p-4">{t('publicCourseDetail.syllabus_unavailable')}</p>
                ) : (
                  modules.map((m, idx) => {
                    const isOpen = openModuleIndex === idx;
                    const lessons = m.lessons || [];

                    return (
                      <div key={m.id || m._id || idx}>
                        <button
                          type="button"
                          onClick={() => setOpenModuleIndex(isOpen ? null : idx)}
                          className={`w-full p-4 flex items-center justify-between text-left transition ${
                            isOpen ? 'bg-slate-50' : 'hover:bg-slate-50/60'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center">
                              {idx + 1}
                            </span>
                            <div>
                              <div className="font-semibold text-navy-900 text-sm">{m.title}</div>
                              <div className="text-xs text-ink-500 flex items-center gap-2 mt-0.5">
                                <span>{t('publicCourseDetail.lesson_count', { count: lessons.length })}</span>
                                {m.quiz && (
                                  <span className="text-brand-700 font-semibold flex items-center gap-1">
                                    • <HelpCircle size={11} /> {t('publicCourseDetail.module_quiz')}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          {isOpen ? <ChevronUp size={16} className="text-ink-500" /> : <ChevronDown size={16} className="text-ink-500" />}
                        </button>

                        {isOpen && (
                          <div className="p-3 bg-slate-50/50 space-y-1.5 border-t border-slate-100">
                            {lessons.map((l, lIdx) => (
                              <div
                                key={l.id || l._id || lIdx}
                                className="flex items-center justify-between p-2 rounded-lg text-xs text-ink-700 bg-white border border-slate-100"
                              >
                                <div className="flex items-center gap-2">
                                  {l.lesson_type === 'video' ? (
                                    <Video size={13} className="text-brand-700 shrink-0" />
                                  ) : (
                                    <FileText size={13} className="text-brand-700 shrink-0" />
                                  )}
                                  <span>{l.title}</span>
                                </div>
                                <span className="text-ink-500">
                                  {t('publicCourseDetail.duration_minutes', { count: Math.round((l.duration_seconds || 600) / 60) })}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Ratings & Reviews Section */}
            <div className="space-y-6 pt-4 border-t border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-navy-900">{t('publicCourseDetail.reviews_title')}</h2>
                  <p className="text-xs text-ink-500 mt-0.5">{t('publicCourseDetail.reviews_subtitle')}</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-3xl font-black text-navy-900">
                    {ratingSummary.avg_rating ? Number(ratingSummary.avg_rating).toFixed(1) : '—'}
                  </div>
                  <div>
                    <StarRating rating={ratingSummary.avg_rating || 0} size={16} />
                    <div className="text-xs text-ink-500 mt-0.5">
                      {t('publicCourseDetail.total_ratings', { count: ratingSummary.rating_count || 0 })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Reviews list */}
              {recentRatings.length === 0 ? (
                <div className="p-6 text-center card bg-slate-50 border-slate-200 text-xs text-ink-500">
                  {t('publicCourseDetail.no_reviews')}
                </div>
              ) : (
                <div className="space-y-3">
                  {recentRatings.map((rev) => (
                    <div key={rev._id || rev.id} className="card p-4 border border-slate-200 bg-white space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <div className="font-bold text-navy-900">{rev.user_name || t('publicCourseDetail.learner')}</div>
                        <StarRating rating={rev.rating} size={12} />
                      </div>
                      {rev.review && (
                        <p className="text-xs text-ink-700 leading-relaxed italic">
                          "{rev.review}"
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Sticky Action / Enrollment Card */}
          <div className="lg:sticky lg:top-24 space-y-6">
            <div className="card overflow-hidden border border-slate-200 shadow-md bg-white">
              {/* Media Preview */}
              <div className="aspect-video bg-navy-950 relative overflow-hidden">
                {course.cover_image_url ? (
                  <img src={course.cover_image_url} alt={course.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
                    <GraduationCap size={44} className="text-brand-300 mb-2" />
                    <span className="text-xs text-white/80 font-medium">{t('publicCourseDetail.course_preview')}</span>
                  </div>
                )}
              </div>

              {/* Price & Action */}
              <div className="p-6 space-y-5">
                <div>
                  <div className="text-2xl font-black text-navy-900">
                    {course.is_free ? t('publicCourseDetail.free_access') : `${(course.price_minor || 0) / 100} ETB`}
                  </div>
                </div>

                <Link to={enrollHref} className="block w-full">
                  <Button size="lg" className="w-full text-sm font-bold flex items-center justify-center gap-2">
                    <span>{accessToken ? t('publicCourseDetail.start_learning') : t('publicCourseDetail.enroll')}</span>
                    <ArrowRight size={16} />
                  </Button>
                </Link>

                {/* Features Checklist */}
                <div className="pt-4 border-t border-slate-100 space-y-2.5 text-xs text-ink-700">
                  <div className="flex items-center gap-2.5">
                    <Clock size={15} className="text-brand-700 shrink-0" />
                    <span>{t('publicCourseDetail.duration_minutes', { count: totalMinutes })}</span>
                  </div>
                  {course.is_cle_accredited && (
                    <div className="flex items-center gap-2.5 font-semibold text-brand-700">
                      <Award size={15} className="text-brand-700 shrink-0" />
                      <span>{t('publicCourseDetail.cle_hours', { count: course.cle_credit_hours || 1.0 })}</span>
                    </div>
                  )}
                  {course.language && <div className="flex items-center gap-2.5">
                    <Globe size={15} className="text-brand-700 shrink-0" />
                    <span>{course.language === 'am' ? t('publicCourseDetail.amharic') : t('publicCourseDetail.english')}</span>
                  </div>}
              </div>
            </div>
          </div>
        </div>
        </div>
      </section>
    </>
  );
}
