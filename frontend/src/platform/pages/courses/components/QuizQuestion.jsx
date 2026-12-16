export function QuizQuestion({
  question,
  index,
  total,
  selectedIndex,
  onSelectOption,
  disabled = false,
}) {
  if (!question) return null;

  return (
    <div className="card p-6 border border-slate-200 bg-white space-y-4">
      {/* Question Header */}
      <div className="flex items-center justify-between text-xs font-semibold text-ink-500 uppercase tracking-wider pb-2 border-b border-slate-100">
        <span>Question {index + 1} of {total}</span>
        <span>Single choice</span>
      </div>

      {/* Question Prompt */}
      <h3 className="text-base font-bold text-navy-900 leading-snug">
        {question.question}
      </h3>

      {/* Options */}
      <div className="space-y-2.5 pt-1">
        {(question.options || []).map((opt, optIdx) => {
          const isSelected = selectedIndex === optIdx;
          return (
            <label
              key={optIdx}
              className={`flex items-start gap-3 p-3.5 rounded-xl border transition-all cursor-pointer ${
                isSelected
                  ? 'border-brand-600 bg-brand-50/70 shadow-sm ring-1 ring-brand-500'
                  : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
              } ${disabled ? 'pointer-events-none opacity-80' : ''}`}
            >
              <input
                type="radio"
                name={`question-${index}`}
                checked={isSelected}
                onChange={() => onSelectOption(optIdx)}
                disabled={disabled}
                className="mt-0.5 text-brand-700 focus:ring-brand-500"
              />
              <span className={`text-sm leading-relaxed ${isSelected ? 'font-semibold text-navy-900' : 'text-ink-700'}`}>
                {opt}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
