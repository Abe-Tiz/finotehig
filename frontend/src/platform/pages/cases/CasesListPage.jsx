import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { 
  Plus, Briefcase, FolderOpen, Clock, CheckCircle, PauseCircle, Calendar, MessageSquare 
} from 'lucide-react';

import { useCases } from '../../../hooks/queries/useCasesQuery';
import { useHasPermission } from '../../../hooks/usePermission';
import { useAuthStore } from '../../../store/authStore';
import { Card } from '../../../shared/components/ui/Card';
import { Button } from '../../../shared/components/ui/Button';
import { SmartTable } from '../../../shared/components/ui/SmartTable';
import { CaseFilterBar } from './components/CaseFilterBar';
import { CaseStatusChip } from './components/CaseStatusChip';

export default function CasesListPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const has = useHasPermission();
  
  const canCreate = has('case.create');
  const isLawyer = user?.user_type === 'lawyer';
  const targetLawyerId = searchParams.get('lawyer_id');

  const [filters, setFilters] = useState({
    page: 1, page_size: 20, status: '', q: '', lawyer_id: targetLawyerId || '',
  });

  useEffect(() => {
    setFilters(prev => ({ ...prev, lawyer_id: targetLawyerId || '', page: 1 }));
  }, [targetLawyerId]);

  const { data, isLoading } = useCases(filters);
  
  const items = Array.isArray(data?.items) ? data.items : (data?.items ?? []);
  const meta = data?.meta?.pagination ?? {};
  const stats = data?.meta?.stats ?? { total: 0, open: 0, in_progress: 0, closed: 0, on_hold: 0, appointments: 0, consultations: 0 };

  const tableColumns = [
    { key: 'title', label: 'Title', render: (val) => <span className="font-medium text-navy-900">{val}</span> },
    { key: 'case_number', label: 'Case #', render: (val) => <span className="text-xs font-mono text-ink-500">{val || '—'}</span> },
    { key: 'participant', label: isLawyer ? 'Client' : 'Lawyer', render: (_, row) => {
      const name = isLawyer ? row.customer_name : row.lawyer_name;
      return name ? (
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-[10px] font-bold shrink-0">{name.charAt(0)}</div>
          <span className="truncate max-w-[150px]">{name}</span>
        </div>
      ) : '—';
    }},
    { key: 'status', label: 'Status', render: (val) => <CaseStatusChip status={val} /> },
    { key: 'priority', label: 'Priority', render: (val) => <span className="capitalize text-sm">{val || 'medium'}</span> },
    { key: 'updated_at', label: 'Updated', render: (val) => (
      <span className="text-sm text-ink-500">
        {val ? new Date(val).toLocaleDateString(undefined, { 
           month: 'short', day: 'numeric', year: 'numeric' ,
           hour: '2-digit', minute: '2-digit' 
        }) : '—'}
      </span>
    )},
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-brand-50 flex items-center justify-center">
            <Briefcase size={20} className="text-brand-700" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-navy-900">
              {isLawyer ? 'Cases' : targetLawyerId ? 'Lawyer Cases' : 'My cases'}
            </h1>
            <p className="text-sm text-ink-500">
              {isLawyer ? 'All matters you are handling.' : targetLawyerId ? 'Cases handled by this lawyer.' : 'Cases you are involved in.'}
            </p>
          </div>
        </div>
        {canCreate && !targetLawyerId && (
          <Button onClick={() => navigate('/app/cases/new')}><Plus size={14} className="mr-1" /> New case</Button>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
        {[
          { label: 'Total', value: stats.total, icon: Briefcase, color: 'blue' },
          { label: 'Open', value: stats.open, icon: FolderOpen, color: 'emerald' },
          { label: 'In Progress', value: stats.in_progress, icon: Clock, color: 'amber' },
          { label: 'On Hold', value: stats.on_hold || 0, icon: PauseCircle, color: 'gray' },
          { label: 'Closed', value: stats.closed, icon: CheckCircle, color: 'ink' },
          { label: 'Appointments', value: stats.appointments || 0, icon: Calendar, color: 'indigo' },
          { label: 'Consultations', value: stats.consultations || 0, icon: MessageSquare, color: 'pink' },
        ].map((s, i) => (
          <Card key={i}>
            <div className="p-3 flex items-center gap-3">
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

      <CaseFilterBar filters={filters} onChange={setFilters} />

      <SmartTable
        columns={tableColumns}
        data={items}
        isLoading={isLoading}
        onRowClick={(row) => navigate(`/app/cases/${row._id || row.id}`)}
        emptyStateIcon={Briefcase}
        emptyStateTitle="No cases found"
        emptyStateDescription={filters.q || filters.status ? "Try adjusting your search or filters." : "You have no cases yet."}
        renderActions={() => (
          <Button variant="ghost" className="h-8 px-3 text-xs bg-white border border-ink-200">Details</Button>
        )}
      />
    </div>
  );
}