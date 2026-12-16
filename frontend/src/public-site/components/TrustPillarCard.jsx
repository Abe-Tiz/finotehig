export function TrustPillarCard({ icon: Icon, title, text }) {
  return (
    <div className="card card-body">
      {Icon && (
        <div className="w-10 h-10 rounded-md bg-brand-50 flex items-center justify-center mb-3">
          <Icon size={20} className="text-brand-700" />
        </div>
      )}
      <h3 className="font-semibold text-navy-900">{title}</h3>
      <p className="text-sm text-ink-500 mt-1 leading-relaxed">{text}</p>
    </div>
  );
}