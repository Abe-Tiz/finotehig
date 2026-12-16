import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Receipt, Plus, TrendingUp, Clock, AlertCircle, FileText, Eye 
} from 'lucide-react';
import { useInvoices } from '../../../hooks/queries/useInvoicesQuery';
import { AmountDisplay } from '../../../shared/components/money/AmountDisplay';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { EmptyState } from '../../../shared/components/ui/EmptyState';
import { Button } from '../../../shared/components/ui/Button';
import { DataTable } from '../../../shared/components/table/DataTable';

export default function InvoicesPage() {
  const navigate = useNavigate();
  const { data, isLoading } = useInvoices({ page: 1, page_size: 100 });
  
  const items = Array.isArray(data) ? data : data?.items ?? [];

  // ✅ Calculate KPIs for the top summary cards
  const kpis = useMemo(() => {
    let paid = 0;
    let outstanding = 0;
    let overdue = 0;

    items.forEach((inv) => {
      const amount = inv.total_minor || 0;
      const status = String(inv.status || '').toLowerCase();

      if (status === 'paid') {
        paid += amount;
      } else if (status === 'issued' || status === 'pending' || status === 'unpaid') {
        outstanding += amount;
        
        // Simple check if it's overdue (if you have a due_date field)
        if (inv.due_date && new Date(inv.due_date) < new Date()) {
          overdue += amount;
        }
      }
    });

    return { paid, outstanding, overdue };
  }, [items]);

  // ✅ Define columns for the DataTable
  const columns = [
    {
      key: 'number',
      label: 'Invoice #',
      sortable: true,
      alwaysVisible: true,
      render: (i) => (
        <div className="font-bold text-slate-900 flex items-center gap-2">
          <FileText size={16} className="text-slate-400" />
          {i.number || i.invoice_number || 'Draft'}
        </div>
      ),
    },
    {
      key: 'client_name',
      label: 'Client',
      sortable: true,
      render: (i) => (
        <span className="text-slate-700 font-medium">{i.client_name || '—'}</span>
      ),
    },
    {
      key: 'created_at',
      label: 'Date Issued',
      sortable: true,
      render: (i) => (
        <span className="text-slate-500 text-sm">
          {i.created_at ? new Date(i.created_at).toLocaleDateString() : '—'}
        </span>
      ),
    },
    {
      key: 'total_minor',
      label: 'Amount',
      sortable: true,
      render: (i) => (
        <span className="font-bold text-slate-900">
          <AmountDisplay amountMinor={i.total_minor || 0} currency={i.currency || 'ETB'} />
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      render: (i) => {
        const status = String(i.status || 'draft').toLowerCase();
        let color = 'bg-slate-100 text-slate-600 border-slate-200';
        
        if (status === 'paid') color = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        else if (status === 'issued' || status === 'pending' || status === 'unpaid') color = 'bg-amber-50 text-amber-700 border-amber-200';
        else if (status === 'overdue') color = 'bg-rose-50 text-rose-700 border-rose-200';
        else if (status === 'void') color = 'bg-slate-100 text-slate-500 border-slate-200 line-through';

        return (
          <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border ${color}`}>
            {status}
          </span>
        );
      },
    },
  ];

  // ✅ Define row actions
  const renderActions = (row) => {
    const id = row.id || row._id;
    return (
      <div className="flex justify-end">
        <Button 
          variant="ghost" 
          onClick={(e) => { e.stopPropagation(); navigate(`/app/invoices/${id}`); }}
          className="border border-slate-200 h-8 px-3 text-xs bg-white hover:bg-slate-50"
        >
          <Eye size={13} className="mr-1.5" /> View
        </Button>
      </div>
    );
  };

  return (
    <div className="bg-slate-50 min-h-screen -m-4 sm:-m-6 p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] mx-auto">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-100 flex items-center justify-center shadow-inner">
            <Receipt size={24} className="text-indigo-700" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">Invoices</h1>
            <p className="text-sm text-slate-500 font-medium">Manage billing and track your revenue.</p>
          </div>
        </div>
        <Link to="/app/invoices/new">
          <Button className="bg-brand-500 hover:bg-brand-600 text-white shadow-sm font-bold">
            <Plus size={16} className="mr-2" /> New Invoice
          </Button>
        </Link>
      </div>

      {/* ✅ KPI Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        
        {/* Collected Revenue */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)] flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <TrendingUp size={24} />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Total Collected</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-0.5">
              <AmountDisplay amountMinor={kpis.paid} currency="ETB" />
            </div>
          </div>
        </div>

        {/* Outstanding */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)] flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Clock size={24} />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Outstanding</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-0.5">
              <AmountDisplay amountMinor={kpis.outstanding} currency="ETB" />
            </div>
          </div>
        </div>

        {/* Overdue */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)] flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <AlertCircle size={24} />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Overdue</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-0.5">
              <AmountDisplay amountMinor={kpis.overdue} currency="ETB" />
            </div>
          </div>
        </div>
      </div>

      {/* ✅ Smart DataTable */}
      <DataTable
        data={items}
        columns={columns}
        searchKeys={['number', 'invoice_number', 'client_name']}
        searchPlaceholder="Search by invoice number or client..."
        isLoading={isLoading}
        emptyState={{
          title: 'No invoices yet',
          description: 'Create an invoice to bill a client and start tracking revenue.',
        }}
        defaultPageSize={10}
        pageSizeOptions={[10, 25, 50]}
        defaultSort={{ key: 'created_at', dir: 'desc' }}
        renderActions={renderActions}
        onRowClick={(row) => navigate(`/app/invoices/${row.id || row._id}`)}
      />
      
    </div>
  );
}