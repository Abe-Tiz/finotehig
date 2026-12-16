import { useParams } from 'react-router-dom';
import { useAssessStrength } from '../../../../hooks/queries/useAIPredictive';
import { SimpleAIFeaturePage } from '../../../../shared/ai/SimpleAIFeaturePage';
import { ModuleGuard } from '../../../../shared/ai/ModuleGuard';

export default function CaseStrengthPage() {
  const { id } = useParams();
  const assess = useAssessStrength();
  const result = assess.data;

  return (
    <ModuleGuard moduleKey="case_strength">
      <SimpleAIFeaturePage
        title="Case strength assessment"
        description="Preliminary viability based on evidence and law."
        form={<p className="text-sm text-slate-600">Case: {id}</p>}
        result={result}
        isRunning={assess.isPending}
        onRun={() => assess.mutate(id)}
        runLabel="Assess case"
        error={assess.error?.message}
      >
        {result && (
          <div className="space-y-3 text-sm">
            <div className="text-3xl font-extrabold text-slate-900">{result.strength_score}/100</div>
            <div>Confidence: <b>{Math.round((result.confidence || 0) * 100)}%</b></div>
            {result.key_factors?.length > 0 && (
              <ul className="list-disc list-inside text-slate-700">
                {result.key_factors.map((k, i) => <li key={i}>{k}</li>)}
              </ul>
            )}
          </div>
        )}
      </SimpleAIFeaturePage>
    </ModuleGuard>
  );
}