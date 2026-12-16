import { FileText, Briefcase, MessageSquare } from 'lucide-react';

const ICONS = {
  document: FileText,
  case: Briefcase,
  note: MessageSquare,
};

export function CitationList({ citations = [] }) {
  if (!citations.length) return null;
  return (
    <div className="mt-4 pt-4 border-t border-ink-200">
      <div className="text-xs uppercase text-ink-500 mb-2 tracking-wide">Sources</div>
      <ol className="space-y-2 text-sm">
        {citations.map((c, i) => {
          const Icon = ICONS[c.source_type] || FileText;
          const idx = c.index ?? i + 1;
          return (
            <li key={idx} className="flex items-start gap-2">
              <span className="text-xs text-ink-500 shrink-0 mt-0.5 font-mono">
                [{idx}]
              </span>
              <Icon size={12} className="text-ink-500 shrink-0 mt-1" />
              <div className="min-w-0">
                {c.snippet && (
                  <div className="text-ink-700 line-clamp-2">{c.snippet}</div>
                )}
                {c.source_id && (
                  <div className="text-xs text-ink-500 mt-0.5">
                    {c.source_type} · {String(c.source_id).slice(0, 8)}…
                    {typeof c.score === 'number' && (
                      <> · score {c.score.toFixed(2)}</>
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}