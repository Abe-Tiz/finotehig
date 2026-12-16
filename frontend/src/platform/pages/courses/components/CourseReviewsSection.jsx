import { useState } from 'react';
import { Star, MessageSquare, Send, CheckCircle2, User } from 'lucide-react';
import { useRateCourse } from '../../../../hooks/queries/useCoursesQuery';
import toast from 'react-hot-toast';

function StarRating({ rating = 0, size = 16, interactive = false, onSelect = null }) {
  const [hovered, setHovered] = useState(0);
  const activeScore = hovered || rating;

  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={!interactive}
          onClick={() => interactive && onSelect && onSelect(star)}
          onMouseEnter={() => interactive && setHovered(star)}
          onMouseLeave={() => interactive && setHovered(0)}
          className={`${interactive ? 'cursor-pointer hover:scale-110 transition-transform' : 'cursor-default'}`}
        >
          <Star
            size={size}
            className={`${
              star <= activeScore
                ? 'fill-amber-400 text-amber-400'
                : 'text-slate-300'
            }`}
          />
        </button>
      ))}
    </div>
  );
}

export function CourseReviewsSection({
  courseId,
  ratingSummary,
  userRating,
  recentRatings = [],
  isEnrolled = false,
  onReviewSubmitted,
}) {
  const rateMutation = useRateCourse();

  const [score, setScore] = useState(userRating?.rating || 5);
  const [reviewText, setReviewText] = useState(userRating?.review || '');
  const [isEditing, setIsEditing] = useState(!userRating);

  const avgRating = ratingSummary?.avg_rating || 5.0;
  const ratingCount = ratingSummary?.rating_count || recentRatings.length || 0;
  const dist = ratingSummary?.distribution || { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!score || score < 1 || score > 5) {
      toast.error('Please select a star rating between 1 and 5.');
      return;
    }

    try {
      await rateMutation.mutateAsync({
        id: courseId,
        body: {
          rating: Number(score),
          review: reviewText.trim() || undefined,
        },
      });
      toast.success('Thank you for rating this course!');
      setIsEditing(false);
      if (onReviewSubmitted) onReviewSubmitted();
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || err?.message || 'Failed to submit rating.');
    }
  };

  return (
    <div className="space-y-8">
      {/* ── Header & Breakdown Banner ── */}
      <div className="card p-6 bg-slate-50 border border-slate-200 rounded-xl">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
          {/* Average Score */}
          <div className="text-center md:text-left space-y-1">
            <div className="text-4xl sm:text-5xl font-black text-navy-900 tracking-tight">
              {avgRating.toFixed(1)}
            </div>
            <div className="flex items-center justify-center md:justify-start">
              <StarRating rating={avgRating} size={18} />
            </div>
            <p className="text-xs text-ink-500 font-medium">
              Course Rating • {ratingCount} {ratingCount === 1 ? 'review' : 'reviews'}
            </p>
          </div>

          {/* Distribution Bars */}
          <div className="md:col-span-2 space-y-1.5 text-xs">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = dist[star] || 0;
              const pct = ratingCount > 0 ? Math.round((count / ratingCount) * 100) : (star === 5 ? 100 : 0);
              return (
                <div key={star} className="flex items-center gap-2">
                  <div className="flex items-center gap-1 w-12 text-ink-600 font-medium shrink-0">
                    <span>{star}</span>
                    <Star size={11} className="fill-amber-400 text-amber-400" />
                  </div>
                  <div className="flex-1 bg-slate-200 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-amber-400 h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-9 text-right text-ink-500 text-[11px] font-mono shrink-0">
                    {pct}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Interactive Rate Form (Enrolled Learners Only) ── */}
      {isEnrolled && (
        <div className="card p-6 border border-brand-200 bg-brand-50/30 rounded-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare size={18} className="text-brand-700" />
              <h3 className="font-bold text-navy-900 text-sm sm:text-base">
                {userRating ? 'Your Rating & Feedback' : 'Rate this Course'}
              </h3>
            </div>
            {userRating && !isEditing && (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="text-xs text-brand-700 hover:underline font-semibold"
              >
                Edit Review
              </button>
            )}
          </div>

          {userRating && !isEditing ? (
            <div className="bg-white p-4 rounded-lg border border-brand-100 space-y-2">
              <div className="flex items-center gap-2">
                <StarRating rating={userRating.rating} size={15} />
                <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
                  <CheckCircle2 size={13} /> Submitted
                </span>
              </div>
              {userRating.review && (
                <p className="text-xs text-ink-700 leading-relaxed italic">
                  "{userRating.review}"
                </p>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                  Your Overall Rating
                </label>
                <div className="flex items-center gap-3">
                  <StarRating
                    rating={score}
                    size={22}
                    interactive={true}
                    onSelect={(s) => setScore(s)}
                  />
                  <span className="text-xs font-bold text-navy-900">
                    {score} of 5 Stars
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                  Review / Practitioner Feedback (Optional)
                </label>
                <textarea
                  rows={3}
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="Share how this course helped your Ethiopian legal practice or client work..."
                  className="w-full text-xs p-3 bg-white border border-slate-200 rounded-lg focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-hidden"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                {userRating && (
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="btn btn-sm btn-secondary text-xs"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={rateMutation.isPending}
                  className="btn btn-sm btn-primary text-xs flex items-center gap-1.5"
                >
                  <Send size={13} />
                  <span>{rateMutation.isPending ? 'Submitting...' : 'Submit Rating'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* ── Student Reviews List ── */}
      <div className="space-y-4">
        <h3 className="font-bold text-navy-900 text-sm sm:text-base">
          Recent Learner Reviews ({recentRatings.length})
        </h3>

        {recentRatings.length === 0 ? (
          <p className="text-xs text-ink-500 py-4 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
            No reviews yet. Enrolled learners can leave ratings and feedback above.
          </p>
        ) : (
          <div className="space-y-3">
            {recentRatings.map((r, idx) => (
              <div
                key={r._id || r.id || idx}
                className="card p-4.5 border border-slate-200 bg-white rounded-xl space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-navy-100 text-navy-800 flex items-center justify-center font-bold text-xs uppercase">
                      {(r.user_name || 'L')[0]}
                    </div>
                    <div>
                      <div className="font-bold text-navy-900">{r.user_name || 'Legal Practitioner'}</div>
                      <div className="text-[10px] text-ink-500 capitalize">{r.user_type || 'Learner'}</div>
                    </div>
                  </div>
                  <StarRating rating={r.rating} size={13} />
                </div>
                {r.review && (
                  <p className="text-xs text-ink-700 leading-relaxed pl-9">
                    {r.review}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
