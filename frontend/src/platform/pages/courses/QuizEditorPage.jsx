import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  HelpCircle,
  Plus,
  Trash2,
  Save,
  ArrowLeft,
  CheckCircle2,
  Clock,
  RotateCcw,
  Sliders,
} from 'lucide-react';
import { useQuiz, useAddQuiz, useUpdateQuiz } from '../../../hooks/queries/useCoursesQuery';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import toast from 'react-hot-toast';

export default function QuizEditorPage() {
  const { courseId, moduleId } = useParams();
  const navigate = useNavigate();

  const { data: existingQuiz, isLoading } = useQuiz(moduleId);
  const addQuizMutation = useAddQuiz();
  const updateQuizMutation = useUpdateQuiz();

  const [title, setTitle] = useState('');
  const [passingScore, setPassingScore] = useState(70);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState('');
  const [maxAttempts, setMaxAttempts] = useState(0);
  const [questions, setQuestions] = useState([
    {
      question: '',
      options: ['', '', '', ''],
      correct_index: 0,
    },
  ]);

  const isExisting = Boolean(existingQuiz && (existingQuiz._id || existingQuiz.id));

  useEffect(() => {
    if (existingQuiz) {
      setTitle(existingQuiz.title || '');
      setPassingScore(existingQuiz.passing_score ?? 70);
      setTimeLimitMinutes(existingQuiz.time_limit_minutes ?? '');
      setMaxAttempts(existingQuiz.max_attempts ?? 0);
      if (existingQuiz.questions && existingQuiz.questions.length > 0) {
        setQuestions(
          existingQuiz.questions.map((q) => ({
            question: q.question || '',
            options: q.options?.length >= 2 ? [...q.options] : ['', ''],
            correct_index: q.correct_index ?? 0,
          }))
        );
      }
    }
  }, [existingQuiz]);

  const handleAddQuestion = () => {
    setQuestions([
      ...questions,
      {
        question: '',
        options: ['', '', '', ''],
        correct_index: 0,
      },
    ]);
  };

  const handleRemoveQuestion = (idx) => {
    if (questions.length <= 1) {
      toast.error('Quiz must have at least one question.');
      return;
    }
    setQuestions(questions.filter((_, i) => i !== idx));
  };

  const handleQuestionTextChange = (idx, text) => {
    const updated = [...questions];
    updated[idx].question = text;
    setQuestions(updated);
  };

  const handleOptionChange = (qIdx, optIdx, text) => {
    const updated = [...questions];
    updated[qIdx].options[optIdx] = text;
    setQuestions(updated);
  };

  const handleAddOption = (qIdx) => {
    const updated = [...questions];
    if (updated[qIdx].options.length >= 6) {
      toast.error('Maximum 6 options per question.');
      return;
    }
    updated[qIdx].options.push('');
    setQuestions(updated);
  };

  const handleRemoveOption = (qIdx, optIdx) => {
    const updated = [...questions];
    if (updated[qIdx].options.length <= 2) {
      toast.error('A question must have at least 2 options.');
      return;
    }
    updated[qIdx].options.splice(optIdx, 1);
    if (updated[qIdx].correct_index >= updated[qIdx].options.length) {
      updated[qIdx].correct_index = 0;
    }
    setQuestions(updated);
  };

  const handleSetCorrectIndex = (qIdx, optIdx) => {
    const updated = [...questions];
    updated[qIdx].correct_index = optIdx;
    setQuestions(updated);
  };

  const handleSave = async (e) => {
    e.preventDefault();

    if (!title.trim()) {
      toast.error('Please enter a quiz title.');
      return;
    }

    // Validate questions
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.question.trim()) {
        toast.error(`Question ${i + 1} prompt cannot be empty.`);
        return;
      }
      if (q.options.some((o) => !o.trim())) {
        toast.error(`All options in Question ${i + 1} must be filled out.`);
        return;
      }
    }

    const payload = {
      title: title.trim(),
      passing_score: Number(passingScore),
      time_limit_minutes: timeLimitMinutes ? Number(timeLimitMinutes) : null,
      max_attempts: Number(maxAttempts) || 0,
      questions: questions.map((q) => ({
        question: q.question.trim(),
        options: q.options.map((o) => o.trim()),
        correct_index: Number(q.correct_index),
      })),
    };

    try {
      if (isExisting) {
        await updateQuizMutation.mutateAsync({ moduleId, body: payload });
        toast.success('Assessment quiz updated!');
      } else {
        await addQuizMutation.mutateAsync({ moduleId, body: payload });
        toast.success('Assessment quiz created!');
      }
      navigate(`/app/courses/${courseId}/edit`);
    } catch (err) {
      toast.error(err?.message || 'Failed to save quiz.');
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  const isSaving = addQuizMutation.isPending || updateQuizMutation.isPending;

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <Link
            to={`/app/courses/${courseId}/edit`}
            className="text-xs text-brand-700 hover:underline flex items-center gap-1 mb-1"
          >
            <ArrowLeft size={14} /> Back to Course Studio
          </Link>
          <h1 className="text-2xl font-bold text-navy-900">
            {isExisting ? 'Edit Module Assessment' : 'New Module Assessment'}
          </h1>
          <p className="text-xs text-ink-500 mt-0.5">
            Design multiple-choice assessments with automatic grading and passing thresholds.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className="btn btn-primary flex items-center gap-2"
        >
          <Save size={16} />
          <span>{isSaving ? 'Saving...' : 'Save Quiz'}</span>
        </button>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Settings Card */}
        <div className="card p-6 border border-slate-200 bg-white space-y-4">
          <h3 className="font-bold text-navy-900 text-sm flex items-center gap-2">
            <Sliders size={16} className="text-brand-700" />
            <span>Assessment Configuration</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="label">Quiz Title *</label>
              <input
                type="text"
                placeholder="e.g. Module 1: Comprehensive Legal Assessment"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="input w-full"
              />
            </div>

            <div>
              <label className="label">Passing Score Threshold (%)</label>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min="50"
                  max="100"
                  step="5"
                  value={passingScore}
                  onChange={(e) => setPassingScore(Number(e.target.value))}
                  className="flex-1"
                />
                <span className="font-bold text-navy-900 text-sm w-12 text-right">
                  {passingScore}%
                </span>
              </div>
              <p className="text-[11px] text-ink-500 mt-1">
                Learners must achieve at least this percentage to earn the certificate.
              </p>
            </div>

            <div>
              <label className="label">Time Limit (Minutes)</label>
              <input
                type="number"
                min="1"
                max="180"
                placeholder="Leave blank for no time limit"
                value={timeLimitMinutes}
                onChange={(e) => setTimeLimitMinutes(e.target.value)}
                className="input w-full"
              />
            </div>

            <div>
              <label className="label">Max Allowed Attempts</label>
              <input
                type="number"
                min="0"
                max="20"
                placeholder="0 = Unlimited retakes"
                value={maxAttempts}
                onChange={(e) => setMaxAttempts(Number(e.target.value))}
                className="input w-full"
              />
              <p className="text-[11px] text-ink-500 mt-1">Set to 0 to permit unlimited practice retakes.</p>
            </div>
          </div>
        </div>

        {/* Question Builder */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-navy-900 text-base">
              Questions ({questions.length})
            </h3>
            <button
              type="button"
              onClick={handleAddQuestion}
              className="btn btn-sm btn-secondary flex items-center gap-1.5"
            >
              <Plus size={15} /> Add Question
            </button>
          </div>

          {questions.map((q, qIdx) => (
            <div
              key={qIdx}
              className="card p-6 border border-slate-200 bg-white space-y-4 relative group"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-ink-500">
                  Question {qIdx + 1}
                </span>

                <button
                  type="button"
                  onClick={() => handleRemoveQuestion(qIdx)}
                  className="text-ink-500 hover:text-rose-600 p-1 rounded transition-colors"
                  title="Delete question"
                >
                  <Trash2 size={16} />
                </button>
              </div>

              <div>
                <label className="label">Question Prompt *</label>
                <textarea
                  rows={2}
                  placeholder="Enter the legal question or scenario prompt..."
                  value={q.question}
                  onChange={(e) => handleQuestionTextChange(qIdx, e.target.value)}
                  required
                  className="input w-full text-sm"
                />
              </div>

              {/* Options */}
              <div className="space-y-2.5 pt-2">
                <label className="label flex items-center justify-between">
                  <span>Answer Options (select radio for correct answer)</span>
                  <span className="text-[11px] font-normal text-emerald-700">
                    ● Green highlight = Correct answer
                  </span>
                </label>

                {q.options.map((opt, optIdx) => {
                  const isCorrect = q.correct_index === optIdx;
                  return (
                    <div
                      key={optIdx}
                      className={`flex items-center gap-3 p-2.5 rounded-xl border transition-all ${
                        isCorrect
                          ? 'border-emerald-500 bg-emerald-50/50 ring-1 ring-emerald-400'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`correct-${qIdx}`}
                        checked={isCorrect}
                        onChange={() => handleSetCorrectIndex(qIdx, optIdx)}
                        className="text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        title="Mark as correct answer"
                      />

                      <input
                        type="text"
                        placeholder={`Option ${optIdx + 1}`}
                        value={opt}
                        onChange={(e) => handleOptionChange(qIdx, optIdx, e.target.value)}
                        required
                        className="input input-sm flex-1 bg-transparent border-0 focus:ring-0 text-sm"
                      />

                      {q.options.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveOption(qIdx, optIdx)}
                          className="text-slate-400 hover:text-rose-500 p-1"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  );
                })}

                {q.options.length < 6 && (
                  <button
                    type="button"
                    onClick={() => handleAddOption(qIdx)}
                    className="text-xs text-brand-700 hover:underline flex items-center gap-1 pt-1 font-semibold"
                  >
                    <Plus size={13} /> Add another option
                  </button>
                )}
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={handleAddQuestion}
            className="w-full py-4 border-2 border-dashed border-slate-300 hover:border-brand-500 rounded-2xl flex items-center justify-center gap-2 text-sm font-semibold text-ink-600 hover:text-brand-700 transition-colors bg-white hover:bg-brand-50/20"
          >
            <Plus size={18} /> Add Another Question
          </button>
        </div>

        {/* Footer save */}
        <div className="card p-4 bg-slate-50 border border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate(`/app/courses/${courseId}/edit`)}
            className="btn btn-secondary btn-sm"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={isSaving}
            className="btn btn-primary flex items-center gap-2"
          >
            <Save size={16} />
            <span>{isSaving ? 'Saving Quiz...' : 'Save Assessment Quiz'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
