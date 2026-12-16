import { useMemo, useState } from 'react';
import { Activity, ArrowDownToLine, ArrowUpFromLine, RefreshCw, Server, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useSystemMonitoring } from '../../../hooks/queries/useAdminQuery';
import { Button } from '../../../shared/components/ui/Button';
import { Card } from '../../../shared/components/ui/Card';

const statusStyle = {
  healthy: 'text-emerald-700 bg-emerald-50',
  degraded: 'text-amber-700 bg-amber-50',
  unavailable: 'text-rose-700 bg-rose-50',
};

function formatBytes(value) {
  if (!Number.isFinite(value)) return 'Waiting for data';
  if (value < 1024) return `${value} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let amount = value / 1024;
  let unit = 0;
  while (amount >= 1024 && unit < units.length - 1) {
    amount /= 1024;
    unit += 1;
  }
  return `${amount.toFixed(1)} ${units[unit]}`;
}

function MetricCard({ label, value, hint, href }) {
  const content = (
    <div className="p-4">
      <p className="text-xs font-medium text-ink-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-navy-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-500">{hint}</p>}
    </div>
  );
  return (
    <Card>
      {href ? <a className="block rounded-xl transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-brand-500" href={href}>{content}</a> : content}
    </Card>
  );
}

function HostGauge({ label, value, note }) {
  const available = Number.isFinite(value);
  const color = !available ? 'bg-slate-300' : value >= 90 ? 'bg-rose-500' : value >= 75 ? 'bg-amber-500' : 'bg-emerald-500';
  return (
    <Card>
      <div className="p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-sm font-medium text-ink-600">{label}</h3>
          <span className="text-2xl font-semibold text-navy-900">{available ? `${value}%` : 'Collecting…'}</span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={available ? value : undefined}>
          <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${available ? Math.min(100, Math.max(0, value)) : 5}%` }} />
        </div>
        <p className="mt-2 text-xs text-ink-500">{note}</p>
      </div>
    </Card>
  );
}

