// src/platform/pages/ai/DraftsListPage.jsx
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileSignature, Search, Filter, Plus, Paperclip, Briefcase,
  AlertTriangle, CheckCircle2, XCircle, Clock, ChevronDown,
} from 'lucide-react';
import { useDrafts } from '../../../hooks/queries/useAiQuery';
import { useDebounce } from '../../../hooks/useDebounce';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { EmptyState } from '../../../shared/components/ui/EmptyState';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { Badge } from '../../../shared/components/ui/Badge';
import { STATUS_META, TYPE_LABEL } from './components/aiConstants';


/* ────────── Config ────────── */

// const STATUS_META = {
//   draft:    { label: 'Draft',    tone: 'default', icon: Clock },
//   reviewed: { label: 'Reviewed', tone: 'info',    icon: CheckCircle2 },
//   accepted: { label: 'Accepted', tone: 'success', icon: CheckCircle2 },
//   rejected: { label: 'Rejected', tone: 'danger',  icon: XCircle },
// };

// const TYPE_LABEL = {
//   contract:             'Contract',
//   legal_opinion:        'Legal opinion',
//   letter:               'Letter',
//   demand_letter:        'Demand letter',
//   memo:                 'Memo',
//   pleading:             'Pleading',
//   nda:                  'NDA',
//   employment_agreement: 'Employment agreement',
//   service_agreement:    'Service agreement',
//   lease:                'Lease',
//   power_of_attorney:    'Power of attorney',
//   settlement_agreement: 'Settlement agreement',
//   custom:               'Custom',
// };

/* ────────── Page ────────── */

