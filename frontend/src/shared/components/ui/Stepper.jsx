export function Stepper({ steps = [], current = 0 }) {
  return (
    <ol className="flex flex-wrap items-center gap-3">
      {steps.map((s, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={s.id} className="flex items-center gap-2">
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold ${
                done ? 'bg-success-500 text-white' :
                active ? 'bg-brand-500 text-white' :
                'bg-ink-100 text-ink-500'
              }`}
            >
              {i + 1}
            </div>
            <span className={`text-sm ${active ? 'text-navy-900 font-medium' : 'text-ink-500'}`}>
              {s.label}
            </span>
            {i < steps.length - 1 && (
              <span className="text-ink-300">→</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}