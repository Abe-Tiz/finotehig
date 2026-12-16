import { Link, useLocation } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export function Breadcrumbs() {
  const { pathname } = useLocation();
  const parts = pathname.split('/').filter(Boolean);

  return (
    <nav className="text-xs text-ink-500 flex items-center gap-1">
      {parts.map((p, i) => {
        const to = '/' + parts.slice(0, i + 1).join('/');
        const isLast = i === parts.length - 1;
        const label = p.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
        return (
          <span key={to} className="flex items-center gap-1">
            {isLast ? (
              <span className="text-navy-900 font-medium">{label}</span>
            ) : (
              <Link to={to} className="hover:text-brand-700">{label}</Link>
            )}
            {!isLast && <ChevronRight size={12} />}
          </span>
        );
      })}
    </nav>
  );
}