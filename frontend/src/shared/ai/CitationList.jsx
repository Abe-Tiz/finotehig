import { Link } from 'react-router-dom';

const ROUTE_BY_TYPE = {
  case:         (id) => `/app/cases/${id}`,
  document:     (id) => `/app/documents/${id}`,
  consultation: (id) => `/app/consultations/${id}`,
  appointment:  (id) => `/app/appointments/${id}`,
  proclamation: (id) => `/app/ai/research?law=${id}`,
  regulation:   (id) => `/app/ai/research?law=${id}`,
  directive:    (id) => `/app/ai/research?law=${id}`,
};

export function CitationList({ citations = [] }) {
  if (!citations.length) return null;
  return (
    <div className="mt-3 space-y-1.5">
      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
        Sources
      </div>
      {citations.map((c) => {
        const build = ROUTE_BY_TYPE[c.source_type];
        const href = build && c.source_id ? build(c.source_id) : '#';
        return (
          <Link
            key={c.index}
            to={href}
            className="flex items-start gap-2 p-2 rounded-lg hover:bg-slate-50 border border-slate-100"
          >
            <span className="text-[10px] font-bold text-brand-700 bg-brand-50 rounded px-1.5 py-0.5 shrink-0">
              [{c.index}]
            </span>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-800 truncate">
                {c.title || c.filename || c.source_type}
              </div>
              <div className="text-[11px] text-slate-500 line-clamp-2">{c.snippet}</div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}