export default function SystemMonitoringPage() {
  const [selectedMinute, setSelectedMinute] = useState(null);
  const [eventQuery, setEventQuery] = useState('');
  const query = useSystemMonitoring();
  const data = query.data || {};
  const totals = data.totals || {};
  const host = data.host || {};
  const events = useMemo(() => (data.events || []).slice().reverse().filter((event) => {
    const matchesTime = !selectedMinute || Math.floor(Date.parse(event.timestamp || '') / 60000) * 60000 === selectedMinute;
    const needle = eventQuery.trim().toLowerCase();
    const matchesText = !needle || [event.message, event.request_id, event.path, event.action]
      .some((value) => String(value || '').toLowerCase().includes(needle));
    return matchesTime && matchesText;
  }), [data.events, eventQuery, selectedMinute]);

  const requestRate = Number.isFinite(totals.requests_60m) ? (totals.requests_60m / 60).toFixed(1) : '—';
  const updatedAt = data.updated_at ? new Date(data.updated_at).toLocaleTimeString() : 'Waiting for first update';
  const chartData = data.series || [];

  return (
    <main className="space-y-6">
      <header id="overview" className="flex flex-wrap items-center justify-between gap-3 scroll-mt-20">
        <div className="flex items-center gap-3">
          <Activity className="text-brand-700" />
          <div>
            <h1 className="text-2xl font-bold text-navy-900">System monitoring</h1>
            <p className="text-sm text-ink-500">Refreshes every 15 seconds · Updated {updatedAt}</p>
          </div>
        </div>
        <Button variant="ghost" onClick={() => query.refetch()} disabled={query.isFetching}>
          <RefreshCw size={15} className={`mr-2 ${query.isFetching ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </header>

      <nav aria-label="Monitoring sections" className="sticky top-0 z-10 flex gap-2 overflow-x-auto rounded-xl border border-ink-100 bg-white/95 p-2 shadow-sm backdrop-blur">
        {[
          ['overview', 'Overview'],
          ['traffic', 'Traffic & latency'],
          ['host-health', 'Host health'],
          ['events', 'Events & traces'],
        ].map(([id, label]) => <a key={id} href={`#${id}`} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-ink-600 hover:bg-slate-100 hover:text-navy-900">{label}</a>)}
      </nav>

      {query.isError && <Card><div className="p-4 text-sm text-rose-700">Monitoring data could not be loaded. {query.error?.message}</div></Card>}
      {query.isLoading && <Card><div className="p-6 text-sm text-ink-500">Loading live system metrics…</div></Card>}

      <section aria-label="Request overview" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Requests · 60 min" value={totals.requests_60m ?? '—'} hint="Completed requests" href="#traffic" />
        <MetricCard label="Request rate" value={`${requestRate} / min`} hint="Last 60 minute average" href="#traffic" />
        <MetricCard label="5xx errors · 60 min" value={totals.errors_60m ?? '—'} hint="Click to investigate events" href="#events" />
        <MetricCard label="Error rate" value={Number.isFinite(totals.error_rate_60m) ? `${totals.error_rate_60m}%` : '—'} hint="5xx responses / requests" href="#events" />
      </section>

      <section aria-label="Service health" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Object.entries(data.services || {}).map(([name, status]) => (
          <Card key={name}><div className="flex items-center justify-between gap-3 p-4">
            <p className="flex items-center gap-2 text-sm capitalize text-ink-600"><Server size={15} />{name.replaceAll('_', ' ')}</p>
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusStyle[status] || statusStyle.unavailable}`}>{status || 'unknown'}</span>
          </div></Card>
        ))}
      </section>

      <section id="traffic" className="space-y-4 scroll-mt-20">
        <div>
          <h2 className="text-lg font-semibold text-navy-900">Traffic &amp; latency</h2>
          <p className="text-sm text-ink-500">Select a point on the chart to filter the events below to that minute.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <MetricCard label="P95 latency" value={Number.isFinite(data.latency_ms?.p95) ? `${data.latency_ms.p95} ms` : '—'} hint="95% of requests completed within this time" />
          <MetricCard label="P99 latency" value={Number.isFinite(data.latency_ms?.p99) ? `${data.latency_ms.p99} ms` : '—'} hint="99% of requests completed within this time" />
        </div>
        <Card>
          <div className="p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div><h3 className="font-semibold text-navy-900">Requests, server errors, and P95</h3><p className="text-xs text-ink-500">Per minute · P95 uses the right axis in milliseconds</p></div>
              {selectedMinute && <button type="button" onClick={() => setSelectedMinute(null)} className="text-sm font-medium text-brand-700 underline">Clear selected minute</button>}
            </div>
            <div className="h-80">
              {chartData.length ? <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} onClick={(point) => {
                  const stamp = Date.parse(point?.activePayload?.[0]?.payload?.time || '');
                  if (Number.isFinite(stamp)) setSelectedMinute(Math.floor(stamp / 60000) * 60000);
                }}>
                  <defs><linearGradient id="requestFill" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#0A2E50" stopOpacity={0.25} /><stop offset="95%" stopColor="#0A2E50" stopOpacity={0} /></linearGradient></defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="time" tickFormatter={(value) => new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} minTickGap={32} />
                  <YAxis yAxisId="requests" allowDecimals={false} />
                  <YAxis yAxisId="latency" orientation="right" />
                  <Tooltip labelFormatter={(value) => new Date(value).toLocaleString()} />
                  <Area yAxisId="requests" type="monotone" dataKey="requests" name="Requests" stroke="#0A2E50" fill="url(#requestFill)" />
                  <Line yAxisId="requests" type="monotone" dataKey="errors" name="5xx errors" stroke="#16314A" strokeWidth={2} dot={false} />
                  <Line yAxisId="latency" type="monotone" dataKey="p95_ms" name="P95 latency (ms)" stroke="#007D8A" strokeWidth={2} dot={false} />
                </AreaChart>
              </ResponsiveContainer> : <div className="flex h-full items-center justify-center text-sm text-ink-500">Waiting for request samples. Metrics appear as requests are handled.</div>}
            </div>
          </div>
        </Card>
      </section>

      <section id="host-health" className="space-y-4 scroll-mt-20">
        <div>
          <h2 className="text-lg font-semibold text-navy-900">Host health</h2>
          <p className="text-sm text-ink-500">CPU is sampled over time; allow one refresh interval for its first reading.</p>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <HostGauge label="CPU usage" value={host.cpu_percent} note="Host CPU utilization" />
          <HostGauge label="Memory usage" value={host.memory_percent} note="Host memory in use" />
          <HostGauge label="Disk usage" value={host.disk_percent} note="Root filesystem usage" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Network received" value={formatBytes(host.network_rx_bytes)} hint={<span className="inline-flex items-center gap-1"><ArrowDownToLine size={12} /> Total since boot</span>} />
          <MetricCard label="Network sent" value={formatBytes(host.network_tx_bytes)} hint={<span className="inline-flex items-center gap-1"><ArrowUpFromLine size={12} /> Total since boot</span>} />
          <MetricCard label="Process memory" value={Number.isFinite(host.process_rss_mb) ? `${host.process_rss_mb} MB` : 'Waiting for data'} hint="Backend resident memory" />
          <MetricCard label="Worker queue" value={host.queue_depth ?? 'Waiting for data'} hint="Pending Celery tasks" />
          <MetricCard label="Process threads" value={host.process_threads ?? 'Waiting for data'} hint="Backend process threads" />
          <MetricCard label="Process uptime" value={Number.isFinite(host.uptime_seconds) ? `${Math.floor(host.uptime_seconds / 3600)}h ${Math.floor((host.uptime_seconds % 3600) / 60)}m` : 'Waiting for data'} hint="Time since backend started" />
        </div>
      </section>

      <section id="events" className="space-y-3 scroll-mt-20">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-navy-900">Events &amp; traces</h2>
            <p className="text-sm text-ink-500">Filter by message, route, or trace ID, then open a trace to follow the request.</p>
          </div>
          <input aria-label="Search events" value={eventQuery} onChange={(event) => setEventQuery(event.target.value)} placeholder="Search events or trace IDs" className="input w-full sm:max-w-xs" />
        </div>
        {selectedMinute && <div className="flex items-center justify-between rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-800">Showing events at {new Date(selectedMinute).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}<button type="button" onClick={() => setSelectedMinute(null)} className="font-medium underline">Show all</button></div>}
        <Card>
          <div className="divide-y divide-ink-100 px-4">
            {events.map((event, index) => (
              <details key={`${event.timestamp}-${index}`} className="py-3 text-sm">
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2">
                  <span className={`rounded px-2 py-0.5 text-xs font-semibold ${event.level === 'CRITICAL' || event.level === 'ERROR' ? 'bg-rose-50 text-rose-700' : event.level === 'WARNING' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-700'}`}>{event.level || 'INFO'}</span>
                  <span className="text-xs text-ink-500">{event.timestamp ? new Date(event.timestamp).toLocaleString() : '—'}</span>
                  {event.method && <span className="font-mono text-xs">{event.method}</span>}
                  {event.status_code && <span className="font-mono text-xs">{event.status_code}</span>}
                  <span className="min-w-0 flex-1 truncate text-navy-900">{event.message || event.action || 'Operational event'}</span>
                  {event.request_id && <Link to={`/app/admin/audit-logs?tab=trace&request_id=${encodeURIComponent(event.request_id)}`} onClick={(e) => e.stopPropagation()} className="font-mono text-xs text-brand-700 underline">Open trace · {event.request_id.slice(0, 8)}</Link>}
                </summary>
                <pre className="mt-3 max-h-80 overflow-auto rounded bg-navy-900 p-3 text-xs text-white">{JSON.stringify(event, null, 2)}</pre>
              </details>
            ))}
            {!events.length && <p className="py-8 text-center text-sm text-ink-500"><ShieldAlert className="mx-auto mb-2" size={18} />No events match this time and search.</p>}
          </div>
        </Card>
      </section>
    </main>
  );
}
