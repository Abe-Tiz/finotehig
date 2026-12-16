import { useState } from 'react';
import { useCompareDocs } from '../../../../hooks/queries/useAIDocCompare';
import { SimpleAIFeaturePage } from '../../../../shared/ai/SimpleAIFeaturePage';
import { ModuleGuard } from '../../../../shared/ai/ModuleGuard';

export default function DocComparePage() {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const compare = useCompareDocs();
  const result = compare.data;

  return (
    <ModuleGuard moduleKey="doc_compare">
      <SimpleAIFeaturePage
        title="Compare documents"
        description="See what changed between two versions."
        form={
          <div className="space-y-2">
            <input value={a} onChange={(e) => setA(e.target.value)} placeholder="Document A id" className="w-full border rounded px-2 py-1 text-sm" />
            <input value={b} onChange={(e) => setB(e.target.value)} placeholder="Document B id" className="w-full border rounded px-2 py-1 text-sm" />
          </div>
        }
        result={result}
        isRunning={compare.isPending}
        onRun={() => compare.mutate({ document_a: a, document_b: b })}
        runLabel="Compare"
        error={compare.error?.message}
      >
        {result && (
          <div className="space-y-2 text-sm">
            <p>{result.summary}</p>
            <div className="font-mono bg-slate-50 p-2 rounded max-h-64 overflow-auto text-xs">
              {result.changes?.map((line, i) => (
                <div key={i} className={line.startsWith('+') ? 'text-emerald-700' : line.startsWith('-') ? 'text-rose-700' : 'text-slate-600'}>{line}</div>
              ))}
            </div>
          </div>
        )}
      </SimpleAIFeaturePage>
    </ModuleGuard>
  );
}