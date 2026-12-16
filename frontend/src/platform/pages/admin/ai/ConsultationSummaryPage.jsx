import { useParams } from 'react-router-dom';
import { useAIActionBy } from '../../../../hooks/queries/useAISimpleFeature';
import { SimpleAIFeaturePage } from '../../../../shared/ai/SimpleAIFeaturePage';
import { ModuleGuard } from '../../../../shared/ai/ModuleGuard';

export default function ConsultationSummaryPage() {
  const { id } = useParams();
  const summarize = useAIActionBy(({ id }) => ({ url: `/ai/consultations/${id}/summarize`, body: {} }));
  const result = summarize.data;

  return (
    <ModuleGuard moduleKey="consultation_summary">
      <SimpleAIFeaturePage
        title="Consultation summary"
        description="Turn notes and messages into structured outcomes."
        form={<p className="text-sm text-slate-600">Consultation ID: {id}</p>}
        result={result}
        isRunning={summarize.isPending}
        onRun={() => summarize.mutate({ id })}
        runLabel="Summarize"
        error={summarize.error?.message}
      >
        {result && (
          <div className="space-y-4 text-sm">
            <p className="text-slate-700">{result.summary}</p>
            {result.action_items?.length > 0 && (
              <ul className="list-disc list-inside text-slate-600">{result.action_items.map((a, i) => <li key={i}>{a}</li>)}</ul>
            )}
          </div>
        )}
      </SimpleAIFeaturePage>
    </ModuleGuard>
  );
}