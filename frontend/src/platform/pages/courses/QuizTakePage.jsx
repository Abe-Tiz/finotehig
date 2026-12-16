import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Award, ArrowLeft, Clock, AlertTriangle, Send } from 'lucide-react';
import { useQuiz, useSubmitQuiz } from '../../../hooks/queries/useCoursesQuery';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { QuizQuestion } from './components/QuizQuestion';
import { QuizResultCard } from './components/QuizResultCard';
import toast from 'react-hot-toast';

export default function QuizTakePage() {
  const { courseId, moduleId } = useParams();
  const navigate = useNavigate();

  const { data: quiz, isLoading, isError } = useQuiz(moduleId);
  const submitMutation = useSubmitQuiz();

  const [answers, setAnswers] = useState([]);
  const [submittedResult, setSubmittedResult] = useState(null);
  const [timeLeftSeconds, setTimeLeftSeconds] = useState(null);

  // Initialize answers array when quiz loads
  useEffect(() => {
    if (quiz?.questions) {
      setAnswers(new Array(quiz.questions.length).fill(null));
      if (quiz.time_limit_minutes) {
        setTimeLeftSeconds(quiz.time_limit_minutes * 60);
      }
    }
  }, [quiz]);

  // Timer countdown
  useEffect(() => {
    if (timeLeftSeconds === null || submittedResult !== null) return;
    if (timeLeftSeconds <= 0) {
      toast.error('Time limit reached! Submitting your answers automatically.');
      handleAutoSubmit();
      return;
    }
    const timer = setInterval(() => {
      setTimeLeftSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLeftSeconds, submittedResult]);

  const handleSelectOption = (qIdx, optIdx) => {
    const updated = [...answers];
    updated[qIdx] = optIdx;
    setAnswers(updated);
  };

  const handleAutoSubmit = () => {
    if (!quiz?.questions) return;
    const safeAnswers = answers.map((a) => (a === null ? 0 : a));
    submitMutation.mutate(
      { moduleId, body: { answers: safeAnswers } },
      {
        onSuccess: (res) => {
          const data = res?.data?.data || res?.data || res;
          setSubmittedResult(data);
        },
        onError: (err) => {
          toast.error(err?.message || 'Failed to submit quiz.');
        },
      }
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (answers.some((a) => a === null)) {
      if (!window.confirm('You have unanswered questions. Are you sure you want to submit?')) {
        return;
      }
    }

    const safeAnswers = answers.map((a) => (a === null ? 0 : a));
    submitMutation.mutate(
      { moduleId, body: { answers: safeAnswers } },
      {
        onSuccess: (res) => {
          const data = res?.data?.data || res?.data || res;
          setSubmittedResult(data);
          toast.success(data?.passed ? 'Quiz passed!' : 'Quiz submitted.');
        },
        onError: (err) => {
          toast.error(err?.message || 'Failed to submit quiz.');
        },
      }
    );
  };

  const handleRetake = () => {
    setSubmittedResult(null);
    if (quiz?.questions) {
      setAnswers(new Array(quiz.questions.length).fill(null));
      if (quiz.time_limit_minutes) {
        setTimeLeftSeconds(quiz.time_limit_minutes * 60);
      }
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-48 rounded-xl" />
        <Skeleton className="h-48 rounded-xl" />
      </div>
    );
  }

  if (isError || !quiz) {
    return (
      <div className="max-w-2xl mx-auto card card-body text-center p-8 space-y-4">
        <AlertTriangle size={40} className="text-amber-500 mx-auto" />
        <h2 className="text-xl font-bold text-navy-900">Quiz Not Available</h2>
        <p className="text-sm text-ink-500">
          This module does not currently have an active assessment quiz, or you must be enrolled to take it.
        </p>
        <Link to={`/app/courses/${courseId}`} className="btn btn-primary inline-flex items-center gap-1.5 mx-auto">
          <ArrowLeft size={16} /> Back to Course
        </Link>
      </div>
    );
  }

  // If already submitted and showing results
  if (submittedResult) {
    return (
      <div className="space-y-6 max-w-3xl mx-auto">
        <QuizResultCard
          result={submittedResult}
          courseId={courseId}
          quizTitle={quiz.title}
          onRetake={handleRetake}
          canRetake={true}
        />
      </div>
    );
  }

  const answeredCount = answers.filter((a) => a !== null).length;
  const totalQuestions = quiz.questions?.length || 0;

  const formatTimer = (sec) => {
    const mins = Math.floor(sec / 60);
    const s = sec % 60;
    return `${mins}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <Link
            to={`/app/courses/${courseId}`}
            className="text-xs text-brand-700 hover:underline flex items-center gap-1 mb-1"
          >
            <ArrowLeft size={14} /> Back to Course
          </Link>
          <h1 className="text-xl sm:text-2xl font-bold text-navy-900">{quiz.title || 'Module Assessment'}</h1>
          <p className="text-xs text-ink-500 mt-0.5">
            Passing threshold: <strong>{quiz.passing_score}%</strong> • Answer all questions carefully
          </p>
        </div>

        <div className="flex items-center gap-3">
          {timeLeftSeconds !== null && (
            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono font-bold ${
                timeLeftSeconds < 120
                  ? 'border-rose-300 bg-rose-50 text-rose-700 animate-pulse'
                  : 'border-slate-200 bg-white text-navy-900'
              }`}
            >
              <Clock size={14} /> {formatTimer(timeLeftSeconds)}
            </div>
          )}

          <div className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-100 text-ink-700">
            {answeredCount} of {totalQuestions} answered
          </div>
        </div>
      </div>

      {/* Questions Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {(quiz.questions || []).map((q, idx) => (
          <QuizQuestion
            key={idx}
            question={q}
            index={idx}
            total={totalQuestions}
            selectedIndex={answers[idx]}
            onSelectOption={(optIdx) => handleSelectOption(idx, optIdx)}
          />
        ))}

        {/* Submit Actions */}
        <div className="card p-4 bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
          <div className="text-xs text-ink-500">
            {answeredCount === totalQuestions ? (
              <span className="text-emerald-600 font-semibold">✓ All questions answered</span>
            ) : (
              <span>{totalQuestions - answeredCount} unanswered questions remaining</span>
            )}
          </div>

          <button
            type="submit"
            disabled={submitMutation.isPending}
            className="btn btn-primary flex items-center gap-2 px-6"
          >
            <Send size={15} />
            <span>{submitMutation.isPending ? 'Submitting...' : 'Submit Answers'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
