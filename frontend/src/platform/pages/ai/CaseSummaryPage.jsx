import { useEffect } from 'react';
import { useParams, Navigate } from 'react-router-dom';
import { useSummarizeCase, useCaseSummary } from '../../../hooks/queries/useAiQuery';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { DisclaimerBanner } from './components/DisclaimerBanner';
import { HumanVerifiedBadge } from './components/HumanVerifiedBadge';

const isRealId = (v) => v && v !== 'new' && v !== ':id';

export default function CaseSummaryPage() {
  const { caseId } = useParams();
  const valid = isRealId(caseId);

  const existing = useCaseSummary(valid ? caseId : '');
  const summarize = useSummarizeCase();

  useEffect(() => {
    if (valid && !existing.data && !summarize.isPending) {
      summarize.mutate(caseId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId, valid]);

  if (!valid) return <Navigate to="/app/cases" replace />;
  if (existing.isLoading || summarize.isPending) return <Skeleton className="h-64" />;

  const data = existing.data || summarize.data?.data?.data;

  return (
    <div className="space-y-6 max-w-4xl">
      <header className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-2xl font-bold text-navy-900">Case summary</h1>
        {data && <HumanVerifiedBadge verified={!!data.human_verified} />}
      </header>
      <DisclaimerBanner />

      {!data ? (
        <div className="card card-body text-ink-500">No summary available.</div>
      ) : (
        <div className="card card-body space-y-4">
          <Section title="Overview">
            <p className="whitespace-pre-wrap">{data.summary}</p>
          </Section>

          {data.key_points?.length > 0 && (
            <Section title="Key points">
              <ul className="list-disc list-inside space-y-1 text-sm">
                {data.key_points.map((p, i) => <li key={i}>{p}</li>)}
              </ul>
            </Section>
          )}

          {data.events?.length > 0 && (
            <Section title="Timeline">
              <ol className="space-y-2 text-sm">
                {data.events.map((e, i) => (
                  <li key={i} className="border-l-2 border-brand-200 pl-3">
                    <div className="font-medium text-navy-900">{e.title || e.type}</div>
                    {e.at && (
                      <div className="text-xs text-ink-500">
                        {new Date(e.at).toLocaleString()}
                      </div>
                    )}
                    {e.description && (
                      <div className="text-ink-700 mt-0.5">{e.description}</div>
                    )}
                  </li>
                ))}
              </ol>
            </Section>
          )}
        </div>
      )}
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div>
      <div className="text-xs uppercase text-ink-500 mb-2 tracking-wide">{title}</div>
      <div className="text-ink-900">{children}</div>
    </div>
  );
}