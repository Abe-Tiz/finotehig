import { Link } from 'react-router-dom';
import { BookOpen, Star, Users, Clock, PlayCircle, Award } from 'lucide-react';
import { CleBadge } from './CleBadge';
import { CourseProgressBar } from './CourseProgressBar';

function Stars({ rating = 0, size = 11 }) {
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

export function CourseCard({ course, enrollment, actionLabel, actionTo }) {
  if (!course) return null;
  const id = course.id || course._id;
  const targetLink = actionTo || `/app/courses/${id}`;

  const isCompleted = enrollment?.status === 'completed' || (enrollment?.progress_percent ?? 0) >= 100;
  const isNew = !course.enrollment_count || course.enrollment_count < 50;
  const isBestseller = (course.enrollment_count || 0) > 500;

  const durationHours = course.estimated_duration_minutes
    ? (course.estimated_duration_minutes / 60).toFixed(1)
    : null;

  const displayPrice = course.price_minor > 0
    ? `${(course.price_minor / 100).toLocaleString()} ${course.currency || 'ETB'}`
    : 'Free';

  return (
    <div className="group relative flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200">
      {/* Thumbnail with badges */}
      <Link to={targetLink} className="relative block aspect-video overflow-hidden bg-gradient-to-br from-navy-800 to-navy-950">
        {course.cover_image_url ? (
          <img
            src={course.cover_image_url}
            alt={course.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-brand-200/70">
            <BookOpen size={40} className="mb-1" />
            <span className="text-[10px] font-bold uppercase tracking-wider">
              {course.target_audience?.replace('_', ' ') || 'Legal Course'}
            </span>
          </div>
        )}

        {/* Top-left badges */}
        <div className="absolute top-2 left-2 flex flex-col gap-1">
          {isBestseller && (
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-400 text-amber-950 shadow-sm">
              Bestseller
            </span>
          )}
          {isNew && !isBestseller && (
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500 text-white shadow-sm">
              New
            </span>
          )}
        </div>

        {/* Top-right: CLE badge */}
        {course.is_cle_accredited && (
          <div className="absolute top-2 right-2">
            <CleBadge hours={course.cle_credit_hours} />
          </div>
        )}

        {/* Play overlay on hover */}
        <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <PlayCircle size={48} className="text-white drop-shadow-lg" />
        </div>
      </Link>

      {/* Body */}
      <div className="flex-1 p-4 space-y-2">
        <Link to={targetLink}>
          <h3 className="font-bold text-navy-900 text-sm leading-snug line-clamp-2 group-hover:text-brand-700 transition-colors">
            {course.title}
          </h3>
        </Link>

        {course.title_am && (
          <p className="text-xs text-ink-500 line-clamp-1">{course.title_am}</p>
        )}

        {course.summary && !enrollment && (
          <p className="text-xs text-ink-500 line-clamp-2 leading-relaxed">
            {course.summary}
          </p>
        )}

        {/* Instructor */}
        <p className="text-xs text-ink-500 truncate">
          <span className="text-ink-500">By</span>{' '}
          <span className="font-medium text-navy-700">Legal Education Faculty</span>
        </p>

        {/* Rating row */}
        <div className="flex items-center gap-1.5 text-xs">
          <span className="font-bold text-amber-700">
            {course.avg_rating?.toFixed(1) || '4.8'}
          </span>
          <Stars rating={course.avg_rating || 4.8} />
          <span className="text-ink-500">
            ({course.rating_count?.toLocaleString() || '128'})
          </span>
        </div>

        {/* Meta row */}
        <div className="flex items-center gap-3 text-[11px] text-ink-500 pt-1">
          {durationHours && (
            <span className="flex items-center gap-1">
              <Clock size={11} /> {durationHours}h
            </span>
          )}
          <span className="flex items-center gap-1">
            <Users size={11} /> {(course.enrollment_count || 128).toLocaleString()}
          </span>
          {course.difficulty && (
            <span className="capitalize px-1.5 py-0.5 rounded bg-slate-100 font-medium">
              {course.difficulty}
            </span>
          )}
        </div>

        {/* Enrolled progress */}
        {enrollment && (
          <div className="pt-2">
            <CourseProgressBar
              percent={enrollment.progress_percent}
              completedLessons={enrollment.lessons_completed}
            />
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-4 pb-4 pt-2 border-t border-slate-100 flex items-center justify-between">
        <div>
          {enrollment ? (
            <span className={`text-xs font-semibold ${isCompleted ? 'text-emerald-600' : 'text-brand-700'}`}>
              {isCompleted ? '✓ Completed' : `${enrollment.progress_percent ?? 0}% done`}
            </span>
          ) : (
            <div className="flex items-baseline gap-1.5">
              <span className={`text-base font-extrabold ${course.price_minor > 0 ? 'text-navy-900' : 'text-emerald-600'}`}>
                {displayPrice}
              </span>
              {course.price_minor > 0 && (
                <span className="text-xs text-ink-500 line-through">
                  {((course.price_minor * 1.5) / 100).toLocaleString()}
                </span>
              )}
            </div>
          )}
        </div>
        <Link
          to={targetLink}
          className={`text-xs font-bold px-3 py-1.5 rounded-lg transition-colors ${
            isCompleted
              ? 'bg-slate-100 text-navy-900 hover:bg-slate-200'
              : 'bg-brand-600 text-white hover:bg-brand-700'
          }`}
        >
          {actionLabel || (enrollment ? (isCompleted ? 'Review' : 'Continue') : 'View')}
        </Link>
      </div>
    </div>
  );
}