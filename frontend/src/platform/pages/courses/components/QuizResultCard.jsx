import { Award, CheckCircle2, RotateCcw, XCircle, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export function QuizResultCard({
  result,
  courseId,
  quizTitle,
  onRetake,
  canRetake = true,
}) {
  if (!result) return null;

  const { score, passed, correct_answers, total_questions, passing_score, detail } = result;

  return (
    <div className="card max-w-2xl mx-auto overflow-hidden border border-slate-200 bg-white shadow-md">
      {/* Header Banner */}
      <div
        className={`p-6 text-white text-center ${
          passed
            ? 'bg-gradient-to-r from-emerald-600 to-teal-700'
            : 'bg-gradient-to-r from-rose-600 to-rose-700'
        }`}
      >
        <div className="inline-flex p-3 rounded-full bg-white/20 mb-3">
          {passed ? (
            <CheckCircle2 size={40} className="text-white" />
          ) : (
            <XCircle size={40} className="text-white" />
          )}
        </div>
        <h2 className="text-2xl font-extrabold">
          {passed ? 'Quiz Passed! Congratulations 🎉' : 'Assessment Not Passed'}
        </h2>
        <p className="text-sm mt-1 opacity-90">
          {passed
            ? 'You demonstrated proficient understanding of this legal module.'
            : `You need at least ${passing_score}% to pass this assessment.`}
        </p>

        {/* Score pill */}
        <div className="mt-4 inline-flex items-center gap-3 bg-white/10 backdrop-blur-sm px-4 py-2 rounded-full border border-white/20">
          <span className="text-2xl font-black">{score}%</span>
          <span className="text-xs uppercase tracking-wider opacity-80">
            ({correct_answers} of {total_questions} correct)
          </span>
        </div>
      </div>

      {/* Answer Breakdown */}
      {detail && detail.length > 0 && (
        <div className="p-6 space-y-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-ink-500">
            Question Review
          </h4>
          <div className="space-y-2">
            {detail.map((item, idx) => (
              <div
                key={idx}
                className={`flex items-center justify-between p-3 rounded-lg border text-sm ${
                  item.correct
                    ? 'border-emerald-200 bg-emerald-50/50 text-emerald-900'
                    : 'border-rose-200 bg-rose-50/50 text-rose-900'
                }`}
              >
                <div className="flex items-center gap-2">
                  {item.correct ? (
                    <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                  ) : (
                    <XCircle size={16} className="text-rose-600 shrink-0" />
                  )}
                  <span className="font-medium">Question {idx + 1}</span>
                </div>
                <span className="text-xs font-semibold">
                  {item.correct ? 'Correct' : 'Incorrect'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="p-6 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
        {canRetake && (
          <button
            type="button"
            onClick={onRetake}
            className="btn btn-secondary flex items-center gap-1.5"
          >
            <RotateCcw size={15} /> Retake Quiz
          </button>
        )}

        {courseId && (
          <Link
            to={`/app/courses/${courseId}`}
            className="btn btn-primary flex items-center gap-1.5 ml-auto"
          >
            Return to Course <ArrowRight size={15} />
          </Link>
        )}
      </div>
    </div>
  );
}
