import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Users, Briefcase, Wallet, IdCard, ToggleLeft,
  Activity, Sparkles, Bell, TrendingUp, UserCheck,
  Shield, Banknote, Scale, AlertTriangle, Calendar,
  MessageSquare, FileCheck2, Star, RefreshCw, ArrowRight,
  ScrollText, RotateCcw,
} from 'lucide-react';

import { useDashboardAnalytics, useTraceLogsConfig } from '../../../hooks/queries/useAdminQuery';
import { usePaymentToggle } from '../../../hooks/queries/useSettingsQuery';
import { AmountDisplay } from '../../../shared/components/money/AmountDisplay';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { KpiCard } from './components/KpiCard';
import {
  ChartCard,
  RevenueAreaChart,
  UserGrowthBarChart,
  CaseStatusDonut,
  ActivityAreaChart,
} from '../../../shared/components/charts';
import { debug } from '../../../lib/debug';

const log = debug('admin-dashboard');

export default function AdminDashboard() {
  const { data: toggleData } = usePaymentToggle();
  const { data: traceCfg } = useTraceLogsConfig();
  const { data, isLoading, isError, error, refetch, isFetching } = useDashboardAnalytics();

  const isPilotMode = toggleData?.pilot_mode === true || toggleData?.global === false;

  useEffect(() => {
    log.info('mounted');
    return () => log.info('unmounted');
  }, []);

  useEffect(() => {
    if (data) log.info('analytics →', data.kpis);
    if (isError) log.err('analytics failed', error);
  }, [data, isError, error]);

  const k = data?.kpis || {};
  const recentLogs = data?.recent_audit_logs || [];

  const actionTotal =
    (k.pending_kyc || 0) +
    (k.pending_credentials || 0) +
    (k.pending_withdrawals_count || 0) +
    (k.pending_refunds_count || 0) +
    (k.disputed_escrows_count || 0) +
    (k.flagged_ratings || 0);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-navy-900">Executive Admin Console</h1>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-72" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-navy-900">Executive Admin Console</h1>
        <div className="card card-body text-sm text-navy-700">
          Failed to load analytics: {error?.message}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Executive Hero Header */}
      <div className="rounded-2xl bg-gradient-to-br from-navy-900 via-navy-800 to-navy-900 text-white p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-navy-200">
              <Scale size={14} /> Catchy Finote-hig · Legal Platform Command Center
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold mt-1">Executive Admin Dashboard</h1>
            <p className="text-xs text-navy-200 mt-1">
              Live platform telemetry, fiduciary custody, compliance queues &amp; system controls · Updated{' '}
              {k.updated_at ? new Date(k.updated_at).toLocaleTimeString() : '—'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/app/admin/payment-toggle"
              className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                isPilotMode
                  ? 'bg-brand-400/20 text-brand-200 border border-brand-300/40'
                  : 'bg-accent-400/20 text-accent-200 border border-accent-300/40'
              }`}
            >
              <ToggleLeft size={13} />
              Payments {isPilotMode ? 'OFF (Pilot Mode)' : 'ON (Live)'}
            </Link>

            <Link
              to="/app/admin/audit-logs"
              className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border ${
                traceCfg?.enabled
                  ? 'bg-sky-400/20 text-sky-100 border-sky-300/40'
                  : 'bg-white/10 text-navy-100 border-white/20'
              }`}
            >
              <Activity size={13} />
              Trace Logger {traceCfg?.enabled ? 'ON' : 'OFF'}
            </Link>
            <Link to="/app/admin/system-monitoring" className="px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 bg-white/10 text-navy-100 border border-white/20">
              <Activity size={13} /> System monitoring
            </Link>

            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              className="px-3 py-1.5 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/20 text-white inline-flex items-center gap-1.5"
            >
              <RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Operations & Compliance Inbox (Action Required) */}
      <div className="card">
        <div className="px-4 py-3 border-b border-ink-200 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className={actionTotal > 0 ? 'text-brand-800' : 'text-accent-700'} />
            <h2 className="font-semibold text-sm text-navy-900">
              Operations &amp; Compliance Inbox
            </h2>
          </div>
          <span className="text-xs text-ink-500">
            {actionTotal === 0 ? 'All queues clear' : `${actionTotal} items requiring review`}
          </span>
        </div>
        <div className="p-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <QueueTile to="/app/admin/kyc" label="KYC Reviews" count={k.pending_kyc || 0} icon={IdCard} tone="amber" />
          <QueueTile to="/app/credentials/queue" label="Bar Credentials" count={k.pending_credentials || 0} icon={FileCheck2} tone="blue" />
          <QueueTile to="/app/withdrawals" label="Payout Requests" count={k.pending_withdrawals_count || 0} icon={Banknote} tone="emerald" />
          <QueueTile to="/app/payments" label="Refund Requests" count={k.pending_refunds_count || 0} icon={RotateCcw} tone="violet" />
          <QueueTile to="/app/admin/treasury" label="Escrow Disputes" count={k.disputed_escrows_count || 0} icon={Scale} tone="rose" />
          <QueueTile to="/app/ratings/reports" label="Flagged Reviews" count={k.flagged_ratings || 0} icon={Star} tone="slate" />
        </div>
      </div>

      {/* Fiduciary & Revenue Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="card card-body">
          <div className="text-xs text-ink-500 uppercase tracking-wide">Gross Paid Revenue</div>
          <div className="text-xl font-bold text-navy-900 mt-1 tabular-nums">
            <AmountDisplay amountMinor={k.total_revenue_minor || 0} />
          </div>
          <div className="text-xs text-accent-700 mt-2 inline-flex items-center gap-1">
            <TrendingUp size={12} /> Immutable invoices
          </div>
        </div>

        <div className="card card-body">
          <div className="text-xs text-ink-500 uppercase tracking-wide">Outstanding Receivables</div>
          <div className="text-xl font-bold text-navy-900 mt-1 tabular-nums">
            <AmountDisplay amountMinor={k.outstanding_minor || 0} />
          </div>
          <div className="text-xs text-brand-800 mt-2">Issued / partial invoices</div>
        </div>

        <div className="card card-body">
          <div className="text-xs text-ink-500 uppercase tracking-wide">Platform Wallet Float</div>
          <div className="text-xl font-bold text-accent-700 mt-1 tabular-nums">
            <AmountDisplay amountMinor={k.wallet_float_minor || 0} />
          </div>
          <div className="text-xs text-ink-500 mt-2">{k.total_wallets || 0} customer &amp; lawyer wallets</div>
        </div>

        <div className="card card-body">
          <div className="text-xs text-ink-500 uppercase tracking-wide">Escrow Custody Held</div>
          <div className="text-xl font-bold text-navy-700 mt-1 tabular-nums">
            <AmountDisplay amountMinor={k.escrow_locked_minor || 0} />
          </div>
          <div className="text-xs text-ink-500 mt-2">{k.active_escrows_count || 0} active retainers</div>
        </div>

        <div className="card card-body">
          <div className="text-xs text-ink-500 uppercase tracking-wide">Pending Payouts</div>
          <div className="text-xl font-bold text-brand-700 mt-1 tabular-nums">
            <AmountDisplay amountMinor={k.pending_withdrawals_minor || 0} />
          </div>
          <div className="text-xs text-ink-500 mt-2">{k.pending_withdrawals_count || 0} awaiting approval</div>
        </div>
      </div>

      {/* People & Practice Throughput KPIs */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KpiCard icon={Users} label="Total Users" value={k.total_users} tone="brand" />
        <KpiCard icon={UserCheck} label="Verified Advocates" value={`${k.verified_lawyers || 0} / ${k.total_lawyers || 0}`} tone="success" />
        <KpiCard icon={Briefcase} label="Active / Total Cases" value={`${k.open_cases || 0} / ${k.total_cases || 0}`} tone="info" />
        <KpiCard icon={Sparkles} label="AI Queries (30d)" value={k.ai_queries_30d} tone="navy" />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KpiCard icon={Users} label="Customers" value={k.total_customers} tone="navy" />
        <KpiCard icon={Calendar} label="Appointments (Upcoming)" value={`${k.upcoming_appointments || 0} / ${k.total_appointments || 0}`} tone="brand" />
        <KpiCard icon={MessageSquare} label="Consultations (Active)" value={`${k.active_consultations || 0} / ${k.total_consultations || 0}`} tone="info" />
        <KpiCard icon={Shield} label="Encrypted Documents" value={k.total_documents} tone="success" />
      </div>

      {/* Wallet & Custody Health Console Summary */}
      <div className="card">
        <div className="p-4 border-b border-ink-200 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
              <Wallet size={18} />
            </div>
            <div>
              <h2 className="font-semibold text-navy-900">Wallet Custody &amp; Ledger Health</h2>
              <p className="text-xs text-ink-500">Real-time wallet distribution across customers and lawyers</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Link to="/app/admin/treasury" className="btn btn-ghost btn-sm">
              Treasury &amp; Escrow
            </Link>
            <Link to="/app/admin/wallets" className="btn btn-primary btn-sm">
              Manage All Wallets
            </Link>
          </div>
        </div>
        <div className="p-4 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-ink-50 border border-ink-100">
            <div className="text-xs text-ink-500 uppercase tracking-wide mb-1">Total Wallets</div>
            <div className="text-2xl font-bold text-navy-900 tabular-nums">{k.total_wallets || 0}</div>
            <div className="text-xs text-ink-500 mt-1">Provisioned platform accounts</div>
          </div>
          <div className="p-4 rounded-xl bg-accent-50/60 border border-accent-100">
            <div className="text-xs text-accent-700 uppercase tracking-wide mb-1">Active Wallets</div>
            <div className="text-2xl font-bold text-accent-700 tabular-nums">{k.active_wallets || 0}</div>
            <div className="text-xs text-accent-700/80 mt-1">Transacting normally</div>
          </div>
          <div className="p-4 rounded-xl bg-navy-50/60 border border-navy-100">
            <div className="text-xs text-navy-700 uppercase tracking-wide mb-1">Frozen Wallets</div>
            <div className="text-2xl font-bold text-navy-700 tabular-nums">{k.frozen_wallets || 0}</div>
            <div className="text-xs text-navy-700/80 mt-1">Held for compliance review</div>
          </div>
          <div className="p-4 rounded-xl bg-navy-50/60 border border-navy-100">
            <div className="text-xs text-navy-700 uppercase tracking-wide mb-1">Lifetime Settled</div>
            <div className="text-2xl font-bold text-navy-700 tabular-nums">
              <AmountDisplay amountMinor={k.lifetime_earnings_minor || 0} />
            </div>
            <div className="text-xs text-navy-700/80 mt-1">{k.paid_services_count || 0} paid service orders</div>
          </div>
        </div>
      </div>

      {/* Charts Row 1 — Revenue + User growth */}
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Revenue — Last 12 months" subtitle="Paid one-time invoices by month">
          <RevenueAreaChart data={data.revenue_by_month} />
        </ChartCard>

        <ChartCard title="User growth — Last 12 months" subtitle="New registrations per month">
          <UserGrowthBarChart data={data.users_by_month} />
        </ChartCard>
      </div>

      {/* Charts Row 2 — Activity + Case distribution */}
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <ChartCard title="Platform Engagement — Last 30 days" subtitle="Consultations and appointments created per day">
          <ActivityAreaChart data={data.activity_by_day} />
        </ChartCard>

        <ChartCard title="Case Lifecycle Distribution" subtitle="Open, in progress, on hold & closed">
          <CaseStatusDonut data={data.case_status} />
        </ChartCard>
      </div>

      {/* Bottom Operational Grid */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Top Advocates */}
        <div className="card">
          <div className="card-header flex items-center justify-between">
            <h3 className="font-semibold text-navy-900">Top Advocates by Revenue</h3>
            <Link to="/app/admin/users?user_type=lawyer" className="text-xs text-brand-700 hover:underline">
              View all
            </Link>
          </div>
          <div className="card-body">
            {!data.top_lawyers?.length ? (
              <p className="text-sm text-ink-500">No paid invoices yet.</p>
            ) : (
              <ul className="divide-y divide-ink-200">
                {data.top_lawyers.map((l, i) => (
                  <li key={l.user_id} className="py-3 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-brand-50 text-brand-700 flex items-center justify-center font-semibold text-sm">
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-navy-900 truncate">{l.full_name}</div>
                      <div className="text-xs text-ink-500 truncate">{l.email || l.user_id}</div>
                    </div>
                    <div className="text-sm font-semibold text-navy-900">
                      <AmountDisplay amountMinor={l.total_minor} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Recent Audit Trail */}
        <div className="card">
          <div className="card-header flex items-center justify-between">
            <h3 className="font-semibold text-navy-900 flex items-center gap-2">
              <ScrollText size={16} className="text-brand-700" />
              Recent Audit Events
            </h3>
            <Link to="/app/admin/audit-logs" className="text-xs text-brand-700 hover:underline">
              Open Console
            </Link>
          </div>
          <div className="divide-y divide-ink-100">
            {recentLogs.length === 0 ? (
              <p className="p-4 text-sm text-ink-500">No audit events recorded yet.</p>
            ) : (
              recentLogs.map((ev) => (
                <div key={ev._id} className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="chip chip-archived mr-1.5">{ev.module}</span>
                    <span className="font-medium text-navy-900">{ev.action}</span>
                    {ev.entity_type && <span className="text-ink-500"> · {ev.entity_type}</span>}
                  </div>
                  <span className="text-ink-500 whitespace-nowrap">
                    {ev.created_at ? new Date(ev.created_at).toLocaleTimeString() : '—'}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Admin Shortcuts */}
        <div className="card">
          <div className="card-header flex items-center justify-between">
            <h3 className="font-semibold text-navy-900">Administration Shortcuts</h3>
          </div>
          <div className="card-body grid grid-cols-2 gap-3">
            <Link to="/app/admin/wallets" className="card card-body hover:shadow-popover">
              <Wallet className="text-accent-700" size={18} />
              <div className="mt-2 font-medium text-navy-900 text-sm">All Wallets</div>
              <div className="text-xs text-ink-500">{k.total_wallets || 0} accounts</div>
            </Link>
            <Link to="/app/admin/payment-toggle" className="card card-body hover:shadow-popover">
              <ToggleLeft className="text-brand-700" size={18} />
              <div className="mt-2 font-medium text-navy-900 text-sm">Payment Toggle</div>
              <div className="text-xs text-ink-500">{isPilotMode ? 'Pilot OFF' : 'Live ON'}</div>
            </Link>
            <Link to="/app/admin/audit-logs" className="card card-body hover:shadow-popover">
              <Activity className="text-navy-500" size={18} />
              <div className="mt-2 font-medium text-navy-900 text-sm">Trace &amp; Audit</div>
              <div className="text-xs text-ink-500">Logs &amp; diagnostics</div>
            </Link>
            <Link to="/app/admin/notifications" className="card card-body hover:shadow-popover">
              <Bell className="text-brand-800" size={18} />
              <div className="mt-2 font-medium text-navy-900 text-sm">Notifications</div>
              <div className="text-xs text-ink-500">{k.notifications_today || 0} today</div>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function QueueTile({ to, label, count, icon: Icon, tone }) {
  const tones = {
    amber: 'bg-brand-50 text-brand-700 border-brand-200',
    blue: 'bg-navy-50 text-navy-700 border-navy-200',
    emerald: 'bg-accent-50 text-accent-700 border-accent-200',
    violet: 'bg-accent-50 text-accent-800 border-accent-200',
    rose: 'bg-navy-50 text-navy-700 border-navy-200',
    slate: 'bg-ink-50 text-ink-700 border-ink-200',
  };
  return (
    <Link
      to={to}
      className={`p-3 rounded-xl border transition-all hover:shadow-sm flex flex-col justify-between ${tones[tone] || tones.slate}`}
    >
      <div className="flex items-center justify-between">
        <Icon size={16} />
        <ArrowRight size={13} className="opacity-60" />
      </div>
      <div className="mt-2">
        <div className="text-xl font-bold tabular-nums">{count}</div>
        <div className="text-xs font-medium truncate">{label}</div>
      </div>
    </Link>
  );
}
