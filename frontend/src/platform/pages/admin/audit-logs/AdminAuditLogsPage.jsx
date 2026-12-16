import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ScrollText, Activity, RefreshCw, Search, ShieldAlert, ChevronDown, ChevronRight, Download, Eye, X } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  useActivityLogs,
  useTraceLogs,
  useTraceLogsConfig,
  useUpdateTraceLogsConfig,
} from '../../../../hooks/queries/useAdminQuery';
import { Card } from '../../../../shared/components/ui/Card';
import { DataTable } from '../../../../shared/components/ui/DataTable';
import { Switch } from '../../../../shared/components/ui/Switch';
import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';
import * as adminApi from '../../../../api/endpoints/admin';

const LEVEL_BADGE = {
  ERROR: 'bg-rose-50 text-rose-700 border-rose-200',
  CRITICAL: 'bg-rose-100 text-rose-800 border-rose-300',
  WARNING: 'bg-amber-50 text-amber-700 border-amber-200',
  INFO: 'bg-sky-50 text-sky-700 border-sky-200',
  DEBUG: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function AdminAuditLogsPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const initialRequestId = searchParams.get('request_id') || '';
  const [tab, setTab] = useState(initialRequestId || searchParams.get('tab') === 'trace' ? 'trace' : 'audit');
  const [filters, setFilters] = useState({ page: 1, page_size: 20, source: 'all', module: '', action: '', actor: '', q: '', date_from: '', date_to: '' });

  const [traceFilter, setTraceFilter] = useState({
    limit: 100,
    level: '',
    request_id: initialRequestId,
    user_id: '',
    q: '',
    method: '',
    category: '',
    status_min: '',
  });
  const [expandedRow, setExpandedRow] = useState(null);
  const [selectedAudit, setSelectedAudit] = useState(null);
  const [exporting, setExporting] = useState(false);

  const { data, isLoading, isError, error } = useActivityLogs(filters);
  const items = data?.items ?? [];
  const meta = data?.meta?.pagination ?? {};

  const traceConfigQ = useTraceLogsConfig();
  const updateTraceConfig = useUpdateTraceLogsConfig();
  const traceLogsQ = useTraceLogs(traceFilter, { enabled: tab === 'trace' });

  const traceCfg = traceLogsQ.data?.config || traceConfigQ.data || {};
  const traceItems = traceLogsQ.data?.items ?? [];
  const logSummary = traceLogsQ.data?.summary ?? {};

  const handleToggleTrace = async (field, nextVal) => {
    try {
      await updateTraceConfig.mutateAsync({ [field]: nextVal });
      toast.success(
          field === 'enabled'
          ? t(nextVal ? 'auditLogs.trace_enabled' : 'auditLogs.trace_disabled')
          : t('auditLogs.settings_updated'),
      );
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || t('auditLogs.settings_failed'));
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await adminApi.exportActivityLogs(filters);
      const url = URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'system-activity.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success('Filtered activity logs exported.');
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || 'Could not export activity logs.');
    } finally {
      setExporting(false);
    }
  };

  const handleTraceExport = () => {
    const headers = ['timestamp', 'level', 'request_id', 'user_id', 'method', 'path', 'status_code', 'duration_ms', 'action', 'message'];
    const escapeCell = (value) => {
      const text = value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
      const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
      return `"${safe.replaceAll('"', '""')}"`;
    };
    const csv = [headers, ...traceItems.map((entry) => headers.map((field) => entry[field]))]
      .map((row) => row.map(escapeCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'investigation-log.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const clearTraceFilters = () => setTraceFilter({
    limit: 100, level: '', request_id: '', user_id: '', q: '', method: '', category: '', status_min: '',
  });

  const columns = [
    {
      key: 'timestamp',
      label: t('auditLogs.when'),
      render: (l) => (l.timestamp ? new Date(l.timestamp).toLocaleString() : '—'),
    },
    { key: 'source', label: 'Source', render: (l) => <span className="chip chip-archived capitalize">{l.source}</span> },
    { key: 'module', label: t('auditLogs.module'), render: (l) => <span className="chip chip-archived">{l.module}</span> },
    { key: 'action', label: t('auditLogs.action') },
    { key: 'message', label: 'Event details', render: (l) => <span className="block max-w-xs truncate" title={l.message}>{l.message || l.outcome || '—'}</span> },
    { key: 'actor_name', label: t('auditLogs.actor'), render: (l) => <div><span className="font-medium text-navy-900">{l.actor_name || 'System'}</span><span className="block text-xs text-ink-500">{l.actor_role || l.actor_id || 'System event'}</span></div> },
    { key: 'request_id', label: 'Request ID', render: (l) => l.request_id ? <button type="button" className="font-mono text-xs text-brand-700 hover:underline" title="Open request investigation" onClick={() => { setTraceFilter((current) => ({ ...current, request_id: l.request_id })); setTab('trace'); }}>{l.request_id}</button> : '—' },
    { key: 'entity_type', label: t('auditLogs.entity') },
    { key: 'entity_id', label: t('auditLogs.entity_id'), render: (l) => <span className="font-mono text-xs">{l.entity_id || '—'}</span> },
    { key: 'result', label: t('auditLogs.result'), render: (l) => {
      const result = l.status_code ?? l.outcome ?? 'Recorded';
      const failed = l.status_code >= 400 || ['failed', 'rejected_signature', 'malformed_payload'].includes(l.outcome);
      return <span className={`rounded-full px-2 py-1 text-xs font-semibold ${failed ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>{result}</span>;
    } },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-brand-50 flex items-center justify-center">
            <ScrollText size={20} className="text-brand-700" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-navy-900">{t('auditLogs.title')}</h1>
            <p className="text-sm text-ink-500">Audit changes, payments, webhooks, and application events in one timeline.</p>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-white border border-ink-200 rounded-lg p-1">
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
              tab === 'audit' ? 'bg-navy-900 text-white' : 'text-ink-600 hover:bg-ink-100'
            }`}
          >
            Unified activity
          </button>
          <button
            type="button"
            onClick={() => setTab('trace')}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-1.5 ${
              tab === 'trace' ? 'bg-navy-900 text-white' : 'text-ink-600 hover:bg-ink-100'
            }`}
          >
            <Activity size={14} />
            Investigation logs
          </button>
        </div>
      </div>

      {tab === 'trace' && <Card>
        <div className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldAlert size={18} className="text-brand-700 mt-0.5 shrink-0" />
            <div>
              <div className="text-sm font-semibold text-navy-900 flex items-center gap-2">
                {t('auditLogs.trace_title')}
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                    traceCfg.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {t(traceCfg.enabled ? 'auditLogs.enabled' : 'auditLogs.disabled')}
                </span>
              </div>
              <p className="text-xs text-ink-500 mt-0.5">
                Request metadata and errors are recorded with sensitive values omitted. Log file:{' '}
                <code className="text-[11px] bg-ink-100 px-1 rounded">logs/investigation.log</code>
                {traceCfg.log_size_bytes != null && (
                  <span> · {(traceCfg.log_size_bytes / 1024).toFixed(1)} KB</span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <Switch
              checked={Boolean(traceCfg.enabled)}
              onChange={(v) => handleToggleTrace('enabled', v)}
              disabled={updateTraceConfig.isPending || traceConfigQ.isLoading}
              label={t('auditLogs.enable_trace')}
            />
          </div>
        </div>
      </Card>}

      {tab === 'audit' ? (
        <div className="space-y-4">
          <Card>
            <div className="flex flex-wrap items-end gap-3 border-b border-ink-100 p-4">
              <label className="min-w-40 flex-1 text-xs font-medium text-ink-600">Actor name or ID
                <Input value={filters.actor} onChange={(e) => setFilters({ ...filters, actor: e.target.value, page: 1 })} placeholder="Find an actor" className="mt-1 text-sm" />
              </label>
              <label className="text-xs font-medium text-ink-600">Log source
                <select className="input mt-1 text-sm" value={filters.source} onChange={(e) => setFilters({ ...filters, source: e.target.value, page: 1 })}>
                  <option value="all">All sources</option><option value="audit">Audit trail</option><option value="payment">Payments</option><option value="webhook">Webhooks</option><option value="application">Application</option>
                </select>
              </label>
              <label className="text-xs font-medium text-ink-600">From
                <Input type="date" value={filters.date_from} onChange={(e) => setFilters({ ...filters, date_from: e.target.value, page: 1 })} className="mt-1 text-sm" />
              </label>
              <label className="text-xs font-medium text-ink-600">To
                <Input type="date" value={filters.date_to} onChange={(e) => setFilters({ ...filters, date_to: e.target.value, page: 1 })} className="mt-1 text-sm" />
              </label>
              <Button onClick={handleExport} disabled={exporting}>
                <Download size={15} className="mr-2" />{exporting ? 'Preparing CSV…' : 'Export filtered CSV'}
              </Button>
            </div>
            <div className="p-4">
              {isError && <div role="alert" className="mb-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">Could not load unified activity logs: {error?.response?.data?.error?.message || error?.message || 'Unknown error'}</div>}
              <DataTable
                rows={items}
                columns={columns}
                loading={isLoading}
                serverSide
                page={meta.page || filters.page}
                pageSize={meta.page_size || filters.page_size}
                totalPages={meta.total_pages || 1}
                onPageChange={(p) => setFilters({ ...filters, page: p })}
                searchable
                searchPlaceholder={t('auditLogs.search')}
                searchValue={filters.q}
                onSearchChange={(q) => setFilters({ ...filters, q, page: 1 })}
                filters={[
                  { key: 'module', label: t('auditLogs.all_modules'), options: ['auth', 'user', 'role', 'case', 'invoice', 'payment', 'wallet', 'system', 'ai'] },
                  { key: 'action', label: t('auditLogs.all_actions'), options: ['create', 'update', 'delete', 'login', 'logout'] },
                ]}
                filterValues={{ module: filters.module, action: filters.action }}
                onFilterChange={(k, v) => setFilters({ ...filters, [k]: v, page: 1 })}
                rowActions={(row) => <Button size="sm" variant="ghost" onClick={() => setSelectedAudit(selectedAudit?.event_id === row.event_id ? null : row)}><Eye size={14} className="mr-1" />Details</Button>}
              />
            </div>
          </Card>
          {selectedAudit && <Card>
            <div className="flex items-center justify-between border-b border-ink-100 p-4">
              <div><h2 className="font-semibold text-navy-900">Activity event details</h2><p className="mt-1 text-xs text-ink-500">{selectedAudit.actor_name || 'System'} · {selectedAudit.source} · {selectedAudit.module} · {selectedAudit.action} · {selectedAudit.timestamp ? new Date(selectedAudit.timestamp).toLocaleString() : '—'}</p></div>
              <Button size="sm" variant="ghost" onClick={() => setSelectedAudit(null)}>Close</Button>
            </div>
            <div className="grid gap-4 p-4 md:grid-cols-2">
              <div><h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-500">Event data</h3><pre className="max-h-72 overflow-auto rounded-lg bg-navy-900 p-3 text-xs text-white">{JSON.stringify(selectedAudit.details ?? 'No details recorded', null, 2)}</pre></div>
              <div><h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-500">Actor and request context</h3><pre className="max-h-72 overflow-auto rounded-lg bg-navy-900 p-3 text-xs text-white">{JSON.stringify({ actor_name: selectedAudit.actor_name, actor_id: selectedAudit.actor_id, actor_role: selectedAudit.actor_role, source: selectedAudit.source, module: selectedAudit.module, action: selectedAudit.action, method: selectedAudit.request_method, path: selectedAudit.path, request_id: selectedAudit.request_id, status_code: selectedAudit.status_code, outcome: selectedAudit.outcome, duration_ms: selectedAudit.duration_ms, ip_address: selectedAudit.ip_address }, null, 2)}</pre></div>
            </div>
          </Card>}
        </div>
      ) : (
        <Card>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 p-4 border-b border-ink-200">
            {[
              ['Critical', logSummary.critical, 'text-rose-700'],
              ['Errors', logSummary.errors, 'text-rose-600'],
              ['Warnings', logSummary.warnings, 'text-amber-700'],
              ['HTTP failures', logSummary.http_failures, 'text-orange-700'],
              ['Write requests', logSummary.mutations, 'text-sky-700'],
            ].map(([label, value, color]) => (
              <div key={label} className="rounded-lg border border-ink-200 bg-white p-3">
                <div className="text-xs text-ink-500">{label}</div>
                <div className={`mt-1 text-xl font-semibold ${color}`}>{value ?? 0}</div>
              </div>
            ))}
          </div>
          <div className="border-b border-ink-200 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div><h2 className="text-sm font-semibold text-navy-900">Search and narrow results</h2><p className="text-xs text-ink-500">Enter a request ID to follow one request across its trace records.</p></div>
              <div className="flex gap-2">
                <Button size="sm" variant="ghost" onClick={clearTraceFilters}><X size={14} className="mr-1" />Clear filters</Button>
                <Button size="sm" variant="secondary" onClick={handleTraceExport} disabled={!traceItems.length}><Download size={14} className="mr-1" />Export results CSV</Button>
                <Button size="sm" variant="ghost" onClick={() => traceLogsQ.refetch()} disabled={traceLogsQ.isFetching}><RefreshCw size={14} className={`mr-1 ${traceLogsQ.isFetching ? 'animate-spin' : ''}`} />Refresh</Button>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <label className="text-xs font-medium text-ink-600">Message or route
                <div className="relative mt-1"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" /><Input placeholder={t('auditLogs.search_message')} value={traceFilter.q} onChange={(e) => setTraceFilter({ ...traceFilter, q: e.target.value })} className="pl-8 text-sm" /></div>
              </label>
              <label className="text-xs font-medium text-ink-600">Request ID<Input placeholder={t('auditLogs.filter_request')} value={traceFilter.request_id} onChange={(e) => setTraceFilter({ ...traceFilter, request_id: e.target.value })} className="mt-1 font-mono text-sm" /></label>
              <label className="text-xs font-medium text-ink-600">User ID<Input placeholder={t('auditLogs.filter_user')} value={traceFilter.user_id} onChange={(e) => setTraceFilter({ ...traceFilter, user_id: e.target.value })} className="mt-1 font-mono text-sm" /></label>
              <label className="text-xs font-medium text-ink-600">Event type<select className="input mt-1 text-sm" value={traceFilter.category} onChange={(e) => setTraceFilter({ ...traceFilter, category: e.target.value })}><option value="">All events</option><option value="http">HTTP requests</option><option value="errors">Errors</option><option value="critical">Critical</option><option value="security">Security</option></select></label>
              <label className="text-xs font-medium text-ink-600">HTTP method<select className="input mt-1 text-sm" value={traceFilter.method} onChange={(e) => setTraceFilter({ ...traceFilter, method: e.target.value })}><option value="">All methods</option><option>GET</option><option>POST</option><option>PUT</option><option>PATCH</option><option>DELETE</option></select></label>
              <label className="text-xs font-medium text-ink-600">Response status<select className="input mt-1 text-sm" value={traceFilter.status_min} onChange={(e) => setTraceFilter({ ...traceFilter, status_min: e.target.value })}><option value="">Any status</option><option value="400">4xx and 5xx</option><option value="500">5xx only</option></select></label>
              <label className="text-xs font-medium text-ink-600">Log level<select className="input mt-1 text-sm" value={traceFilter.level} onChange={(e) => setTraceFilter({ ...traceFilter, level: e.target.value })}><option value="">{t('auditLogs.all_levels')}</option><option value="INFO">INFO</option><option value="WARNING">WARNING</option><option value="ERROR">ERROR</option><option value="CRITICAL">CRITICAL</option></select></label>
              <label className="text-xs font-medium text-ink-600">Maximum rows<select className="input mt-1 text-sm" value={traceFilter.limit} onChange={(e) => setTraceFilter({ ...traceFilter, limit: Number(e.target.value) })}><option value={50}>50</option><option value={100}>100</option><option value={250}>250</option><option value={500}>500</option></select></label>
            </div>
          </div>

          {traceLogsQ.isError && <div role="alert" className="m-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">Could not load investigation records: {traceLogsQ.error?.message}</div>}
          <div className="px-4 pt-3 text-xs text-ink-500">Showing {traceItems.length} matching entries{traceFilter.limit >= 500 ? ' · maximum 500 per search' : ''}</div>

          <div className="divide-y divide-ink-100 max-h-[640px] overflow-y-auto">
            {traceLogsQ.isLoading ? (
              <div className="p-8 text-center text-sm text-ink-500">{t('auditLogs.loading')}</div>
            ) : traceItems.length === 0 ? (
              <div className="p-8 text-center text-sm text-ink-500">
                {t('auditLogs.none_found')}
              </div>
            ) : (
              traceItems.map((entry, idx) => {
                const isExpanded = expandedRow === idx;
                const badgeCls = LEVEL_BADGE[entry.level] || LEVEL_BADGE.INFO;
                return (
                  <div key={`${entry.timestamp}-${idx}`} className="p-3 hover:bg-ink-50/50 text-xs">
                    <button
                      type="button"
                      onClick={() => setExpandedRow(isExpanded ? null : idx)}
                      className="w-full text-left flex flex-wrap items-center gap-2"
                    >
                      {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      <span className={`px-2 py-0.5 rounded border font-semibold ${badgeCls}`}>
                        {entry.level}
                      </span>
                      <span className="text-ink-500 font-mono">
                        {entry.timestamp ? new Date(entry.timestamp).toLocaleString() : '—'}
                      </span>
                      {entry.request_id && (
                        <span className="px-1.5 py-0.5 bg-ink-100 rounded font-mono text-navy-800">
                          req:{entry.request_id}
                        </span>
                      )}
                      {entry.user_id && (
                        <span className="px-1.5 py-0.5 bg-indigo-50 text-indigo-700 rounded font-mono">
                          uid:{entry.user_id}
                        </span>
                      )}
                      {entry.status_code != null && (
                        <span className="font-mono font-semibold text-navy-900">
                          [{entry.status_code}]
                        </span>
                      )}
                      {entry.duration_ms != null && (
                        <span className="text-ink-500 font-mono">{entry.duration_ms}ms</span>
                      )}
                      <span className="text-navy-900 font-medium truncate flex-1">
                        {entry.message}
                      </span>
                    </button>

                    {isExpanded && (
                      <pre className="mt-2 ml-5 p-3 bg-navy-900 text-ink-100 rounded-lg overflow-x-auto text-[11px] leading-relaxed">
                        {JSON.stringify(entry, null, 2)}
                      </pre>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
