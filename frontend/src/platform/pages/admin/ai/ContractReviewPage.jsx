import { useParams } from 'react-router-dom';
import { useReviewContract } from '../../../../hooks/queries/useAIContractReview';
import { SimpleAIFeaturePage } from '../../../../shared/ai/SimpleAIFeaturePage';
import { ModuleGuard } from '../../../../shared/ai/ModuleGuard';

export default function ContractReviewPage() {
  const { id } = useParams();
  const review = useReviewContract();
  const result = review.data;

  return (
    <ModuleGuard moduleKey="contract_review">
      <SimpleAIFeaturePage
        title="Contract review"
        description="Clause-level risk scoring and redlines."
        form={<p className="text-sm text-slate-600">Document: {id}</p>}
        result={result}
        isRunning={review.isPending}
        onRun={() => review.mutate(id)}
        runLabel="Review contract"
        error={review.error?.message}
      >
        {result && (
          <div className="space-y-3 text-sm">
            <p className="text-slate-700">{result.summary}</p>
            {result.risks?.map((r, i) => (
               <div key={i} className="p-2 border rounded bg-slate-50 text-xs">
                 <b>{r.severity.toUpperCase()}</b> — {r.clause}
               </div>
            ))}
          </div>
        )}
      </SimpleAIFeaturePage>
    </ModuleGuard>
  );
}