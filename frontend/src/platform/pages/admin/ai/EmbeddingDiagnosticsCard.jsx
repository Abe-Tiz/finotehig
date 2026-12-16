import { useEffect } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useEmbeddingHealth } from '../../../../hooks/queries/useAiQuery';
import { Skeleton } from '../../../../shared/components/ui/Skeleton';
import { debug } from '../../../../lib/debug';

const log = debug('ai-console');

export function EmbeddingDiagnosticsCard() {
  const { data, isLoading } = useEmbeddingHealth();

  useEffect(() => {
    if (data) log.info('embedding health →', data);
  }, [data]);

  if (isLoading) return <Skeleton className="h-40" />;

  const ok = data?.ok;

  return (
    <div className="card card-body">
      <div className="flex items-center gap-2">
        {ok ? <CheckCircle2 className="text-success-600" /> : <XCircle className="text-danger-600" />}
        <h3 className="font-semibold text-navy-900">Embedding Model</h3>
      </div>
      <div className="mt-3 text-sm text-ink-600 space-y-1">
        <div><strong>Status:</strong> {ok ? 'OK' : 'Down'}</div>
        <div><strong>Model:</strong> {data?.model || '—'}</div>
        <div><strong>Dimension:</strong> {data?.dim ?? '—'}</div>
      </div>
    </div>
  );
}