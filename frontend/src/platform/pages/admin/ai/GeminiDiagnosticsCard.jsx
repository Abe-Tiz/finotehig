import { useEffect } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useGeminiHealth } from '../../../../hooks/queries/useAiQuery';
import { Skeleton } from '../../../../shared/components/ui/Skeleton';
import { debug } from '../../../../lib/debug';

const log = debug('ai-console');

export function GeminiDiagnosticsCard() {
  const { data, isLoading } = useGeminiHealth();

  useEffect(() => {
    if (data) log.info('gemini health →', data);
    console.log("data:",data)
  }, [data]);

  if (isLoading) return <Skeleton className="h-40" />;

  const ok = data?.available;

  return (
    <div className="card card-body">
      <div className="flex items-center gap-2">
        {ok ? <CheckCircle2 className="text-success-600" /> : <XCircle className="text-danger-600" />}
        <h3 className="font-semibold text-navy-900">Gemini Chat Model</h3>
      </div>
      <div className="mt-3 text-sm text-ink-600 space-y-1">
        <div><strong>Status:</strong> {ok ? 'Available' : 'Unavailable'}</div>
        <div><strong>Model:</strong> {data?.chat_model || '—'}</div>
        <div><strong>API key set:</strong> {String(!!data?.api_key_set)}</div>
      </div>
    </div>
  );
}