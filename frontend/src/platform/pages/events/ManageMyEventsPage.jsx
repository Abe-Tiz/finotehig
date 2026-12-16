// src/platform/pages/events/ManageMyEventsPage.jsx
import { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useEvents, usePublishEvent } from '../../../hooks/queries/useEventsQuery';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { SmartTable } from '../../../shared/components/ui/SmartTable';
import { Spinner } from '../../../shared/components/ui/Spinner';
import { 
  Plus, Users, Edit, Eye, Calendar, CheckCircle, 
  Search, SlidersHorizontal, ChevronLeft, ChevronRight, 
  FileText, LayoutDashboard
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function ManageMyEventsPage() {
  const navigate = useNavigate();
  const { data: events, isLoading } = useEvents(); 
  const publishMutation = usePublishEvent();

  // --- Page-level State ---
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const handlePublish = (id) => {
    publishMutation.mutate(id, {
      onSuccess: () => toast.success('Event published successfully!'),
      onError: () => toast.error('Failed to publish event.')
    });
  };

  // ✅ Calculate Statistics
  const stats = useMemo(() => {
    if (!events) return { total: 0, attendees: 0, published: 0, drafts: 0 };
    
    let attendees = 0;
    let published = 0;
    let drafts = 0;

    events.forEach(e => {
      attendees += (e.registered_count || 0);
      if (e.status === 'published') published++;
      if (e.status === 'draft') drafts++;
    });

    return {
      total: events.length,
      attendees,
      published,
      drafts
    };
  }, [events]);

  // --- Data Processing ---
  const filteredData = useMemo(() => {
    if (!events) return [];
    return events.filter(e => {
      const matchesSearch = e.title.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'all' || e.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [events, search, statusFilter]);

  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredData.slice(start, start + pageSize);
  }, [filteredData, currentPage, pageSize]);

  const totalPages = Math.ceil(filteredData.length / pageSize);

  // --- SmartTable Columns ---
  const columns = [
    {
      key: 'title',
      label: 'Event Name',
      render: (_, row) => (
        <div>
          <div className="font-bold text-navy-900">{row.title}</div>
          <div className="text-xs text-ink-500 capitalize">{row.event_type} • {row.mode.replace('_', ' ')}</div>
        </div>
      )
    },
    {
      key: 'status',
      label: 'Status',
      render: (status) => (
        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
          status === 'published' ? 'bg-emerald-100 text-emerald-700' : 
          status === 'completed' ? 'bg-slate-200 text-slate-700' :
          'bg-amber-100 text-amber-700'
        }`}>
          {status}
        </span>
      )
    },
    {
      key: 'start_at',
      label: 'Date',
      render: (date) => (
        <div>
          <div className="text-slate-900 font-medium">{new Date(date).toLocaleDateString()}</div>
          <div className="text-xs text-slate-500">{new Date(date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
        </div>
      )
    },
    {
      key: 'seats',
      label: 'Seats',
      sortable: false,
      render: (_, row) => {
        const isSoldOut = row.available_seats === 0;
        const fillPercentage = row.capacity ? (row.registered_count / row.capacity) * 100 : 0;
        if (row.available_seats === 'Unlimited') return <span className="text-sm font-bold text-slate-700">Unlimited</span>;
        return (
          <div className="w-32">
            <div className="flex justify-between text-xs font-bold mb-1">
              <span className={isSoldOut ? 'text-rose-600' : 'text-slate-700'}>{row.registered_count}/{row.capacity}</span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-1.5">
              <div className={`h-1.5 rounded-full ${isSoldOut ? 'bg-rose-500' : 'bg-brand-500'}`} style={{ width: `${Math.min(100, fillPercentage)}%` }} />
            </div>
          </div>
        );
      }
    }
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Manage My Events</h1>
          <p className="text-ink-500 mt-1">Track drafts, publish events, and manage attendees.</p>
        </div>
        <Link to="/app/events/new">
          <Button className="bg-brand-500 hover:bg-brand-600 text-white shadow-sm">
            <Plus size={16} className="mr-2"/> Create Event
          </Button>
        </Link>
      </header>

      {/* ✅ NEW: Statistics Dashboard */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        
        <div className="bg-white p-5 rounded-2xl border border-ink-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-brand-50 text-brand-700 flex items-center justify-center shrink-0">
            <LayoutDashboard size={24} />
          </div>
          <div>
            <div className="text-xs font-bold text-ink-500 uppercase tracking-wider mb-1">Total Events</div>
            <div className="text-2xl font-extrabold text-navy-900">{stats.total}</div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-ink-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Users size={24} />
          </div>
          <div>
            <div className="text-xs font-bold text-ink-500 uppercase tracking-wider mb-1">Total Attendees</div>
            <div className="text-2xl font-extrabold text-navy-900">{stats.attendees}</div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-ink-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle size={24} />
          </div>
          <div>
            <div className="text-xs font-bold text-ink-500 uppercase tracking-wider mb-1">Published</div>
            <div className="text-2xl font-extrabold text-navy-900">{stats.published}</div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-ink-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <FileText size={24} />
          </div>
          <div>
            <div className="text-xs font-bold text-ink-500 uppercase tracking-wider mb-1">Drafts</div>
            <div className="text-2xl font-extrabold text-navy-900">{stats.drafts}</div>
          </div>
        </div>

      </div>

      {/* Toolbar with Status Filter */}
      <div className="bg-white p-3 rounded-2xl border border-ink-200 shadow-sm flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="flex flex-1 items-center gap-3 w-full">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" size={16} />
            <Input 
              value={search} 
              onChange={e => { setSearch(e.target.value); setCurrentPage(1); }} 
              placeholder="Search events..." 
              className="pl-9 h-10 border-ink-200"
            />
          </div>
          <div className="flex items-center gap-2 border border-ink-200 rounded-md px-3 h-10 bg-ink-50">
            <SlidersHorizontal size={14} className="text-ink-500" />
            <select 
              className="bg-transparent text-sm font-medium text-navy-900 outline-none cursor-pointer"
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
            >
              <option value="all">All Statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="py-20 flex justify-center"><Spinner size={40} /></div>
      ) : (
        <>
          <SmartTable 
            columns={columns}
            data={paginatedData}
            isLoading={false}
            emptyStateIcon={Calendar}
            emptyStateTitle="No events found"
            emptyStateDescription="Try adjusting your search or filters, or create a new event."
            renderActions={(row) => (
              <>
                {row.status === 'draft' && (
                  <Button variant="primary" size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white" onClick={(e) => { e.stopPropagation(); handlePublish(row._id); }} disabled={publishMutation.isPending}>
                    <CheckCircle size={14} className="mr-1"/> Publish
                  </Button>
                )}
                <Button variant="ghost" size="sm" onClick={() => navigate(`/app/events/${row._id}`)} title="View"><Eye size={16} /></Button>
                <Button variant="ghost" size="sm" onClick={() => navigate(`/app/events/${row._id}/edit`)} title="Edit"><Edit size={16} /></Button>
                <Button variant="secondary" size="sm" onClick={() => navigate(`/app/events/${row._id}/attendees`)}><Users size={14} className="mr-1"/> Attendees</Button>
              </>
            )}
          />

          {/* Pagination */}
          {filteredData.length > 0 && (
            <div className="p-4 border border-ink-200 bg-white rounded-xl flex items-center justify-between text-sm text-ink-600 mt-4 shadow-sm">
              <div>Showing <b>{paginatedData.length}</b> of <b>{filteredData.length}</b> results</div>
              <div className="flex items-center gap-2">
                <select className="bg-white border border-ink-200 rounded-md px-2 py-1 text-sm outline-none" value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}>
                  <option value={5}>5 / page</option><option value={10}>10 / page</option><option value={20}>20 / page</option>
                </select>
                <Button variant="secondary" size="sm" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}><ChevronLeft size={16} /></Button>
                <span className="font-medium px-2">Page {currentPage} of {totalPages || 1}</span>
                <Button variant="secondary" size="sm" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages || totalPages === 0}><ChevronRight size={16} /></Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}