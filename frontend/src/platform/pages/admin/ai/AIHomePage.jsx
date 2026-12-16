import { useNavigate } from 'react-router-dom';
import { AIModulesMenu } from '../../../../shared/ai/AIModulesMenu';

export default function AIHomePage() {
  const nav = useNavigate();
  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">AI Workspace</h1>
        <p className="text-sm text-slate-500 mt-1">Legal tools powered by your documents and Ethiopian law.</p>
      </div>
      <AIModulesMenu
        onSelect={(key) => {
          const path = {
            ask: '/app/ai/ask', doc_analysis: '/app/ai/doc-analysis', draft: '/app/ai/draft',
            case_summary: '/app/ai/case-summary', research: '/app/ai/research',
            consultation_summary: '/app/ai/consultation', translation: '/app/ai/translate',
            contract_review: '/app/ai/contract-review', doc_compare: '/app/ai/doc-compare',
            intake_screening: '/app/ai/intake', deadline_prediction: '/app/ai/cases',
            case_strength: '/app/ai/cases',
          }[key];
          if (path) nav(path);
        }}
      />
    </div>
  );
}