import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar as CalendarIcon, List, Grid3x3, Search, Plus, Clock, Video, MapPin, Check, X } from 'lucide-react';
import toast from 'react-hot-toast';

import { useAppointments, useCancelAppointment, useCompleteAppointment, useMarkNoShow, useAcceptAppointment } from '../../../hooks/queries/useAppointmentsQuery';
import { useAuthStore } from '../../../store/authStore';
import { Card } from '../../../shared/components/ui/Card';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { Badge } from '../../../shared/components/ui/Badge';
import { SmartTable } from '../../../shared/components/ui/SmartTable';
import { STATUS_TONE, splitByTime } from '../../../lib/appointments';
import AppointmentCalendar from './AppointmentCalendar';

const STATUS_TABS = [
  { value: '', label: 'Upcoming', scope: 'upcoming' },
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'completed', label: 'Completed', scope: 'past' },
  { value: 'cancelled', label: 'Cancelled', scope: 'past' },
  { value: 'no_show', label: 'No Show', scope: 'past' },
];

export default function AppointmentsListPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isLawyer = user?.user_type === 'lawyer';

  const [view, setView] = useState('list');
  const [tab, setTab] = useState('');
  const [q, setQ] = useState('');

  const { data, isLoading } = useAppointments({ status: tab || undefined });
  const accept = useAcceptAppointment();
  const cancel = useCancelAppointment();
  const complete = useCompleteAppointment();
  const markNoShow = useMarkNoShow();

  const items = data?.items ?? [];
  const stats = data?.meta?.stats ?? { total: 0, pending: 0, confirmed: 0, completed: 0, cancelled: 0 };

  const filtered = useMemo(() => {
    let list = items;
    const activeTab = STATUS_TABS.find((t) => t.value === tab);
    if (!tab && activeTab?.scope === 'upcoming') {
      const { upcoming } = splitByTime(items);
      list = upcoming;
    }
    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      list = list.filter((a) => `${a.customer_name} ${a.lawyer_name} ${a.reason}`.toLowerCase().includes(needle));
    }
    return list;
  }, [items, tab, q]);

  const onAccept = async (id) => { try { await accept.mutateAsync({ id }); toast.success('Accepted'); } catch (e) { toast.error('Failed'); } };
  const onCancel = async (id) => { const r = prompt('Reason?'); if(!r) return; try { await cancel.mutateAsync({ id, body: { reason: r } }); toast.success('Cancelled'); } catch (e) { toast.error('Failed'); } };
  const onComplete = async (id) => { if(!window.confirm('Complete?')) return; try { await complete.mutateAsync({ id }); toast.success('Completed'); } catch (e) { toast.error('Failed'); } };
  const onNoShow = async (id) => { if(!window.confirm('Mark No Show?')) return; try { await markNoShow.mutateAsync({ id }); toast.success('Updated'); } catch (e) { toast.error('Failed'); } };

  const tableColumns = [
    { key: 'scheduled_start', label: 'Date & Time', render: (val) => (
      <div>
        <div className="font-semibold text-navy-900">{new Date(val).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
        <div className="text-xs text-ink-500">{new Date(val).toLocaleDateString()}</div>
      </div>
    )},
    { key: 'participant', label: isLawyer ? 'Client' : 'Lawyer', render: (_, row) => {
      const name = isLawyer ? row.customer_name : row.lawyer_name;
      return (
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-xs font-bold shrink-0">{name?.charAt(0)}</div>
          <span className="font-medium text-navy-900 truncate max-w-[150px]">{name || '—'}</span>
        </div>
      );
    }},
    { key: 'appointment_type', label: 'Type', render: (val) => (
      <div className="flex items-center gap-1.5 capitalize text-ink-600">
        {val === 'remote' ? <Video size={14} className="text-ink-500" /> : <MapPin size={14} className="text-ink-500" />} {val?.replace('_', ' ')}
      </div>
    )},
    { key: 'status', label: 'Status', render: (val, row) => (
      <div className="flex flex-col items-start gap-1">
        <Badge tone={STATUS_TONE[val] || 'default'}>{val?.replace('_', ' ')}</Badge>
        {row.pilot_mode && <Badge tone="info">Free</Badge>}
      </div>
    )},
    { key: 'created_at', label: 'Created', render: (val) => (
      <span className="text-sm text-ink-500 whitespace-nowrap">
        {val ? new Date(val).toLocaleString(undefined, { 
          month: 'short', day: 'numeric', year: 'numeric', 
          hour: '2-digit', minute: '2-digit' 
        }) : '—'}
      </span>
    )},
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-lg bg-brand-50 flex items-center justify-center shrink-0">
            <CalendarIcon size={22} className="text-brand-700" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-navy-900">{isLawyer ? 'Appointments' : 'My Appointments'}</h1>
            <p className="text-sm text-ink-500">{isLawyer ? 'Manage sessions booked by your clients.' : 'View and manage your scheduled sessions.'}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {isLawyer ? (
            <Button onClick={() => navigate('/app/lawyer/availability')}><Clock size={16} className="mr-2" /> Add Availability</Button>
          ) : (
            <Button onClick={() => navigate('/app/appointments/book')}><Plus size={16} className="mr-2" /> Book Appointment</Button>
          )}
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: 'Total', value: stats.total, icon: CalendarIcon, color: 'blue' },
          { label: 'Pending', value: stats.pending, icon: Clock, color: 'amber' },
          { label: 'Confirmed', value: stats.confirmed, icon: Check, color: 'emerald' },
          { label: 'Completed', value: stats.completed, icon: Check, color: 'gray' },
          { label: 'Cancelled', value: stats.cancelled, icon: X, color: 'danger' },
        ].map((s, i) => (
          <Card key={i}>
            <div className="p-4 flex items-center gap-3">
              <div className={`w-8 h-8 rounded-full bg-${s.color}-50 flex items-center justify-center shrink-0`}>
                <s.icon size={16} className={`text-${s.color}-600`} />
              </div>
              <div>
                <div className="text-[10px] font-bold text-ink-500 uppercase tracking-wider">{s.label}</div>
                <div className="text-xl font-bold text-navy-900 leading-none mt-1">{s.value}</div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex gap-1 overflow-x-auto pb-1 w-full md:w-auto">
          {STATUS_TABS.map((t) => (
            <button key={t.value || 'upcoming'} onClick={() => setTab(t.value)} className={`whitespace-nowrap px-4 py-2 text-sm rounded-lg font-medium transition-all ${tab === t.value ? 'bg-navy-900 text-white shadow-md' : 'bg-white text-ink-600 border border-ink-200 hover:bg-ink-50'}`}>{t.label}</button>
          ))}
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search appointments..." className="pl-9 h-10 text-sm" />
          </div>
          <div className="flex rounded-lg border border-ink-200 bg-white overflow-hidden shadow-sm shrink-0">
            <button onClick={() => setView('list')} className={`flex items-center gap-2 px-3 py-2 text-sm font-medium ${view === 'list' ? 'bg-brand-50 text-brand-700' : 'text-ink-600'}`}><List size={16} /> List</button>
            <div className="w-px bg-ink-200" />
            <button onClick={() => setView('calendar')} className={`flex items-center gap-2 px-3 py-2 text-sm font-medium ${view === 'calendar' ? 'bg-brand-50 text-brand-700' : 'text-ink-600'}`}><Grid3x3 size={16} /> Calendar</button>
          </div>
        </div>
      </div>

      {view === 'calendar' ? <AppointmentCalendar /> : (
        <SmartTable
          columns={tableColumns}
          data={filtered}
          isLoading={isLoading}
          onRowClick={(row) => navigate(`/app/appointments/${row._id || row.id}`)}
          emptyStateIcon={CalendarIcon}
          emptyStateTitle="No appointments found"
          emptyStateDescription="You have no appointments matching this criteria."
          renderActions={(a) => {
            const id = a._id || a.id;
            const isPast = new Date(a.scheduled_start).getTime() < Date.now();
            return (
              <>
                {isLawyer && a.status === 'pending' && !isPast && (
                  <Button onClick={(e) => { e.stopPropagation(); onAccept(id); }} className="h-8 px-3 text-xs bg-emerald-600 text-white">Accept</Button>
                )}
                {isLawyer && a.status === 'confirmed' && isPast && (
                  <Button onClick={(e) => { e.stopPropagation(); onNoShow(id); }} className="h-8 px-3 text-xs bg-orange-100 text-orange-700">No Show</Button>
                )}
                {isLawyer && ['confirmed', 'in_progress'].includes(a.status) && !isPast && (
                  <Button onClick={(e) => { e.stopPropagation(); onComplete(id); }} className="h-8 px-3 text-xs bg-emerald-600 text-white">Complete</Button>
                )}
                {['pending', 'confirmed'].includes(a.status) && !isPast && (
                  <Button variant="ghost" onClick={(e) => { e.stopPropagation(); onCancel(id); }} className="h-8 px-3 text-xs text-danger-600">Cancel</Button>
                )}
                <Button variant="ghost" className="h-8 px-3 text-xs bg-white border border-ink-200">Details</Button>
              </>
            );
          }}
        />
      )}
    </div>
  );
}