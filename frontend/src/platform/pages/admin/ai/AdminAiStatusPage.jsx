import { useEffect } from 'react';
import { Sparkles, RefreshCw } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
// import { useGeminiHealth, useEmbeddingHealth, useWarmupAi } from '../../../../hooks/queries/useAiQuery';
import * as aApi from '../../../../api/endpoints/admin';
import { unwrap } from '../../../../api/types';
import { Button } from '../../../../shared/components/ui/Button';
import { Skeleton } from '../../../../shared/components/ui/Skeleton';
import { GeminiDiagnosticsCard } from './GeminiDiagnosticsCard';
import { EmbeddingDiagnosticsCard } from './EmbeddingDiagnosticsCard';
import { debug } from '../../../../lib/debug';

const log = debug('ai-console');

export default function AdminAiStatusPage() {
  const qc = useQueryClient();

  useEffect(() => { log.info('mounted'); }, []);

  const { data: status, isLoading } = useQuery({
    queryKey: ['admin-ai-status'],
    queryFn: async () => {
      log.info('fetching AI status');
      const res = await aApi.getAiStatus();
      const s = unwrap(res);
      log.info('AI status →', s);
      return s;
    },
  });

  // const warmup = useWarmupAi();

  // const onWarmup = async () => {
  //   log.info('forcing warmup');
  //   try {
  //     await warmup.mutateAsync();
  //     log.info('warmup complete');
  //     qc.invalidateQueries({ queryKey: ['admin-ai-status'] });
  //   } catch (e) {
  //     log.err('warmup failed', e);
  //   }
  // };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-brand-50 flex items-center justify-center">
            <Sparkles size={20} className="text-brand-700" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-navy-900">AI Console</h1>
            <p className="text-sm text-ink-500">Gemini + embedding diagnostics.</p>
          </div>
        </div>
        {/* <Button onClick={onWarmup} disabled={warmup.isPending}>
          <RefreshCw size={14} className="mr-1" /> Force warmup
        </Button> */}
      </div>

      {isLoading ? (
        <Skeleton className="h-40" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <GeminiDiagnosticsCard />
          <EmbeddingDiagnosticsCard />
        </div>
      )}
    </div>
  );
}