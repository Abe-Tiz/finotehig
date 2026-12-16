import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BookOpen, Star, Users, Clock, Award, ArrowRight } from 'lucide-react';

function Stars({ rating = 0, size = 12 }) {
const rounded = Math.round(rating);
return (
<div className="flex items-center gap-0.5">
{[0, 1, 2, 3, 4].map((i) => (
<Star
key={i}
size={size}
className={i < rounded ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}
/>
))}
</div>
);
}

export function CourseHighlightCard({ course }) {
if (!course) return null;
const { t } = useTranslation();

const id = course._id || course.id;
const audienceKey = course.target_audience?.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const instructorName = course.instructor?.name;
const instructorPhoto = course.instructor?.photo_url;
const rating = Number(course.avg_rating || 0);
const ratingCount = Number(course.rating_count || 0);
const durationMinutes = course.estimated_duration_minutes || 0;
const durationLabel = durationMinutes >= 60
? t('publicCourses.duration_hours', { count: (durationMinutes / 60).toFixed(1) })
: t('publicCourses.duration_minutes', { count: durationMinutes || 60 });
const priceLabel = course.is_free || !course.price_minor
? t('publicCourses.free_access')
: `${(course.price_minor / 100).toLocaleString()} ${course.currency || 'ETB'}`;

return (
<Link
to={`/courses/${id}`}
className="group flex flex-col bg-white rounded-3xl border border-slate-200 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden"
>
<div className="relative aspect-video bg-gradient-to-br from-navy-800 via-navy-900 to-slate-900 overflow-hidden">
{course.cover_image_url ? (
<img
src={course.cover_image_url}
alt={course.title}
className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
/>
) : (
<div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
<BookOpen size={38} className="text-brand-300/70 mb-2" />
<span className="text-[10px] font-bold uppercase tracking-widest text-white/60">
{audienceKey ? t(`publicCourses.audiences.${audienceKey}`, { defaultValue: course.target_audience.replace('_', ' ') }) : t('publicCourses.course_label')}
</span>
</div>
)}

{course.is_cle_accredited && (
<div className="absolute top-3 left-3 inline-flex items-center gap-1 bg-emerald-600/90 backdrop-blur-sm text-white text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-md shadow-sm">
<Award size={11} /> CLE · {course.cle_credit_hours || 1}h
</div>
)}

<div className="absolute bottom-3 right-3 inline-flex items-center gap-1 bg-black/70 backdrop-blur-sm text-white text-[10px] font-semibold px-2 py-1 rounded-md">
<Clock size={11} /> {durationLabel}
</div>
</div>

<div className="p-5 flex-1 flex flex-col">
<div className="flex items-center justify-between gap-2 mb-2">
<span className="text-[10px] font-bold uppercase tracking-wider text-brand-700 bg-brand-50 px-2 py-0.5 rounded">
{course.difficulty ? t(`publicCourseDetail.levels.${course.difficulty.toLowerCase()}`, { defaultValue: course.difficulty }) : t('publicCourses.beginner')}
</span>
{ratingCount > 0 ? (
<div className="flex items-center gap-1">
<Stars rating={rating} />
<span className="text-[11px] font-bold text-navy-900">{rating.toFixed(1)}</span>
<span className="text-[10px] text-ink-500">({ratingCount})</span>
</div>
) : (
<span className="text-[10px] text-ink-500">{t('publicCourses.new_course')}</span>
)}
</div>

<h3 className="font-bold text-navy-900 text-base leading-snug line-clamp-2 group-hover:text-brand-700 transition-colors">
{course.title}
</h3>

<p className="text-xs text-ink-500 mt-2 line-clamp-2 leading-relaxed flex-1">
{course.summary || course.description || t('publicCourses.course_fallback')}
</p>

{instructorName && (
<div className="flex items-center gap-2 mt-3 pt-3 border-t border-slate-100">
{instructorPhoto ? (
<img src={instructorPhoto} alt={instructorName} className="w-6 h-6 rounded-full object-cover" />
) : (
<div className="w-6 h-6 rounded-full bg-navy-100 text-navy-700 text-[10px] font-bold flex items-center justify-center">
{instructorName.slice(0, 1).toUpperCase()}
</div>
)}
<span className="text-[11px] text-ink-500 truncate">
<span className="text-ink-500">{t('publicCourses.by')} </span>
<span className="font-semibold text-navy-800">{instructorName}</span>
</span>
</div>
)}

<div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100">
<div className="flex items-center gap-3 text-[11px] text-ink-500">
<span className="inline-flex items-center gap-1">
<Users size={11} /> {(course.enrollment_count || 0).toLocaleString()}
</span>
</div>
<div className="flex items-center gap-2">
<span className={`text-sm font-extrabold ${course.is_free || !course.price_minor ? 'text-emerald-600' : 'text-navy-900'}`}>
{priceLabel}
</span>
<span className="text-brand-700 group-hover:translate-x-1 transition-transform">
<ArrowRight size={14} />
</span>
</div>
</div>
</div>
</Link>
);
}

export default CourseHighlightCard;
