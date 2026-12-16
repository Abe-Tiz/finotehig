import { CitationList } from './CitationList';

export function AnswerPanel({
  answer,
  citations = [],
  guardrails,
  model,
  latencyMs,
  usedGeneralKnowledge,
}) {
  const triggers = guardrails?.triggers || [];

  return (
    <div className="card card-body space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs uppercase text-ink-500 tracking-wide">AI</span>
        <div className="flex items-center gap-2 text-xs text-ink-500">
          {usedGeneralKnowledge && (
            <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-700">
              General knowledge
            </span>
          )}
          {model && <span>{model}</span>}
          {latencyMs != null && <span>· {latencyMs}ms</span>}
        </div>
      </div>

      <div className="whitespace-pre-wrap text-ink-900 leading-relaxed">
        {answer || '—'}
      </div>

      <CitationList citations={citations} />

      {triggers.length > 0 && (
        <div className="text-xs text-ink-500 pt-2 border-t border-ink-100">
          Guardrails: {triggers.join(', ')}
        </div>
      )}
    </div>
  );
}