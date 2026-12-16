import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { DisclaimerBanner } from './components/DisclaimerBanner';

export default function AIWorkspacePage() {
  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-md bg-brand-50 flex items-center justify-center">
          <Sparkles size={20} className="text-brand-700" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-navy-900">AI Workspace</h1>
          <p className="text-sm text-ink-500">Analysis, drafts, and legal Q&A.</p>
        </div>
      </div>

      <DisclaimerBanner />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Tile to="/app/ai/analyze" title="Analyze a document"
          description="Get a summary, key clauses, and risk flags for any document." />
        <Tile to="/app/ai/ask" title="Ask a legal question"
          description="Answers grounded in Ethiopian law and your cases." />
        <Tile to="/app/ai/drafts" title="AI drafts"
          description="Generate and manage draft contracts, letters, and pleadings." />
        <Tile to="/app/cases" title="Summarize a case"
          description="Run a case summary from any case detail page." />
      </div>
    </div>
  );
}

function Tile({ to, title, description }) {
  return (
    <Link to={to} className="card card-body hover:shadow-md transition">
      <div className="font-medium text-navy-900">{title}</div>
      <p className="text-sm text-ink-700 mt-2">{description}</p>
    </Link>
  );
}