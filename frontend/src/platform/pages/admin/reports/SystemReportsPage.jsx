import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Download, FileSpreadsheet, RefreshCw, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import * as adminApi from '../../../../api/endpoints/admin';
import { unwrap } from '../../../../api/types';
import { Button } from '../../../../shared/components/ui/Button';
import { Card } from '../../../../shared/components/ui/Card';
import { Skeleton } from '../../../../shared/components/ui/Skeleton';

const REPORTS = [
  { id: 'overview', label: 'Platform overview', description: 'New activity across the core platform areas.' },
  { id: 'users', label: 'Users', description: 'New accounts grouped by user type and account status.' },
  { id: 'operations', label: 'Operations', description: 'Cases, appointments, consultations, documents, and service requests.' },
  { id: 'finance', label: 'Finance', description: 'Invoice counts and amounts, grouped by status and currency.' },
  { id: 'audit', label: 'Audit activity', description: 'Administrative and system actions grouped by module and action.' },
];

function dateValue(offset) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const formatHeader = (key) => key.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function SystemReportsPage() {
  const [reportType, setReportType] = useState('overview');
  const [dateFrom, setDateFrom] = useState(dateValue(-29));
  const [dateTo, setDateTo] = useState(dateValue(0));
  const params = { type: reportType, date_from: dateFrom, date_to: dateTo };
  const validPeriod = Boolean(dateFrom && dateTo && dateFrom <= dateTo);
  const reportQuery = useQuery({
    queryKey: ['admin-system-report', params],
    queryFn: async () => unwrap(await adminApi.getSystemReport(params)),
    enabled: validPeriod,
  });
  const activeReport = REPORTS.find((item) => item.id === reportType) || REPORTS[0];

  const exportCsv = async () => {
    try {
      const response = await adminApi.exportSystemReport(params);
      const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${reportType}-report-${dateFrom}-${dateTo}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      toast.error(error?.response?.data?.error?.message || 'Could not export this report.');
    }
  };

  const report = reportQuery.data;
  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="rounded-2xl bg-brand-50 p-3 text-brand-700"><BarChart3 size={25} /></div>
          <div>
            <h1 className="text-2xl font-bold text-navy-900">System reports</h1>
            <p className="mt-1 max-w-2xl text-sm text-ink-500">Generate date-filtered summaries for platform operations, finance, users, and governance. Reports contain aggregated data and are available to users granted report access.</p>
          </div>
        </div>
        <Button variant="secondary" onClick={exportCsv} disabled={!report || !validPeriod || reportQuery.isFetching}><Download size={15} className="mr-2" />Export CSV</Button>
      </header>

      <Card className="grid gap-4 p-5 md:grid-cols-[minmax(220px,1.3fr)_1fr_1fr_auto] md:items-end">
        <label className="block text-xs font-medium text-ink-600">Report
          <select className="input mt-1 w-full" value={reportType} onChange={(event) => setReportType(event.target.value)}>
            {REPORTS.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}
          </select>
        </label>
        <label className="block text-xs font-medium text-ink-600">From
          <input className="input mt-1 w-full" type="date" value={dateFrom} max={dateTo} onChange={(event) => setDateFrom(event.target.value)} />
        </label>
        <label className="block text-xs font-medium text-ink-600">To
          <input className="input mt-1 w-full" type="date" value={dateTo} min={dateFrom} max={dateValue(0)} onChange={(event) => setDateTo(event.target.value)} />
        </label>
        <Button variant="secondary" onClick={() => reportQuery.refetch()} disabled={!validPeriod || reportQuery.isFetching}><RefreshCw size={14} className={`mr-2 ${reportQuery.isFetching ? 'animate-spin' : ''}`} />Refresh</Button>
      </Card>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4"><p className="text-xs font-medium uppercase tracking-wide text-ink-500">Report</p><p className="mt-1 text-lg font-semibold text-navy-900">{activeReport.label}</p><p className="mt-1 text-xs text-ink-500">{activeReport.description}</p></Card>
        <Card className="p-4"><p className="text-xs font-medium uppercase tracking-wide text-ink-500">Groups in report</p><p className="mt-1 text-2xl font-semibold text-navy-900">{report?.summary?.groups ?? '—'}</p></Card>
        <Card className="p-4"><div className="flex items-center gap-2 text-emerald-700"><ShieldCheck size={17} /><p className="text-xs font-medium uppercase tracking-wide">Privacy-aware summary</p></div><p className="mt-2 text-xs leading-5 text-ink-500">No names, email addresses, or individual case details are included. Financial values use the platform ledger’s minor units.</p></Card>
      </div>

      {reportQuery.isError && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">Could not generate report: {reportQuery.error?.response?.data?.error?.message || reportQuery.error?.message || 'Unknown error'}</div>}
      {reportQuery.isLoading ? <div className="space-y-3"><Skeleton className="h-20" /><Skeleton className="h-64" /></div> : report && (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 bg-ink-50/50 p-5">
            <div><h2 className="font-semibold text-navy-900">{report.title}</h2><p className="mt-1 text-xs text-ink-500">{dateFrom} – {dateTo} · Generated {new Date(report.generated_at).toLocaleString()}</p></div>
            <div className="flex items-center gap-2 text-sm text-ink-500"><FileSpreadsheet size={16} />{report.rows?.length || 0} grouped rows</div>
          </div>
          {!report.rows?.length ? <div className="p-10 text-center text-sm text-ink-500">No report data was found for this date range.</div> : <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-ink-100 text-sm">
              <thead className="bg-white"><tr>{report.columns.map((column) => <th key={column} scope="col" className="whitespace-nowrap px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-500">{formatHeader(column)}</th>)}</tr></thead>
              <tbody className="divide-y divide-ink-100">
                {report.rows.map((row, index) => <tr key={`${row.area}-${row.status}-${index}`} className="hover:bg-ink-50/60">{report.columns.map((column) => <td key={column} className={`whitespace-nowrap px-5 py-3 ${column.includes('minor') ? 'text-right font-mono tabular-nums text-navy-900' : 'text-ink-700'}`}>{row[column] ?? '—'}</td>)}</tr>)}
              </tbody>
            </table>
          </div>}
        </Card>
      )}
    </div>
  );
}
