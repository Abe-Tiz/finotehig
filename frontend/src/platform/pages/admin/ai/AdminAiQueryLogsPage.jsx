import { useAiQueryLogs } from '../../../../hooks/queries/useAdminQuery';
import { DataTable } from '../../../../shared/components/ui/DataTable';
import { Badge } from '../../../../shared/components/ui/Badge';

export default function AdminAiQueryLogsPage() {
  const { data, isLoading } = useAiQueryLogs({ limit: 50 });
  const rows = Array.isArray(data) ? data : data?.items || [];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-navy-900">AI Query Logs</h1>
      </div>

      <DataTable
        rows={rows}
        loading={isLoading}
        searchable
        searchPlaceholder="Search exact queries, modules, or sources…"
        // ✅ FIX: Search the new fields
        searchKeys={['question', 'module_key', 'answer_source', 'model']}
        columns={[
          {
            key: 'created_at',
            label: 'When',
            sortable: true,
            render: (r) => (
              <span className="text-ink-600 whitespace-nowrap text-xs">
                {new Date(r.created_at).toLocaleString()}
              </span>
            ),
          },
          { 
            // ✅ FIX: Use 'question' instead of 'query'
            key: 'question', 
            label: 'Exact Query', 
            className: 'max-w-[350px] truncate font-medium text-navy-900' 
          },
          { 
            key: 'module_key', 
            label: 'Module',
            render: (r) => (
              <Badge tone="default" className="bg-slate-100 text-slate-600 border-slate-200 capitalize">
                {r.module_key || 'ask'}
              </Badge>
            )
          },
          {
            key: 'answer_source',
            label: 'Source',
            render: (r) => {
              const isGeneral = r.answer_source === 'general';
              return (
                <Badge 
                  tone={isGeneral ? 'warning' : 'success'} 
                  className={isGeneral ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}
                >
                  {r.answer_source || 'documents'}
                </Badge>
              );
            },
          },
          { key: 'model', label: 'Model', className: 'text-xs text-ink-500' },
          {
            key: 'latency_ms',
            label: 'Latency',
            sortable: true,
            render: (r) => <span className="text-xs">{r.latency_ms || 0}ms</span>,
          },
        ]}
        // ✅ FIX: Mobile primary key uses the new field
        mobilePrimaryKey="question"
        initialSortKey="created_at"
        initialSortDir="desc"
      />
    </div>
  );
}