export default function DraftsListPage() {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [sort, setSort] = useState('newest');

  const debouncedQuery = useDebounce(query, 250);

  const { data, isLoading, isFetching } = useDrafts({ page: 1, page_size: 100 });
  const items = data?.items ?? [];

  const filtered = useMemo(() => {
    let out = items;

    if (debouncedQuery.trim()) {
      const q = debouncedQuery.toLowerCase();
      out = out.filter((d) =>
        (d.title || '').toLowerCase().includes(q) ||
        (d.input || '').toLowerCase().includes(q) ||
        (d.draft_type || '').toLowerCase().includes(q),
      );
    }

    if (statusFilter !== 'all') out = out.filter((d) => (d.status || 'draft') === statusFilter);
    if (typeFilter !== 'all') out = out.filter((d) => d.draft_type === typeFilter);

    if (sort === 'newest') out = [...out].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    else if (sort === 'oldest') out = [...out].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    else if (sort === 'title') out = [...out].sort((a, b) => (a.title || '').localeCompare(b.title || ''));

    return out;
  }, [items, debouncedQuery, statusFilter, typeFilter, sort]);

  const counts = useMemo(() => {
    const acc = { all: items.length, draft: 0, reviewed: 0, accepted: 0, rejected: 0 };
    for (const d of items) {
      const s = d.status || 'draft';
      if (acc[s] != null) acc[s] += 1;
    }
    return acc;
  }, [items]);

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-brand-50 flex items-center justify-center">
            <FileSignature size={20} className="text-brand-700" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-navy-900">AI Drafts</h1>
            <p className="text-sm text-ink-500">
              {items.length} total · {counts.draft} draft · {counts.accepted} accepted
            </p>
          </div>
        </div>
        <Link to="/app/ai/drafts/new">
          <Button>
            <Plus size={14} className="mr-1" /> New draft
          </Button>
        </Link>
      </header>

      {/* Filters bar */}
      <div className="card card-body flex flex-col sm:flex-row gap-3 sm:items-center">
        <div className="relative flex-1 min-w-0">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search title, prompt, or type…"
            className="pl-9"
          />
        </div>

        <select
          className="input sm:w-40"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All statuses</option>
          <option value="draft">Draft ({counts.draft})</option>
          <option value="reviewed">Reviewed ({counts.reviewed})</option>
          <option value="accepted">Accepted ({counts.accepted})</option>
          <option value="rejected">Rejected ({counts.rejected})</option>
        </select>

        <select
          className="input sm:w-48"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          <option value="all">All types</option>
          {Object.entries(TYPE_LABEL).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>

        <select
          className="input sm:w-40"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="title">Title A–Z</option>
        </select>
      </div>

      {/* Body */}
      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={FileSignature}
          title="No drafts yet"
          description="Generate your first AI draft from the workspace."
          action={<Link to="/app/ai/drafts/new"><Button>New draft</Button></Link>}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Filter}
          title="No drafts match your filters"
          description="Try clearing the search or changing the filters."
          action={<Button variant="ghost" onClick={() => {
            setQuery(''); setStatusFilter('all'); setTypeFilter('all');
          }}>Clear filters</Button>}
        />
      ) : (
        <div className={`space-y-3 transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
          {filtered.map((d) => (
            <DraftRow key={d._id || d.id} draft={d} />
          ))}
        </div>
      )}
    </div>
  );
}

/* ────────── Row component ────────── */

function DraftRow({ draft: d }) {
  const id = d._id || d.id;
  const status = d.status || 'draft';
  const meta = STATUS_META[status] || STATUS_META.draft;
  const StatusIcon = meta.icon;

  const typeLabel = TYPE_LABEL[d.draft_type] || (d.draft_type || '').replace(/_/g, ' ');
  const hasCase = !!d.sources?.case;
  const docCount = d.sources?.documents?.length || 0;

  const promptPreview = (d.input || '').trim().slice(0, 140);

  return (
    <Link
      to={`/app/ai/drafts/${id}`}
      className="card card-body hover:shadow-md transition block"
    >
      <div className="flex items-start gap-4 flex-wrap sm:flex-nowrap">
        {/* Main body */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-medium text-navy-900 truncate">
              {d.title || `${typeLabel} draft`}
            </h3>
            <Badge tone={meta.tone}>
              <StatusIcon size={11} className="mr-1" />
              {meta.label}
            </Badge>
            {d.human_verified && (
              <Badge tone="success">
                <CheckCircle2 size={11} className="mr-1" /> Verified
              </Badge>
            )}
            {d.ai_available === false && (
              <Badge tone="warning">
                <AlertTriangle size={11} className="mr-1" /> AI unavailable
              </Badge>
            )}
          </div>

          <div className="text-xs text-ink-500 mt-1 flex items-center gap-2 flex-wrap">
            <span className="capitalize">{typeLabel}</span>
            <span>·</span>
            <span>{new Date(d.created_at).toLocaleString()}</span>
            {d.options?.language && (
              <>
                <span>·</span>
                <span className="uppercase">{d.options.language}</span>
              </>
            )}
            {d.options?.tone && (
              <>
                <span>·</span>
                <span className="capitalize">{d.options.tone}</span>
              </>
            )}
          </div>

          {promptPreview && (
            <p className="text-sm text-ink-700 mt-2 line-clamp-2">
              {promptPreview}
              {d.input.length > 140 ? '…' : ''}
            </p>
          )}

          {/* Grounding chips */}
          {(hasCase || docCount > 0) && (
            <div className="flex items-center gap-2 mt-3 flex-wrap">
              {hasCase && (
                <span className="inline-flex items-center gap-1 text-xs bg-brand-50 text-brand-700 px-2 py-0.5 rounded">
                  <Briefcase size={11} />
                  {d.sources.case.case_number || d.sources.case.title}
                </span>
              )}
              {docCount > 0 && (
                <span className="inline-flex items-center gap-1 text-xs bg-ink-100 text-ink-700 px-2 py-0.5 rounded">
                  <Paperclip size={11} />
                  {docCount} document{docCount === 1 ? '' : 's'}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Right side meta */}
        <div className="flex sm:flex-col items-end gap-2 shrink-0 sm:text-right">
          {d.model && (
            <div className="text-[10px] uppercase tracking-wide text-ink-500 max-w-[160px] truncate">
              {d.model.replace('gemini:', '')}
            </div>
          )}
          <div className="text-xs text-ink-500">
            {d.updated_at && d.updated_at !== d.created_at
              ? `Updated ${new Date(d.updated_at).toLocaleDateString()}`
              : `Created ${new Date(d.created_at).toLocaleDateString()}`}
          </div>
        </div>
      </div>
    </Link>
  );
}