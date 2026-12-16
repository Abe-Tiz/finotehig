import { Link } from 'react-router-dom';

export function LearnPillarCard({ to, icon: Icon, title, text }) {
  return (
    <Link to={to} className="card card-body hover:shadow-popover transition-shadow block">
      {Icon && (
        <div className="w-10 h-10 rounded-md bg-accent-50 flex items-center justify-center mb-3">
          <Icon size={20} className="text-accent-700" />
        </div>
      )}
      <h3 className="font-semibold text-navy-900">{title}</h3>
      <p className="text-sm text-ink-500 mt-1 leading-relaxed">{text}</p>
    </Link>
  );
}