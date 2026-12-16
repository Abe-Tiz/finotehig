import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, FileText, Video, HelpCircle, ChevronDown, ChevronUp, Award } from 'lucide-react';

export function ModuleAccordion({
  courseId,
  modules = [],
  activeLessonId = null,
  onSelectLesson,
  completedLessonIds = [],
  isEnrolled = false,
}) {
  const [openIndex, setOpenIndex] = useState(0);

  if (!modules.length) {
    return <p className="text-sm text-ink-500 p-4">No curriculum modules added yet.</p>;
  }

  const completedSet = new Set(completedLessonIds.map(String));

  return (
    <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden bg-white shadow-sm">
      {modules.map((m, i) => {
        const isOpen = openIndex === i;
        const moduleId = m.id || m._id;
        const lessons = m.lessons || [];
        const moduleCompletedCount = lessons.filter((l) => completedSet.has(String(l.id || l._id))).length;
        const isModuleComplete = lessons.length > 0 && moduleCompletedCount === lessons.length;

        return (
          <div key={moduleId}>
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? null : i)}
              className={`w-full p-4 flex justify-between items-center text-left transition-colors ${
                isOpen ? 'bg-slate-50' : 'hover:bg-slate-50/60'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                    isModuleComplete
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {isModuleComplete ? '✓' : i + 1}
                </div>
                <div>
                  <div className="font-semibold text-navy-900 text-sm">
                    {m.title}
                  </div>
                  <div className="text-xs text-ink-500 flex items-center gap-2 mt-0.5">
                    <span>{lessons.length} lessons</span>
                    {isEnrolled && (
                      <span>• {moduleCompletedCount}/{lessons.length} completed</span>
                    )}
                    {m.quiz && (
                      <span className="text-brand-700 font-medium flex items-center gap-0.5">
                        • <HelpCircle size={11} /> Quiz included
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <span className="text-ink-500">
                {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </span>
            </button>

            {isOpen && (
              <div className="p-2 bg-slate-50/50 space-y-1">
                {/* Lessons List */}
                {lessons.map((l) => {
                  const lessonId = l.id || l._id;
                  const isDone = completedSet.has(String(lessonId));
                  const isActive = String(activeLessonId) === String(lessonId);

                  return (
                    <button
                      key={lessonId}
                      type="button"
                      onClick={() => onSelectLesson && onSelectLesson(l)}
                      className={`w-full flex items-center justify-between p-2.5 rounded-lg text-left text-sm transition-all ${
                        isActive
                          ? 'bg-brand-50 text-brand-900 font-semibold ring-1 ring-brand-300'
                          : 'hover:bg-slate-100 text-ink-700'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 pr-2">
                        {isDone ? (
                          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                        ) : (
                          <Circle size={16} className="text-slate-300 shrink-0" />
                        )}
                        {l.lesson_type === 'video' ? (
                          <Video size={14} className="text-ink-500 shrink-0" />
                        ) : (
                          <FileText size={14} className="text-ink-500 shrink-0" />
                        )}
                        <span className="truncate">{l.title}</span>
                      </div>
                      {l.duration_minutes && (
                        <span className="text-xs text-ink-500 shrink-0">
                          {l.duration_minutes}m
                        </span>
                      )}
                    </button>
                  );
                })}

                {/* Module Quiz Button (if present) */}
                {m.quiz && (
                  <div className="pt-2 pb-1 px-1">
                    <Link
                      to={`/app/courses/${courseId}/modules/${moduleId}/quiz`}
                      className="w-full flex items-center justify-between p-2.5 rounded-lg border border-brand-200 bg-white hover:bg-brand-50/50 text-brand-700 transition-colors text-sm font-semibold shadow-xs"
                    >
                      <div className="flex items-center gap-2">
                        <Award size={16} className="text-brand-700" />
                        <span>Module Assessment Quiz</span>
                      </div>
                      <span className="text-xs bg-brand-100 text-brand-800 px-2 py-0.5 rounded font-medium">
                        {m.quiz.question_count || m.quiz.questions?.length || 0} Qs
                      </span>
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
