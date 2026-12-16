import { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMyRegistrations } from '../../../hooks/queries/useEventsQuery';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { SmartTable } from '../../../shared/components/ui/SmartTable';
import { Spinner } from '../../../shared/components/ui/Spinner';
import { 
  Calendar, Video, MapPin, Ticket, CheckCircle, Clock, 
  Search, SlidersHorizontal, ChevronLeft, ChevronRight, ExternalLink 
} from 'lucide-react';

export default function MyEventsRegistrations() {
  const navigate = useNavigate();
  const { data: regs, isLoading } = useMyRegistrations();

  // --- Page-level State ---
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  // ✅ Calculate Statistics
  const stats = useMemo(() => {
    if (!regs) return { total: 0, upcoming: 0, attended: 0 };
    
    let upcoming = 0;
    let attended = 0;

    regs.forEach(r => {
      if (r.status === 'attended') attended++;
      else upcoming++;
    });

    return {
      total: regs.length,
      upcoming,
      attended
    };
  }, [regs]);

  // --- Data Processing (Filter & Paginate) ---
  const filteredData = useMemo(() => {
    if (!regs) return [];
    return regs.filter(r => {
      const matchesSearch = (r.event_title || '').toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [regs, search, statusFilter]);

  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredData.slice(start, start + pageSize);
  }, [filteredData, currentPage, pageSize]);

  const totalPages = Math.ceil(filteredData.length / pageSize);

  // --- SmartTable Columns ---
  const columns = [
    {
      key: 'event_title',
      label: 'Event Name',
      render: (_, row) => (
        <div>
          <div className="font-bold text-navy-900">{row.event_title}</div>
          <div className="flex items-center gap-1 text-xs text-ink-500 capitalize mt-1">
            {row.mode === 'virtual' ? <Video size={12} /> : <MapPin size={12} />} 
            {row.mode.replace('_', ' ')}
          </div>
        </div>
      )
    },
    {
      key: 'start_at',
      label: 'Date & Time',
      render: (date) => (
        <div>
          <div className="text-slate-900 font-medium">{new Date(date).toLocaleDateString()}</div>
          <div className="text-xs text-slate-500">{new Date(date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
        </div>
      )
    },
    {
      key: 'status',
      label: 'Ticket Status',
      render: (status) => (
        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
          status === 'attended' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
        }`}>
          {status || 'registered'}
        </span>
      )
    }
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">My Tickets & Registrations</h1>
          <p className="text-ink-500 mt-1">View your upcoming events, meeting links, and certificates.</p>
        </div>
        <Link to="/app/events">
          <Button className="bg-brand-500 hover:bg-brand-600 text-white shadow-sm">
            Discover Events
          </Button>
        </Link>
      </header>

      {/* ✅ KPI Statistics Dashboard */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        
        <div className="bg-white p-5 rounded-2xl border border-ink-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-brand-50 text-brand-700 flex items-center justify-center shrink-0">
            <Ticket size={24} />
          </div>
          <div>
            <div className="text-xs font-bold text-ink-500 uppercase tracking-wider mb-1">Total Tickets</div>
            <div className="text-2xl font-extrabold text-navy-900">{stats.total}</div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-ink-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Clock size={24} />
          </div>
          <div>
            <div className="text-xs font-bold text-ink-500 uppercase tracking-wider mb-1">Upcoming Events</div>
            <div className="text-2xl font-extrabold text-navy-900">{stats.upcoming}</div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-ink-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle size={24} />
          </div>
          <div>
            <div className="text-xs font-bold text-ink-500 uppercase tracking-wider mb-1">Attended</div>
            <div className="text-2xl font-extrabold text-navy-900">{stats.attended}</div>
          </div>
        </div>

      </div>

      {/* Toolbar with Search & Filter */}
      <div className="bg-white p-3 rounded-2xl border border-ink-200 shadow-sm flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="flex flex-1 items-center gap-3 w-full">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" size={16} />
            <Input 
              value={search} 
              onChange={e => { setSearch(e.target.value); setCurrentPage(1); }} 
              placeholder="Search your tickets..." 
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
              <option value="all">All Tickets</option>
              <option value="registered">Upcoming</option>
              <option value="attended">Attended</option>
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
            emptyStateIcon={Ticket}
            emptyStateTitle="No tickets found"
            emptyStateDescription="You haven't registered for any events yet."
            renderActions={(row) => (
              <>
                {/* Show Join Meeting only if not attended and link exists */}
                {row.status !== 'attended' && row.meeting_link && !row.meeting_link.includes("Register to see") && (
                  <a href={row.meeting_link} target="_blank" rel="noreferrer">
                    <Button variant="primary" size="sm" className="bg-brand-600 hover:bg-brand-700 text-white">
                      <Video size={14} className="mr-1"/> Join
                    </Button>
                  </a>
                )}
                
                <Button variant="secondary" size="sm" onClick={() => navigate(`/app/events/${row.event_id}`)}>
                  <ExternalLink size={14} className="mr-1"/> View
                </Button>
              </>
            )}
          />

          {/* Pagination */}
          {filteredData.length > 0 && (
            <div className="p-4 border border-ink-200 bg-white rounded-xl flex items-center justify-between text-sm text-ink-600 mt-4 shadow-sm">
              <div>Showing <b>{paginatedData.length}</b> of <b>{filteredData.length}</b> tickets</div>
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