export function FeatureGrid({ items = [], columns = 3 }) {
  const cols = columns === 2 ? 'md:grid-cols-2' :
               columns === 4 ? 'md:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-3';
  return (
    <div className={`grid gap-6 ${cols}`}>
      {items.map((i) => (
        <div key={i.title} className="card card-body">
          {i.icon && (
            <div className="w-10 h-10 rounded-md bg-brand-50 flex items-center justify-center mb-3">
              <i.icon size={20} className="text-brand-700" />
            </div>
          )}
          <h3 className="font-semibold text-navy-900">{i.title}</h3>
          <p className="text-sm text-ink-500 mt-1 leading-relaxed">{i.text}</p>
        </div>
      ))}
    </div>
  );
}