import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageSquare, Video, Phone, MessageCircle, Plus, AlertCircle, Clock, Check, X } from 'lucide-react';
import { useConsultations } from '../../../hooks/queries/useConsultationsQuery';
import { useAuthStore } from '../../../store/authStore';
import { Card } from '../../../shared/components/ui/Card';
import { Button } from '../../../shared/components/ui/Button';
import { Badge } from '../../../shared/components/ui/Badge';
import { SmartTable } from '../../../shared/components/ui/SmartTable';
import { formatDateTime, STATUS_TONE } from '../../../lib/appointments';

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'requested', label: 'Requested' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'declined', label: 'Declined' },
];

export default function ConsultationsList() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const role = user?.user_type || 'customer';

  const [statusFilter, setStatusFilter] = useState('');
  const params = statusFilter ? { status: statusFilter } : {};

  const { data, isLoading } = useConsultations(params);
  const items = data?.items || [];
  const stats = data?.meta?.stats ?? { total: 0, requested: 0, accepted: 0, completed: 0 };

  const getModeIcon = (mode) => {
    if (mode === 'video') return <Video size={14} className="text-brand-700" />;
    if (mode === 'voice') return <Phone size={14} className="text-brand-700" />;
    return <MessageCircle size={14} className="text-brand-700" />;
  };

  const tableColumns = [
    { key: 'created_at', label: 'Date', render: (val) => <span className="font-medium text-navy-900 whitespace-nowrap">{formatDateTime(val)}</span> },
    { 
      key: 'participant', 
      label: role === 'admin' ? 'Participants' : (role === 'lawyer' ? 'Client' : 'Lawyer'), 
      render: (_, row) => {
        if (role === 'admin') return `${row.customer_name || 'Client'} / ${row.lawyer_name || 'Lawyer'}`;
        return role === 'lawyer' ? (row.customer_name || 'Client') : (row.lawyer_name || 'Lawyer');
      }
    },
    { key: 'mode', label: 'Mode', render: (val) => <span className="inline-flex items-center gap-1 capitalize">{getModeIcon(val)} {val}</span> },
    { key: 'status', label: 'Status', render: (val) => <Badge tone={STATUS_TONE[val] || 'default'}>{val?.replace('_', ' ')}</Badge> },
    { key: 'payment', label: 'Payment', render: (_, row) => {
        if (row.pilot_mode) return <span className="text-xs text-ink-500">Free (Pilot)</span>;
        if (row.payment_required && !row.paid) return <Badge tone="warning"><AlertCircle size={10} className="mr-1"/> Unpaid</Badge>;
        return <span className="text-xs text-emerald-600">Paid</span>;
    }},
    { key: 'created_at', label: 'Created', render: (val) => (
      <span className="font-medium text-navy-900 whitespace-nowrap">
        {val ? new Date(val).toLocaleString(undefined, { 
          month: 'short', day: 'numeric', year: 'numeric', 
          hour: '2-digit', minute: '2-digit' 
        }) : '—'}
      </span>
    )},
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-lg bg-brand-50 flex items-center justify-center">
            <MessageSquare size={22} className="text-brand-700" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-navy-900">Consultations</h1>
            <p className="text-sm text-ink-500">
              {role === 'lawyer' && 'Requests and active sessions with clients.'}
              {role === 'customer' && 'Your consultation history and active sessions.'}
              {role === 'admin' && 'Platform-wide consultation oversight.'}
            </p>
          </div>
        </div>
        {role === 'customer' && (
          <Button onClick={() => navigate('/app/consultations/new')}><Plus size={16} className="mr-2" /> Request new</Button>
        )}
      </header>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total', value: stats.total, icon: MessageSquare, color: 'blue' },
          { label: 'Requested', value: stats.requested, icon: Clock, color: 'amber' },
          { label: 'Accepted', value: stats.accepted, icon: Check, color: 'emerald' },
          { label: 'Completed', value: stats.completed, icon: X, color: 'gray' },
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

      <div className="flex flex-wrap gap-3 items-center">
        <select className="input sm:w-48 h-10 text-sm bg-white" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          {STATUS_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
        </select>
      </div>

      <SmartTable
        columns={tableColumns}
        data={items}
        isLoading={isLoading}
        onRowClick={(row) => navigate(`/app/consultations/${row._id || row.id}`)}
        emptyStateIcon={MessageSquare}
        emptyStateTitle={`No ${statusFilter || ''} consultations`}
        renderActions={() => (
          <Button variant="ghost" className="h-8 px-3 text-xs text-brand-700 bg-white border border-ink-200">View</Button>
        )}
      />
    </div>
  );
}