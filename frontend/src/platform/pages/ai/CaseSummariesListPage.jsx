// src/platform/pages/ai/CaseSummariesListPage.jsx
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase, Search, Filter, Plus, AlertTriangle,
  CheckCircle2, ChevronRight, FileText, Calendar, XCircle,
} from 'lucide-react';
import {
  useCaseSummaries, useVerifyCaseSummary, useRejectCaseSummary,
} from '../../../hooks/queries/useAiQuery';
import { useDebounce } from '../../../hooks/useDebounce';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { EmptyState } from '../../../shared/components/ui/EmptyState';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { Badge } from '../../../shared/components/ui/Badge';
import { RowActions } from './components/RowActions';

export default function CaseSummariesListPage() {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sort, setSort] = useState('newest');

  const debouncedQuery = useDebounce(query, 250);

  const { data, isLoading, isFetching, isError, error, refetch } =
    useCaseSummaries({ limit: 100 });

  const verify = useVerifyCaseSummary();
  const reject = useRejectCaseSummary();

  // Handle API returning either an array directly or an object with .items
  const items = Array.isArray(data) ? data : (data?.items ?? []);

  const filtered = useMemo(() => {
    let out = items;

    if (debouncedQuery.trim()) {
      const q = debouncedQuery.toLowerCase();
      out = out.filter((s) =>
        (s.case?.title || '').toLowerCase().includes(q) ||
        (s.case?.case_number || '').toLowerCase().includes(q) ||
        (s.summary || '').toLowerCase().includes(q),
      );
    }

    if (statusFilter === 'verified') out = out.filter((s) => s.human_verified);
    else if (statusFilter === 'pending') out = out.filter((s) => !s.human_verified && s.status !== 'rejected');
    else if (statusFilter === 'rejected') out = out.filter((s) => s.status === 'rejected');

    if (sort === 'newest') {
      out = [...out].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    } else if (sort === 'oldest') {
      out = [...out].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    } else if (sort === 'events') {
      out = [...out].sort((a, b) =>
        (b.timeline_events?.length || 0) - (a.timeline_events?.length || 0),
      );
    } else if (sort === 'case') {
      out = [...out].sort((a, b) =>
        (a.case?.case_number || '').localeCompare(b.case?.case_number || ''),
      );
    }
    return out;
  }, [items, debouncedQuery, statusFilter, sort]);

  const counts = useMemo(() => {
    const acc = { all: items.length, verified: 0, pending: 0, rejected: 0 };
    for (const s of items) {
      if (s.status === 'rejected') acc.rejected += 1;
      else if (s.human_verified) acc.verified += 1;
      else acc.pending += 1;
    }
    return acc;
  }, [items]);

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-brand-50 flex items-center justify-center">
            <Briefcase size={20} className="text-brand-700" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-navy-900">Case summaries</h1>
            <p className="text-sm text-ink-500">
              {items.length} total · {counts.verified} verified · {counts.pending} pending
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => refetch()} disabled={isFetching}>
            {isFetching ? 'Refreshing…' : 'Refresh'}
          </Button>
          <Link to="/app/cases">
            <Button>
              <Plus size={14} className="mr-1" /> Summarize a case
            </Button>
          </Link>
        </div>
      </header>

      <div className="card card-body flex flex-col sm:flex-row gap-3 sm:items-center">
        <div className="relative flex-1 min-w-0">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by case title, number, or summary…"
            className="pl-9"
          />
        </div>

        <select
          className="input sm:w-44"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All statuses</option>
          <option value="verified">Verified ({counts.verified})</option>
          <option value="pending">Pending ({counts.pending})</option>
          <option value="rejected">Rejected ({counts.rejected})</option>
        </select>

        <select
          className="input sm:w-44"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="case">Case number A–Z</option>
          <option value="events">Most events</option>
        </select>
      </div>

      {isError && !data && (
        <div className="card card-body border border-danger-200 bg-danger-50 text-danger-800">
          <div className="font-medium">Could not load case summaries</div>
          <div className="text-sm mt-1">
            {error?.response?.data?.error?.message || error?.message || 'Unknown error'}
          </div>
          <Button variant="ghost" className="mt-3 self-start" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No case summaries yet"
          description="Open a case and run a summary to populate this list."
          action={<Link to="/app/cases"><Button>Go to cases</Button></Link>}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Filter}
          title="No summaries match your filters"
          description="Try clearing the search or changing the filters."
          action={
            <Button
              variant="ghost"
              onClick={() => { setQuery(''); setStatusFilter('all'); }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className={`space-y-3 transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
          {filtered.map((s) => (
            <SummaryRow
              key={s._id || s.id}
              summary={s}
              verify={verify}
              reject={reject}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ────────── Row ────────── */

function SummaryRow({ summary: s, verify, reject }) {
  const c = s.case || {};
  const summaryText = (s.summary || '').trim().replace(/\s+/g, ' ');
  const preview = summaryText.slice(0, 200);

  const eventsCount    = s.timeline_events?.length || 0;
  const keyIssuesCount = s.key_issues?.length || 0;
  const nextStepsCount = s.next_steps?.length || 0;
  const stats = s.stats || {};

  const aiDown = s.ai_available === false;
  const verified = !!s.human_verified;
  const isRejected = s.status === 'rejected';
  const model = s.model_version || s.model || '';

  const summaryId = s._id || s.id;
  const busyApprove = verify.isPending && verify.variables === summaryId;
  const busyReject  = reject.isPending && reject.variables === summaryId;

  const onApprove = () => verify.mutate(summaryId);
  const onReject  = () => reject.mutate(summaryId);

  return (
    <Link
      to={`/app/ai/cases/${s.case_id}/summary`}
      className="card card-body hover:shadow-md transition block"
    >
      <div className="flex items-start gap-4 flex-wrap sm:flex-nowrap">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Briefcase size={14} className="text-ink-500 shrink-0" />
            <h3 className="font-medium text-navy-900 truncate">
              {c.title || c.case_number || 'Untitled case'}
            </h3>
            
            {/* ✅ FIXED: Show Rejected Badge if status is rejected */}
            {isRejected ? (
              <Badge tone="danger">
                <XCircle size={11} className="mr-1" /> Rejected
              </Badge>
            ) : verified ? (
              <Badge tone="success">
                <CheckCircle2 size={11} className="mr-1" /> Verified
              </Badge>
            ) : (
              <Badge tone="warning">
                <AlertTriangle size={11} className="mr-1" /> Pending review
              </Badge>
            )}

            {aiDown && (
              <Badge tone="warning">
                <AlertTriangle size={11} className="mr-1" /> AI unavailable
              </Badge>
            )}
          </div>

          <div className="text-xs text-ink-500 mt-1 flex items-center gap-2 flex-wrap">
            {c.case_number && (
              <>
                <span className="font-mono">{c.case_number}</span>
                <span>·</span>
              </>
            )}
            {c.status && (
              <>
                <span className="capitalize">{c.status.replace('_', ' ')}</span>
                <span>·</span>
              </>
            )}
            <span>{new Date(s.created_at).toLocaleString()}</span>
            {model && (
              <>
                <span>·</span>
                <span className="truncate max-w-[180px]">
                  {model.replace('gemini:', '')}
                </span>
              </>
            )}
          </div>

          {preview && (
            <p className="text-sm text-ink-700 mt-2 line-clamp-2">
              {preview}
              {summaryText.length > 200 ? '…' : ''}
            </p>
          )}

          {(eventsCount > 0 || keyIssuesCount > 0 || nextStepsCount > 0 ||
            stats.documents > 0) && (
            <div className="flex items-center gap-2 mt-3 flex-wrap">
              {eventsCount > 0 && (
                <span className="inline-flex items-center gap-1 text-xs bg-brand-50 text-brand-700 px-2 py-0.5 rounded">
                  <Calendar size={11} /> {eventsCount} event{eventsCount === 1 ? '' : 's'}
                </span>
              )}
              {keyIssuesCount > 0 && (
                <span className="inline-flex items-center gap-1 text-xs bg-amber-50 text-amber-700 px-2 py-0.5 rounded">
                  <FileText size={11} /> {keyIssuesCount} issue{keyIssuesCount === 1 ? '' : 's'}
                </span>
              )}
              {nextStepsCount > 0 && (
                <span className="inline-flex items-center gap-1 text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded">
                  {nextStepsCount} next step{nextStepsCount === 1 ? '' : 's'}
                </span>
              )}
              {stats.documents > 0 && (
                <span className="inline-flex items-center gap-1 text-xs bg-ink-100 text-ink-700 px-2 py-0.5 rounded">
                  {stats.documents} document{stats.documents === 1 ? '' : 's'}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col items-end gap-2 shrink-0">
          <RowActions
            verified={verified}
            busyApprove={busyApprove}
            busyReject={busyReject}
            onApprove={onApprove}
            onReject={onReject}
            approveLabel="Approve"
            revertLabel="Unapprove"
          />
          <ChevronRight size={18} className="text-ink-500 self-end" />
        </div>
      </div>
    </Link>
  );
}