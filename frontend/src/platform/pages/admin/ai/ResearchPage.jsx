import { useState } from 'react';
import { 
  Search, ExternalLink, Sparkles, BookOpen, AlertCircle, 
  FileText, Globe, Loader2, Clock, Trash2, TrendingUp
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { 
  useResearchLaw, useSearchHistory, useClearHistory 
} from '../../../../hooks/queries/useAIResearch';
import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';
import { Spinner } from '../../../../shared/components/ui/Spinner';
import EmptyState from '../../../../shared/components/ui/EmptyState';
import { Badge } from '../../../../shared/components/ui/Badge';
import { ModuleGuard } from '../../../../shared/ai/ModuleGuard';

export default function ResearchPage() {
  const [q, setQ] = useState('');
  const research = useResearchLaw();
  
  // ✅ No loading state checked here. It will just populate the number when ready.
  const { data: history } = useSearchHistory();
  const clearHistory = useClearHistory();
  
  const data = research.data;

  const handleSearch = (queryToSearch) => {
    const term = queryToSearch || q;
    if (term.trim()) {
      setQ(term);
      research.mutate(term);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') handleSearch();
  };

  const systemError = data?.results?.find((r) => r.source_type === 'system');

  const summaryResult = data?.results?.find(
    (r) => r.source_id === 'ai_summary' || r.source_id === 'ai_fallback'
  );
  
  const webReferences = data?.results?.filter(
    (r) => r.source_type === 'internet' && r.url
  ) || [];
  
  const localResults = data?.results?.filter(
    (r) => r.source_type !== 'internet' && r.source_type !== 'system'
  ) || [];

  return (
    <ModuleGuard moduleKey="research">
      <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 space-y-8 pb-24">
        
        {/* ✅ Header renders instantly */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-brand-50 flex items-center justify-center shrink-0">
              <BookOpen className="text-brand-700" size={24} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Legal Research Engine</h1>
              <p className="text-sm text-slate-500 mt-1">
                AI-powered live internet and local Ethiopian law search.
              </p>
            </div>
          </div>
        </div>

        {/* ✅ Dashboard Metrics render instantly (or hide if searching/results exist) */}
        {!data && !research.isPending && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <Globe size={22} />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Internet Search</div>
                <div className="text-sm font-bold text-slate-900">Gemini Grounding</div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <FileText size={22} />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Local Database</div>
                <div className="text-sm font-bold text-slate-900">Ethiopian Proclamations</div>
              </div>
            </div>

            <div className="bg-gradient-to-br from-brand-500 to-brand-600 p-5 rounded-2xl shadow-md flex items-center gap-4 text-white">
              <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                <TrendingUp size={22} />
              </div>
              <div>
                <div className="text-xs font-bold text-brand-100 uppercase tracking-wider mb-1">Recent Searches</div>
                <div className="text-2xl font-extrabold">{history?.length || 0}</div>
              </div>
            </div>
          </div>
        )}

        {/* ✅ Search Bar renders instantly */}
        <div className={`transition-all duration-300 ${data ? 'sticky top-4 z-20' : ''}`}>
          <div className="bg-white p-2 rounded-2xl shadow-lg border border-slate-200 flex items-center gap-2 relative">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
              <Input 
                value={q} 
                onChange={(e) => setQ(e.target.value)} 
                placeholder="Search for laws, proclamations, or legal concepts..." 
                className="pl-12 pr-4 h-12 border-0 bg-transparent shadow-none focus-visible:ring-0 text-base font-medium placeholder:text-slate-400" 
                onKeyDown={handleKeyDown} 
              />
            </div>
            <Button 
              onClick={() => handleSearch()} 
              disabled={research.isPending || !q.trim()} 
              className="bg-brand-500 hover:bg-brand-600 text-white rounded-xl px-8 h-12 shrink-0 font-bold text-base shadow-sm transition-all"
            >
              {research.isPending ? <Loader2 size={18} className="mr-2 animate-spin" /> : <Sparkles size={18} className="mr-2" />}
              {research.isPending ? 'Searching...' : 'Search'}
            </Button>
          </div>
        </div>

        {/* ✅ Search History renders when available */}
        {!data && !research.isPending && history && history.length > 0 && (
          <div className="animate-in fade-in duration-500">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-500 flex items-center gap-2">
                <Clock size={16} /> Recent Searches
              </h3>
              <button 
                onClick={() => clearHistory.mutate()}
                className="text-xs font-medium text-slate-400 hover:text-rose-500 flex items-center gap-1 transition-colors bg-slate-50 hover:bg-rose-50 px-2 py-1 rounded-md"
              >
                <Trash2 size={12} /> Clear history
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {history.map((h) => (
                <button
                  key={h.id}
                  onClick={() => handleSearch(h.query)}
                  className="group bg-white border border-slate-200 hover:border-brand-300 hover:bg-brand-50 hover:shadow-sm text-slate-700 text-sm font-medium px-4 py-2 rounded-xl transition-all flex items-center gap-2"
                >
                  <Search size={14} className="text-slate-400 group-hover:text-brand-700" />
                  {h.query}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* API Error State */}
        {research.isError && (
          <div className="bg-rose-50 text-rose-700 p-5 rounded-2xl flex items-start gap-4 border border-rose-200 shadow-sm animate-in fade-in">
            <AlertCircle size={24} className="shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-base">Search failed</p>
              <p className="text-sm mt-1 font-medium">{research.error?.message || 'An error occurred while searching the database.'}</p>
            </div>
          </div>
        )}

        {/* ⚡ SPINNER LOADS ONLY DURING SEARCH ⚡ */}
        {research.isPending && (
          <div className="flex flex-col items-center justify-center min-h-[40vh] mt-8 animate-in fade-in duration-300">
            <div className="flex items-center gap-3 text-brand-700 bg-brand-50 px-5 py-3 rounded-xl border border-brand-100 shadow-sm mb-8">
              <Loader2 size={18} className="animate-spin text-brand-700" />
              <span className="text-sm font-bold tracking-wide">AI is searching the internet and local laws...</span>
            </div>
            <Spinner size={48} />
            <p className="mt-4 text-slate-500 font-medium">Generating response...</p>
          </div>
        )}

        {/* Initial Empty State (Only if no search has ever been made) */}
        {!data && !research.isPending && !research.isError && !history?.length && (
          <div className="text-center py-20 bg-slate-50/50 rounded-3xl border border-dashed border-slate-200 mt-8">
            <Globe className="mx-auto text-slate-300 mb-4" size={48} />
            <h3 className="text-xl font-bold text-slate-800">Search Live & Local Law</h3>
            <p className="text-sm text-slate-500 mt-2 max-w-md mx-auto">
              Ask about any recent law, proclamation, or legal concept. Our AI will search the live internet and your local database to find the most relevant statutes.
            </p>
          </div>
        )}

        {/* System Error (Quota Exceeded) */}
        {systemError && !research.isPending && (
          <div className="bg-rose-50 text-rose-700 p-6 rounded-2xl flex items-start gap-4 border border-rose-200 shadow-sm animate-in fade-in mt-8">
            <AlertCircle size={24} className="shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-lg">Service Unavailable</h3>
              <p className="text-sm mt-1">{systemError.snippet}</p>
            </div>
          </div>
        )}

        {/* No Results State */}
        {data?.results?.length === 0 && !research.isPending && (
          <div className="mt-8 animate-in fade-in">
            <EmptyState 
              title="No results found" 
              description={`We couldn't find any laws or documents for "${q}". If you are looking for a specific uploaded file, try using the "Ask AI" tool instead.`}
            />
          </div>
        )}

        {/* Results List */}
        {data?.results?.length > 0 && !research.isPending && !systemError && (
          <div className="space-y-6 mt-8 animate-in fade-in slide-in-from-bottom-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <h2 className="text-lg font-bold text-slate-900">Research Results</h2>
              <Badge className="bg-slate-100 text-slate-600 font-bold px-3 py-1">
                {data.results.length} Found
              </Badge>
            </div>
            
            <div className="grid gap-6">
              
              {/* ✅ AI SUMMARY CARD */}
              {summaryResult && (
                <div className="bg-white rounded-2xl border border-brand-300 shadow-md ring-1 ring-brand-100 overflow-hidden">
                  <div className="px-6 py-4 border-b border-brand-100 bg-brand-50/60 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-brand-100 flex items-center justify-center shrink-0">
                        <Sparkles size={20} className="text-brand-700" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-lg leading-tight">
                          {summaryResult.title}
                        </h3>
                        <Badge className="mt-1.5 bg-brand-100 text-brand-700 border-brand-200 uppercase text-[10px] font-bold tracking-wider">
                          AI Summary
                        </Badge>
                      </div>
                    </div>
                  </div>

                  <div className="p-6 bg-white">
                    <div className="prose prose-slate prose-sm sm:prose-base max-w-none prose-headings:text-slate-900 prose-headings:font-bold prose-a:text-brand-700 prose-strong:text-slate-900 prose-ul:list-disc prose-ul:pl-5">
                      <ReactMarkdown>{summaryResult.snippet || "No content generated."}</ReactMarkdown>
                    </div>

                    {/* ✅ SOURCES / REFERENCES SECTION */}
                    {webReferences.length > 0 ? (
                      <div className="mt-8 pt-6 border-t border-slate-100">
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                          <BookOpen size={14} /> Sources Used for this Summary
                        </h4>
                        <ul className="space-y-2">
                          {webReferences.map((ref, i) => (
                            <li key={i}>
                              <a 
                                href={ref.url} 
                                target="_blank" 
                                rel="noreferrer" 
                                className="text-sm font-medium text-brand-700 hover:text-brand-800 hover:underline flex items-center gap-2 truncate bg-slate-50 hover:bg-brand-50 p-2 rounded-lg border border-transparent hover:border-brand-200 transition-all"
                              >
                                <ExternalLink size={14} className="shrink-0" />
                                <span className="truncate">{ref.title || ref.url}</span>
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : (
                      // Warning if no URLs are found
                      <div className="mt-6 bg-amber-50 text-amber-800 p-4 rounded-xl border border-amber-200 flex items-start gap-3">
                        <AlertCircle size={20} className="shrink-0 mt-0.5 text-amber-600" />
                        <div>
                          <p className="font-bold text-sm">Live Sources Unavailable</p>
                          <p className="text-xs mt-1">
                            The AI generated this answer from its general training data. No specific source URLs could be retrieved at this time.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ✅ LOCAL DATABASE RESULTS */}
              {localResults.map((r, idx) => (
                <div 
                  key={`${r.source_id}-${idx}`} 
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md overflow-hidden transition-all"
                >
                  <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/80 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0">
                        <FileText size={20} className="text-emerald-600" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-lg leading-tight">
                          {r.title}
                        </h3>
                        <div className="flex items-center gap-2 mt-1.5">
                          <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 uppercase text-[10px] font-bold tracking-wider">
                            {r.source_type || 'Proclamation'}
                          </Badge>
                          {r.is_recent && (
                            <Badge className="bg-emerald-500 text-white border-emerald-600 uppercase text-[10px] font-bold tracking-wider">
                              New
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    {r.url && (
                      <a 
                        href={r.url} 
                        target="_blank" 
                        rel="noreferrer" 
                        className="shrink-0 flex items-center gap-2 text-sm font-bold text-brand-700 hover:text-brand-700 bg-white hover:bg-brand-50 px-4 py-2 rounded-xl border border-brand-200 transition-colors shadow-sm"
                      >
                        <span className="hidden sm:inline">Read Document</span>
                        <ExternalLink size={16} />
                      </a>
                    )}
                  </div>
                  <div className="p-6 bg-white">
                    <p className="text-sm text-slate-600 leading-relaxed font-medium">
                      {r.snippet}
                    </p>
                  </div>
                  {r.published_date && (
                    <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 text-xs font-medium text-slate-500 flex items-center gap-4">
                      <span className="flex items-center gap-1.5"><Clock size={14} /> Published: {r.published_date}</span>
                    </div>
                  )}
                </div>
              ))}

            </div>
          </div>
        )}
      </div>
    </ModuleGuard>
  );
}