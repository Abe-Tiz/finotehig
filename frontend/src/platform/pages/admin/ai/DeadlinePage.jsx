import { useParams } from 'react-router-dom';
import { usePredictDeadline } from '../../../../hooks/queries/useAIPredictive';
import { SimpleAIFeaturePage } from '../../../../shared/ai/SimpleAIFeaturePage';
import { ModuleGuard } from '../../../../shared/ai/ModuleGuard';

export default function DeadlinePage() {
  const { id } = useParams();
  const predict = usePredictDeadline();
  const result = predict.data;

  return (
    <ModuleGuard moduleKey="deadline_prediction">
      <SimpleAIFeaturePage
        title="Case timeline prediction"
        description="Estimate remaining duration."
        form={<p className="text-sm text-slate-600">Case: {id}</p>}
        result={result}
        isRunning={predict.isPending}
        onRun={() => predict.mutate(id)}
        runLabel="Predict timeline"
        error={predict.error?.message}
      >
        {result && (
          <div className="space-y-3 text-sm">
            <div className="text-3xl font-extrabold text-slate-900">~{result.estimated_days_remaining} days</div>
            <div>Confidence: <b>{Math.round((result.confidence || 0) * 100)}%</b></div>
            <p className="text-slate-600">{result.reasoning}</p>
          </div>
        )}
      </SimpleAIFeaturePage>
    </ModuleGuard>
  );
}