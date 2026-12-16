import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertCircle, FileText } from 'lucide-react';
import {
  useAnalyzeDocument, useVerifyAnalysis, useAnalysis,
} from '../../../hooks/queries/useAiQuery';
import { useDocuments } from '../../../hooks/queries/useDocumentsQuery';
import { Button } from '../../../shared/components/ui/Button';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { DisclaimerBanner } from './components/DisclaimerBanner';
import { HumanVerifiedBadge } from './components/HumanVerifiedBadge';
import { AiUnavailableFallback } from './components/AiUnavailableFallback';

const isRealId = (v) => v && v !== 'new' && v !== ':id';

// ✅ Helper to extract exact backend error message
const getErrorMessage = (err) => {
  return err?.response?.data?.error?.message || err?.message || 'An unexpected error occurred.';
};

export default function DocumentAnalyzePage() {
  const { documentId } = useParams();
  const validDocId = isRealId(documentId) ? documentId : null;

  const [selectedDoc, setSelectedDoc] = useState(validDocId || '');

  const docs = useDocuments({ page: 1, page_size: 50 });
  const items = docs.data?.items ?? [];

  const analysis = useAnalysis(validDocId || '');
  const analyze = useAnalyzeDocument();
  const verify = useVerifyAnalysis();

  useEffect(() => {
    // ✅ Added !analyze.isError to prevent infinite retry loops on failure
    if (validDocId && !analysis.data && !analyze.isPending && !analyze.isError) {
      analyze.mutate(validDocId, {
        onError: (err) => {
          toast.error(getErrorMessage(err));
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [validDocId]);

  const onAnalyze = () => {
    if (!selectedDoc) return toast.error('Select a document first');
    
    analyze.mutate(selectedDoc, {
      onSuccess: () => toast.success('Document analyzed successfully'),
      onError: (err) => {
        // ✅ Displays the exact "Access denied." from the backend
        toast.error(getErrorMessage(err));
      }
    });
  };

  const onVerify = () => {
    const id = result?.id || result?._id;
    if (!id) return;
    verify.mutate(
      { id, body: { confirmed: true } },
      {
        onSuccess: () => toast.success('Marked as human-verified'),
        onError: (e) =>
          toast.error(getErrorMessage(e)),
      },
    );
  };

  const result = analysis.data;
  const aiDown =
    analyze.data?.data?.ai_available === false ||
    result?.ai_available === false;

  return (
    <div className="space-y-6 max-w-4xl mx-auto p-4 sm:p-6">
      <header className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-2xl font-bold text-slate-900">Document Analysis</h1>
        {result && <HumanVerifiedBadge verified={!!result.human_verified} />}
      </header>
      
      <DisclaimerBanner />

      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <FileText className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <select
            className="w-full appearance-none bg-slate-50 border border-slate-200 text-slate-700 py-2.5 pl-10 pr-10 rounded-xl text-sm font-medium focus:ring-2 focus:ring-brand-500 outline-none cursor-pointer"
            value={selectedDoc}
            onChange={(e) => setSelectedDoc(e.target.value)}
          >
            <option value="">Select a document…</option>
            {items.map((d) => {
              const id = d.id || d._id;
              return <option key={id} value={id}>{d.name || d.file_name}</option>;
            })}
          </select>
        </div>
        <Button 
          onClick={onAnalyze} 
          disabled={!selectedDoc || analyze.isPending}
          className="bg-brand-500 hover:bg-brand-600 text-white rounded-xl px-6"
        >
          {analyze.isPending ? 'Analyzing…' : 'Analyze'}
        </Button>
      </div>

      {/* ✅ UI Error Banner for the exact backend error */}
      {analyze.isError && (
        <div className="bg-rose-50 text-rose-700 p-4 rounded-xl flex items-start gap-3 border border-rose-200 animate-in fade-in slide-in-from-top-2">
          <AlertCircle size={20} className="shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-sm">Analysis Failed</p>
            <p className="text-sm mt-1">{getErrorMessage(analyze.error)}</p>
          </div>
        </div>
      )}

      {analysis.isLoading && <Skeleton className="h-64 rounded-2xl" />}

      {aiDown && !result && (
        <AiUnavailableFallback
          onRetry={() => validDocId && analyze.mutate(validDocId)}
          message="Gemini is currently unavailable. Retry in a moment."
        />
      )}

      {result && !analyze.isError && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h2 className="font-bold text-lg text-slate-900">AI Analysis Output</h2>
            {!result.human_verified && (
              <Button variant="ghost" onClick={onVerify} disabled={verify.isPending} className="border border-slate-200">
                {verify.isPending ? 'Saving…' : 'Mark as verified'}
              </Button>
            )}
          </div>

          <Section title="Summary">
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 bg-slate-50 p-4 rounded-xl border border-slate-100">
              {result.summary || '—'}
            </p>
          </Section>

          {result.key_clauses?.length > 0 && (
            <Section title="Key Clauses">
              <ul className="list-disc list-inside space-y-2 text-sm text-slate-700">
                {result.key_clauses.map((c, i) => <li key={i}>{c}</li>)}
              </ul>
            </Section>
          )}

          {result.risks?.length > 0 && (
            <Section title="Risk Flags">
              <ul className="space-y-2">
                {result.risks.map((r, i) => (
                  <li key={i} className="text-sm text-rose-700 bg-rose-50 p-3 rounded-lg border border-rose-100 flex items-start gap-2">
                    <AlertCircle size={16} className="shrink-0 mt-0.5" />
                    <span>{typeof r === 'string' ? r : r.description}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {result.deadlines?.length > 0 && (
            <Section title="Deadlines">
              <ul className="list-disc list-inside space-y-1 text-sm text-slate-700">
                {result.deadlines.map((d, i) => (
                  <li key={i}>{typeof d === 'string' ? d : d.description || d.date}</li>
                ))}
              </ul>
            </Section>
          )}

          {result.entities?.length > 0 && (
            <Section title="Entities">
              <div className="flex flex-wrap gap-2">
                {result.entities.map((e, i) => (
                  <span key={i} className="bg-slate-100 text-slate-600 text-xs px-2.5 py-1 rounded-md border border-slate-200">
                    {typeof e === 'string' ? e : e.name}
                  </span>
                ))}
              </div>
            </Section>
          )}
        </div>
      )}
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div>
      <div className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">{title}</div>
      <div>{children}</div>
    </div>
  );
}