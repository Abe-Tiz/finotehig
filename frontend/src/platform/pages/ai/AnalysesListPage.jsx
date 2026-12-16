// src/platform/pages/ai/AnalysesListPage.jsx
import { useMemo, useState } from 'react';
import {
  FileSearch, Search, Filter, Plus, AlertTriangle,
  CheckCircle2, ChevronRight, FileText, Copy, Download, Check, X,
  ShieldAlert, ListChecks, CalendarClock
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import {
  useAnalyses, useVerifyAnalysis, useRejectAnalysis,
} from '../../../hooks/queries/useAiQuery';
import { useDebounce } from '../../../hooks/useDebounce';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { EmptyState } from '../../../shared/components/ui/EmptyState';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { Badge } from '../../../shared/components/ui/Badge';
import { Modal } from '../../../shared/components/ui/Modal'; // Adjust path if needed
import { RowActions } from './components/RowActions';
import { formatBytes } from './components/aiConstants';
import toast from 'react-hot-toast';

export default function AnalysesListPage() {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sort, setSort] = useState('newest');
  const [selectedAnalysis, setSelectedAnalysis] = useState(null); // ✅ For Modal

  const debouncedQuery = useDebounce(query, 250);

  const { data, isLoading, isFetching, isError, error, refetch } =
    useAnalyses({ limit: 100 });

  const verify = useVerifyAnalysis();
  const reject = useRejectAnalysis();

  const items = data?.items ?? [];

  const filtered = useMemo(() => {
    let out = items;

    if (debouncedQuery.trim()) {
      const q = debouncedQuery.toLowerCase();
      out = out.filter((a) =>
        (a.document?.name || '').toLowerCase().includes(q) ||
        (a.summary || '').toLowerCase().includes(q),
      );
    }

    if (statusFilter === 'verified') out = out.filter((a) => a.human_verified);
    else if (statusFilter === 'pending') out = out.filter((a) => !a.human_verified);
    else if (statusFilter === 'unavailable') out = out.filter((a) => a.ai_available === false);

    if (sort === 'newest') {
      out = [...out].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    } else if (sort === 'oldest') {
      out = [...out].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    } else if (sort === 'risks') {
      out = [...out].sort((a, b) =>
        (b.risk_factors?.length || 0) - (a.risk_factors?.length || 0),
      );
    } else if (sort === 'name') {
      out = [...out].sort((a, b) =>
        (a.document?.name || '').localeCompare(b.document?.name || ''),
      );
    }
    return out;
  }, [items, debouncedQuery, statusFilter, sort]);

  const counts = useMemo(() => {
    const acc = { all: items.length, verified: 0, pending: 0 };
    for (const a of items) {
      if (a.human_verified) acc.verified += 1;
      else acc.pending += 1;
    }
    return acc;
  }, [items]);

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-brand-50 flex items-center justify-center">
            <FileSearch size={24} className="text-brand-700" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-navy-900">Document Analyses</h1>
            <p className="text-sm text-ink-500">
              {items.length} total · {counts.verified} verified · {counts.pending} pending
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => refetch()} disabled={isFetching} className="border border-slate-200 bg-white">
            {isFetching ? 'Refreshing…' : 'Refresh'}
          </Button>
          <Button onClick={() => window.location.href = '/app/ai/analyze/new'} className="bg-brand-500 hover:bg-brand-600 text-white shadow-sm">
            <Plus size={16} className="mr-2" /> Analyze Document
          </Button>
        </div>
      </header>

      {/* Filters */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-3 sm:items-center">
        <div className="relative flex-1 min-w-0">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by document name or summary…"
            className="pl-9 bg-slate-50 border-transparent focus:bg-white transition-colors"
          />
        </div>

        <select
          className="appearance-none bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 focus:ring-2 focus:ring-brand-500 outline-none cursor-pointer"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All statuses</option>
          <option value="verified">Verified ({counts.verified})</option>
          <option value="pending">Pending ({counts.pending})</option>
          <option value="unavailable">AI unavailable</option>
        </select>

        <select
          className="appearance-none bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 focus:ring-2 focus:ring-brand-500 outline-none cursor-pointer"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="name">Document A–Z</option>
          <option value="risks">Most risks</option>
        </select>
      </div>

      {/* Error */}
      {isError && !data && (
        <div className="p-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-800">
          <div className="font-bold flex items-center gap-2"><AlertTriangle size={16} /> Could not load analyses</div>
          <div className="text-sm mt-1">{error?.response?.data?.error?.message || error?.message || 'Unknown error'}</div>
          <Button variant="ghost" className="mt-3 border border-rose-300" onClick={() => refetch()}>Retry</Button>
        </div>
      )}

      {/* Loading */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-36 rounded-2xl" />)}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={FileSearch}
          title="No analyses yet"
          description="Analyze a document to extract its summary, clauses, and risks."
          action={<Button onClick={() => window.location.href = '/app/ai/analyze/new'}>Analyze document</Button>}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Filter}
          title="No analyses match your filters"
          description="Try clearing the search or changing the filters."
          action={<Button variant="ghost" onClick={() => { setQuery(''); setStatusFilter('all'); }}>Clear filters</Button>}
        />
      ) : (
        <div className={`space-y-4 transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
          {filtered.map((a) => (
            <AnalysisRow 
              key={a._id || a.id} 
              analysis={a} 
              verify={verify} 
              reject={reject} 
              onView={() => setSelectedAnalysis(a)} // ✅ Open Modal
            />
          ))}
        </div>
      )}

      {/* ✅ Detail Modal */}
      {selectedAnalysis && (
        <AnalysisDetailModal 
          analysis={selectedAnalysis} 
          onClose={() => setSelectedAnalysis(null)} 
        />
      )}
    </div>
  );
}

/* ────────── Row Component ────────── */

function AnalysisRow({ analysis: a, verify, reject, onView }) {
  const [copied, setCopied] = useState(false);

  const doc = a.document || {};
  const summary = (a.summary || '').trim().replace(/\s+/g, ' ');
  const summaryPreview = summary.slice(0, 250);

  const risksCount       = a.risk_factors?.length || 0;
  const clausesCount     = a.key_clauses?.length || 0;
  const deadlinesCount   = a.deadlines?.length || 0;

  const aiDown = a.ai_available === false;
  const verified = !!a.human_verified;
  const model = a.model_version || a.model || '';

  const analysisId = a._id || a.id;
  const busyApprove = verify.isPending && verify.variables?.id === analysisId;
  const busyReject  = reject.isPending && reject.variables === analysisId;

  const onApprove = (e) => { e.stopPropagation(); verify.mutate({ id: analysisId, body: { status: 'accepted' } }); };
  const onReject  = (e) => { e.stopPropagation(); reject.mutate(analysisId); };

  const handleCopy = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(summary || "No summary available.");
    setCopied(true);
    toast.success('Summary copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPDF = (e) => {
    e.stopPropagation();
    const pdf = new jsPDF();
    
    // Title
    pdf.setFontSize(18);
    pdf.setTextColor(15, 23, 42); // slate-900
    pdf.text("Document Analysis Report", 14, 20);
    
    // Meta
    pdf.setFontSize(10);
    pdf.setTextColor(100, 116, 139); // slate-500
    pdf.text(`Document: ${doc.name || 'Untitled'}`, 14, 28);
    pdf.text(`Date: ${new Date(a.created_at).toLocaleString()}`, 14, 33);
    pdf.text(`Status: ${verified ? 'Verified' : 'Pending Review'}`, 14, 38);

    // Summary
    pdf.setFontSize(14);
    pdf.setTextColor(15, 23, 42);
    pdf.text("Summary", 14, 50);
    
    pdf.setFontSize(11);
    pdf.setTextColor(51, 65, 85); // slate-700
    const splitSummary = pdf.splitTextToSize(summary || "No summary provided.", 180);
    pdf.text(splitSummary, 14, 58);
    
    let yPos = 58 + (splitSummary.length * 6) + 10;

    // Risks
    if (risksCount > 0) {
      pdf.setFontSize(14);
      pdf.setTextColor(225, 29, 72); // rose-600
      pdf.text(`Risk Factors (${risksCount})`, 14, yPos);
      yPos += 8;
      
      pdf.setFontSize(11);
      pdf.setTextColor(51, 65, 85);
      a.risk_factors.forEach(risk => {
        const text = `• ${risk.risk || risk.category || 'Risk'}: ${risk.description || risk}`;
        const splitRisk = pdf.splitTextToSize(text, 175);
        if (yPos + (splitRisk.length * 6) > 280) {
          pdf.addPage();
          yPos = 20;
        }
        pdf.text(splitRisk, 16, yPos);
        yPos += (splitRisk.length * 6) + 2;
      });
      yPos += 5;
    }

    // Clauses
    if (clausesCount > 0) {
      if (yPos > 250) { pdf.addPage(); yPos = 20; }
      pdf.setFontSize(14);
      pdf.setTextColor(15, 23, 42);
      pdf.text(`Key Clauses (${clausesCount})`, 14, yPos);
      yPos += 8;
      
      pdf.setFontSize(11);
      pdf.setTextColor(51, 65, 85);
      a.key_clauses.forEach(clause => {
        const text = `• ${clause.text || clause}`;
        const splitClause = pdf.splitTextToSize(text, 175);
        if (yPos + (splitClause.length * 6) > 280) {
          pdf.addPage();
          yPos = 20;
        }
        pdf.text(splitClause, 16, yPos);
        yPos += (splitClause.length * 6) + 2;
      });
    }

    pdf.save(`Analysis_${doc.name || 'Document'}.pdf`);
    toast.success('PDF downloaded');
  };

  return (
    <div 
      onClick={onView}
      className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:border-brand-200 transition-all cursor-pointer group"
    >
      <div className="flex items-start gap-4 flex-col sm:flex-row">
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <FileText size={18} className="text-brand-700 shrink-0" />
            <h3 className="font-bold text-slate-900 text-lg leading-tight group-hover:text-brand-700 transition-colors truncate">
              {doc.name || 'Untitled document'}
            </h3>
            {verified ? (
              <Badge tone="success" className="bg-emerald-50 text-emerald-700 border-emerald-200">
                <CheckCircle2 size={12} className="mr-1" /> Verified
              </Badge>
            ) : (
              <Badge tone="warning" className="bg-amber-50 text-amber-700 border-amber-200">
                <AlertTriangle size={12} className="mr-1" /> Pending
              </Badge>
            )}
            {aiDown && (
              <Badge tone="warning" className="bg-slate-100 text-slate-600 border-slate-200">
                AI Offline
              </Badge>
            )}
          </div>

          <div className="text-xs text-slate-500 flex items-center gap-2 flex-wrap mb-3">
            <span>{new Date(a.created_at).toLocaleString()}</span>
            {doc.size && <><span>·</span><span>{formatBytes(doc.size)}</span></>}
            {model && <><span>·</span><span className="truncate max-w-[150px]">{model.replace('gemini:', '')}</span></>}
          </div>

          {summaryPreview && (
            <p className="text-sm text-slate-600 leading-relaxed line-clamp-2 bg-slate-50 p-3 rounded-lg border border-slate-100">
              {summaryPreview}{summary.length > 250 ? '…' : ''}
            </p>
          )}

          {(risksCount > 0 || clausesCount > 0 || deadlinesCount > 0) && (
            <div className="flex items-center gap-2 mt-4 flex-wrap">
              {risksCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-rose-50 text-rose-700 px-2.5 py-1 rounded-md border border-rose-100">
                  <AlertTriangle size={12} /> {risksCount} Risk{risksCount !== 1 && 's'}
                </span>
              )}
              {clausesCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-brand-50 text-brand-700 px-2.5 py-1 rounded-md border border-brand-100">
                  {clausesCount} Clause{clausesCount !== 1 && 's'}
                </span>
              )}
              {deadlinesCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-amber-50 text-amber-700 px-2.5 py-1 rounded-md border border-amber-100">
                  {deadlinesCount} Deadline{deadlinesCount !== 1 && 's'}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-2 shrink-0 border-t sm:border-t-0 sm:border-l border-slate-100 pt-3 sm:pt-0 sm:pl-4 w-full sm:w-auto">
          
          <div className="flex items-center gap-1.5 flex-wrap sm:flex-col sm:items-end">
            <Button 
              variant="ghost" 
              onClick={handleCopy}
              className="h-8 px-2.5 text-xs text-slate-600 border border-slate-200 hover:bg-slate-50"
            >
              {copied ? <Check size={14} className="mr-1 text-emerald-500" /> : <Copy size={14} className="mr-1" />}
              {copied ? 'Copied' : 'Copy'}
            </Button>

            <Button 
              variant="ghost" 
              onClick={handleDownloadPDF}
              className="h-8 px-2.5 text-xs text-slate-600 border border-slate-200 hover:bg-slate-50"
            >
              <Download size={14} className="mr-1" /> PDF
            </Button>

            <div onClick={(e) => e.stopPropagation()}>
              <RowActions
                verified={verified}
                busyApprove={busyApprove}
                busyReject={busyReject}
                onApprove={onApprove}
                onReject={onReject}
                approveLabel="Verify"
                revertLabel="Unverify"
              />
            </div>
          </div>

          <Button 
            onClick={(e) => { e.stopPropagation(); onView(); }}
            className="mt-2 w-full sm:w-auto bg-slate-900 hover:bg-slate-800 text-white h-8 px-3 text-xs"
          >
            View Details <ChevronRight size={14} className="ml-1" />
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ────────── Detail Modal Component ────────── */

function AnalysisDetailModal({ analysis: a, onClose }) {
  const doc = a.document || {};
  const verified = !!a.human_verified;

  return (
    <Modal open={!!a} onClose={onClose} title="Analysis Details" size="lg">
      <div className="space-y-6 max-h-[75vh] overflow-y-auto pr-2 custom-scrollbar">
        
        {/* Header info */}
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex justify-between items-start gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{doc.name || 'Untitled Document'}</h2>
            <p className="text-xs text-slate-500 mt-1">
              Analyzed on {new Date(a.created_at).toLocaleString()} 
              {a.model_version && ` · ${a.model_version.replace('gemini:', '')}`}
            </p>
          </div>
          {verified ? (
            <Badge tone="success" className="bg-emerald-50 text-emerald-700 border-emerald-200 shrink-0">
              <CheckCircle2 size={14} className="mr-1" /> Verified
            </Badge>
          ) : (
            <Badge tone="warning" className="bg-amber-50 text-amber-700 border-amber-200 shrink-0">
              <AlertTriangle size={14} className="mr-1" /> Pending Review
            </Badge>
          )}
        </div>

        {/* Summary */}
        <div>
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-2 border-b border-slate-100 pb-2">
            <FileText size={16} className="text-brand-700" /> Summary
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">
            {a.summary || 'No summary provided.'}
          </p>
        </div>

        {/* Risks */}
        {a.risk_factors?.length > 0 && (
          <div>
            <h3 className="text-sm font-bold text-rose-700 flex items-center gap-2 mb-3 border-b border-rose-100 pb-2">
              <ShieldAlert size={16} /> Risk Factors ({a.risk_factors.length})
            </h3>
            <ul className="space-y-3">
              {a.risk_factors.map((r, i) => (
                <li key={i} className="bg-rose-50/50 border border-rose-100 p-3 rounded-lg text-sm">
                  <span className="font-bold text-rose-800 capitalize block mb-1">
                    {r.risk || r.category || 'Risk'}
                  </span>
                  <span className="text-slate-700">{r.description || r}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Clauses */}
        {a.key_clauses?.length > 0 && (
          <div>
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-3 border-b border-slate-100 pb-2">
              <ListChecks size={16} className="text-brand-700" /> Key Clauses ({a.key_clauses.length})
            </h3>
            <ul className="space-y-2 list-disc pl-5 text-sm text-slate-600">
              {a.key_clauses.map((c, i) => (
                <li key={i}>{c.text || c}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Deadlines */}
        {a.deadlines?.length > 0 && (
          <div>
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-3 border-b border-slate-100 pb-2">
              <CalendarClock size={16} className="text-amber-500" /> Deadlines ({a.deadlines.length})
            </h3>
            <ul className="space-y-2 list-disc pl-5 text-sm text-slate-600">
              {a.deadlines.map((d, i) => (
                <li key={i}>{d.date ? `${d.date}: ` : ''}{d.description || d}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Obligations */}
        {a.obligations?.length > 0 && (
          <div>
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-3 border-b border-slate-100 pb-2">
              <CheckCircle2 size={16} className="text-blue-500" /> Obligations ({a.obligations.length})
            </h3>
            <ul className="space-y-2 list-disc pl-5 text-sm text-slate-600">
              {a.obligations.map((o, i) => (
                <li key={i}>{o.text || o}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Modal>
  );
}