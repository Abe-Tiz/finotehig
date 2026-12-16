import { useEffect, useState } from 'react';
import { Star, Lock, MessageSquare, CheckCircle2, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import { useRateCourse } from '../../../../hooks/queries/useCoursesQuery';
import { StarRating } from '../../../../shared/components/ui/StarRating';

const DISTRIBUTION_STARS = [5, 4, 3, 2, 1];

function RatingSummary({ summary }) {
  const avg = Number(summary?.avg_rating || 0);
  const count = Number(summary?.rating_count || 0);
  const distribution = summary?.distribution || {};

  return (
    <div className="flex flex-col sm:flex-row items-start gap-6 pb-5 border-b border-slate-100">
      <div className="text-center shrink-0 min-w-[120px]">
        <div className="text-4xl font-extrabold text-navy-900">
          {count > 0 ? avg.toFixed(1) : '—'}
        </div>
        <div className="flex justify-center mt-1">
          <StarRating value={avg} readOnly size={16} />
        </div>
        <div className="text-xs text-ink-500 mt-1">
          {count > 0 ? `${count} ${count === 1 ? 'rating' : 'ratings'}` : 'No ratings yet'}
        </div>
      </div>

      <div className="flex-1 w-full space-y-1.5">
        {DISTRIBUTION_STARS.map((star) => {
          const value = Number(distribution[star] ?? distribution[String(star)] ?? 0);
          const percent = count > 0 ? Math.round((value / count) * 100) : 0;
          return (
            <div key={star} className="flex items-center gap-2 text-xs text-ink-500">
              <span className="w-3 text-right tabular-nums">{star}</span>
              <Star size={11} className="fill-amber-400 text-amber-400 shrink-0" />
              <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-amber-400 rounded-full" style={{ width: `${percent}%` }} />
              </div>
              <span className="w-8 text-right tabular-nums">{percent}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ReviewItem({ review }) {
  return (
    <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-full bg-navy-100 text-navy-700 text-[11px] font-bold flex items-center justify-center shrink-0">
            {(review.user_name || 'L').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-navy-900 truncate">
              {review.user_name || 'Learner'}
            </div>
            <div className="text-[10px] text-emerald-600 flex items-center gap-1">
              <CheckCircle2 size={10} /> Completed this course
            </div>
          </div>
        </div>
        <StarRating value={review.rating} readOnly size={12} />
      </div>
      {review.review && (
        <p className="text-xs text-ink-700 leading-relaxed">{review.review}</p>
      )}
    </div>
  );
}

function ReviewForm({ courseId, userRating, onSubmitted }) {
  const rateMutation = useRateCourse();
  const [rating, setRating] = useState(Number(userRating?.rating) || 0);
  const [review, setReview] = useState(userRating?.review || '');

  useEffect(() => {
    setRating(Number(userRating?.rating) || 0);
    setReview(userRating?.review || '');
  }, [userRating?.rating, userRating?.review]);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!rating) {
      toast.error('Please select a star rating.');
      return;
    }
    rateMutation.mutate(
      { id: courseId, body: { rating, review: review.trim() || null } },
      {
        onSuccess: () => {
          toast.success(userRating ? 'Your review was updated.' : 'Thanks for reviewing this course!');
          onSubmitted?.();
        },
        onError: (err) => toast.error(err?.message || 'Could not save your review.'),
      }
    );
  };

  return (
    <form onSubmit={handleSubmit} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <p className="text-sm font-bold text-navy-900">
            {userRating ? 'Update your review' : 'Rate this course'}
          </p>
          <p className="text-[11px] text-ink-500">Your feedback helps other learners choose.</p>
        </div>
        <StarRating value={rating} onChange={setRating} size={22} />
      </div>

      <textarea
        value={review}
        onChange={(event) => setReview(event.target.value)}
        rows={3}
        maxLength={2000}
        placeholder="What did you learn? Was the course worth it?"
        className="input w-full text-sm"
      />

      <div className="flex items-center justify-between gap-3">
        <span className="text-[10px] text-ink-500">{review.length}/2000</span>
        <button
          type="submit"
          disabled={rateMutation.isPending || !rating}
          className="btn btn-primary btn-sm flex items-center gap-1.5 disabled:opacity-60"
        >
          <Send size={13} />
          {rateMutation.isPending ? 'Saving…' : userRating ? 'Update review' : 'Submit review'}
        </button>
      </div>
    </form>
  );
}

export function CourseReviews({
  courseId, summary, reviews = [], canRate = false,
  userRating = null, blockReason = null, onSubmitted,
}) {
  return (
    <div className="card p-6 border border-slate-200 bg-white rounded-2xl">
      <div className="flex items-center gap-2 mb-4">
        <MessageSquare size={18} className="text-brand-700" />
        <h2 className="text-lg font-extrabold text-navy-950">Ratings & Reviews</h2>
      </div>

      <RatingSummary summary={summary} />

      <div className="pt-5 space-y-4">
        {canRate ? (
          <ReviewForm courseId={courseId} userRating={userRating} onSubmitted={onSubmitted} />
        ) : (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-ink-600">
            <Lock size={14} className="text-slate-400 shrink-0 mt-0.5" />
            <span>{blockReason || 'Complete this course to leave a rating and review.'}</span>
          </div>
        )}

        {reviews.length === 0 ? (
          <div className="text-center py-6 text-ink-500 bg-slate-50 rounded-lg">
            <p className="text-sm">No reviews yet.</p>
            <p className="text-xs mt-1">Learners who finish this course can be the first to review it.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {reviews.map((review) => (
              <ReviewItem key={review._id || review.id} review={review} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default CourseReviews;
