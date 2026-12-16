import { BadgeCheck, Star, GraduationCap, Briefcase, Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';

function initialsOf(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'IN';
}

export function InstructorCard({ instructor, compact = false }) {
  const { t } = useTranslation();
  if (!instructor) {
    return (
      <div className="card p-6 border border-slate-200 bg-white rounded-2xl">
        <h2 className="text-lg font-extrabold text-navy-950 mb-3">{t('publicCourseDetail.instructor')}</h2>
        <p className="text-sm text-ink-500">
          {t('publicCourseDetail.instructor_unavailable')}
        </p>
      </div>
    );
  }

  const {
    name, photo_url: photoUrl, headline, bio, specialties = [],
    years_of_experience: years, is_verified: isVerified,
    rating_avg: ratingAvg, rating_count: ratingCount,
  } = instructor;

  return (
    <div className="card p-6 border border-slate-200 bg-white rounded-2xl">
      <h2 className="text-lg font-extrabold text-navy-950 mb-4">{t('publicCourseDetail.instructor')}</h2>

      <div className="flex items-start gap-4">
        {photoUrl ? (
          <img
            src={photoUrl}
            alt={name}
            className="w-16 h-16 rounded-full object-cover shrink-0 border border-slate-200"
          />
        ) : (
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-brand-500 to-navy-700 flex items-center justify-center text-white font-extrabold text-xl shrink-0">
            {initialsOf(name)}
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h3 className="font-bold text-navy-900 text-base truncate">{name}</h3>
            {isVerified && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                <BadgeCheck size={11} /> {t('publicCourseDetail.verified')}
              </span>
            )}
          </div>

          <p className="text-xs text-brand-700 font-semibold mt-0.5">{headline}</p>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-ink-500">
            {years ? (
              <span className="inline-flex items-center gap-1">
                <Clock size={12} /> {t('publicLawyer.years_experience', { count: years })}
              </span>
            ) : null}
            {ratingAvg ? (
              <span className="inline-flex items-center gap-1">
                <Star size={12} className="fill-amber-400 text-amber-400" />
                <span className="font-semibold text-navy-800">{Number(ratingAvg).toFixed(1)}</span>
                <span>{t('publicLawyer.review_count', { count: Number(ratingCount || 0) })}</span>
              </span>
            ) : null}
          </div>

          {!compact && bio && (
            <p className="text-sm text-ink-600 leading-relaxed mt-3 whitespace-pre-line">
              {bio}
            </p>
          )}

          {!compact && specialties.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {specialties.slice(0, 8).map((specialty) => (
                <span
                  key={specialty}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-navy-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full"
                >
                  <Briefcase size={10} /> {specialty}
                </span>
              ))}
            </div>
          )}

          {!compact && !bio && specialties.length === 0 && (
            <p className="text-sm text-ink-600 leading-relaxed mt-3 flex items-start gap-2">
              <GraduationCap size={16} className="text-brand-700 shrink-0 mt-0.5" />
              <span>{t('publicCourseDetail.educator_fallback')}</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default InstructorCard;
