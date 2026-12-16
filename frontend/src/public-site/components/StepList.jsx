export function StepList({ steps = [], orientation = 'horizontal' }) {
  return (
    <ol className={`grid gap-6 ${orientation === 'horizontal' ? 'md:grid-cols-2 lg:grid-cols-4' : ''}`}>
      {steps.map((s, idx) => (
        <li key={s.title} className="flex gap-4">
          <div className="shrink-0 w-8 h-8 rounded-full bg-brand-500 text-white flex items-center justify-center font-semibold text-sm">
            {idx + 1}
          </div>
          <div>
            <h4 className="font-semibold text-navy-900">{s.title}</h4>
            <p className="text-sm text-ink-500 mt-1 leading-relaxed">
              {s.text}
              {s.tag && (
                <span className="ml-2 inline-block text-xs px-2 py-0.5 rounded bg-warning-50 text-warning-700 border border-warning-200">
                  {s.tag}
                </span>
              )}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}