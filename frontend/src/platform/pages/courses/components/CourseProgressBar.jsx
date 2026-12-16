export function CourseProgressBar({ percent = 0, completedLessons = 0, totalLessons = 0, showDetails = true, className = '' }) {
  const safePercent = Math.min(Math.max(Math.round(percent || 0), 0), 100);
  const isComplete = safePercent >= 100;

  return (
    <div className={`space-y-1.5 ${className}`}>
      {showDetails && (
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-ink-600">
            {totalLessons > 0 ? `${completedLessons} of ${totalLessons} lessons` : `${safePercent}% completed`}
          </span>
          <span className={`font-semibold ${isComplete ? 'text-emerald-600' : 'text-brand-700'}`}>
            {safePercent}%
          </span>
        </div>
      )}
      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden relative">
        <div
          className={`h-full transition-all duration-500 rounded-full ${
            isComplete ? 'bg-emerald-500' : 'bg-brand-600'
          }`}
          style={{ width: `${safePercent}%` }}
        />
      </div>
    </div>
  );
}
