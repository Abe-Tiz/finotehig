// src/platform/pages/dashboard/CustomerDashboard.jsx
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Briefcase, Calendar, MessageSquare, Wallet, Search, Video,
  Phone, FileText, ChevronRight, Plus, Sparkles, GraduationCap,
  Mic, PlayCircle, Clock, ArrowRight, Scale,
  Award, Receipt, Upload, Activity, PieChart as PieIcon, Flame, Download,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

// API & Hooks
import { listCases } from '../../../api/endpoints/cases';
import { listAppointments } from '../../../api/endpoints/appointments';
import { listConsultations } from '../../../api/endpoints/consultations';
import { listInvoices } from '../../../api/endpoints/invoices';
import { listDocuments, downloadDocument } from '../../../api/endpoints/documents';
import { getMyWallet } from '../../../api/endpoints/wallets';
import { getLoyaltyDashboard } from '../../../api/endpoints/loyalty';
import { useCustomerDashboardAnalytics } from '../../../hooks/queries/useCustomerDashboardQuery';
import { useAuthStore } from '../../../store/authStore';

// UI Components
import { Button } from '../../../shared/components/ui/Button';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { AmountDisplay } from '../../../shared/components/money/AmountDisplay';
import { STATUS_TONE, formatDateTime } from '../../../lib/appointments';

// Colorful Chart Components
import {
  PracticeActivityLineChart,
  ColorfulDonutCard,
  PracticeInsightsStrip,
} from './components/LawyerCharts';

/* ══════════════════════════════════════════════════════════════
 * Design tokens & helpers
 * ══════════════════════════════════════════════════════════════ */
const STATUS_COLORS = {
  open: '#3A5070', 'in progress': '#005C66', 'on hold': '#993B00',
  closed: '#16314A', archived: '#94A3B8', cancelled: '#16314A',
  scheduled: '#007D8A', confirmed: '#005C66', completed: '#16314A',
  rescheduled: '#993B00', 'no show': '#FF8733', no_show: '#FF8733', pending: '#993B00',
  requested: '#993B00', accepted: '#3A5070', declined: '#16314A',
  paid: '#005C66', issued: '#3A5070', 'partially paid': '#005C66',
  unpaid: '#16314A', overdue: '#16314A', draft: '#94A3B8', void: '#CBD5E1',
  unknown: '#94A3B8',
};

const STATUS_LABEL = {
  open: 'Open', 'in progress': 'In Progress', 'on hold': 'On Hold',
  closed: 'Closed', archived: 'Archived', unknown: 'Other',
  scheduled: 'Scheduled', confirmed: 'Confirmed', accepted: 'Accepted',
  completed: 'Completed', cancelled: 'Cancelled', 'no show': 'No Show',
  rescheduled: 'Rescheduled', pending: 'Pending', requested: 'Requested', declined: 'Declined',
  paid: 'Paid', issued: 'Issued', 'partially paid': 'Partial', unpaid: 'Unpaid',
  overdue: 'Overdue', draft: 'Draft', void: 'Void',
};

const STATUS_ORDER = {
  cases: ['open', 'in progress', 'on hold', 'closed', 'archived'],
  appointments: ['pending', 'confirmed', 'in progress', 'rescheduled', 'completed', 'cancelled', 'no show'],
};

const DOMAIN = {
  cases:   { border: 'border-t-navy-700', soft: 'bg-navy-50', text: 'text-navy-800' },
  time:    { border: 'border-t-accent-700', soft: 'bg-accent-50', text: 'text-accent-800' },
  comms:   { border: 'border-t-brand-500', soft: 'bg-brand-50', text: 'text-brand-800' },
  revenue: { border: 'border-t-ink-500', soft: 'bg-ink-100', text: 'text-ink-800' },
};

const TIER_STYLE = {
  bronze:   { ring: 'bg-brand-100 text-brand-700', bar: 'from-brand-400 to-brand-600', card: 'from-brand-50' },
  silver:   { ring: 'bg-ink-200 text-ink-700',   bar: 'from-ink-400 to-ink-600',   card: 'from-ink-100' },
  gold:     { ring: 'bg-brand-100 text-brand-700',   bar: 'from-brand-400 to-brand-600',   card: 'from-brand-50' },
  platinum: { ring: 'bg-navy-100 text-navy-700', bar: 'from-navy-400 to-navy-600', card: 'from-navy-50' },
  diamond:  { ring: 'bg-accent-100 text-accent-800',     bar: 'from-accent-400 to-accent-600',     card: 'from-accent-50' },
};
const DEFAULT_TIER_STYLE = { ring: 'bg-ink-100 text-ink-600', bar: 'from-ink-300 to-ink-500', card: 'from-ink-50' };

function normalizeKey(k) {
  return String(k || '').trim().toLowerCase().replace(/_/g, ' ');
}
const colorFor = (s) => STATUS_COLORS[normalizeKey(s)] || '#94A3B8';

function getApptTime(a) {
  return a?.scheduled_start || a?.scheduled_end || a?.created_at;
}

function unwrapList(res) {
  const body = res?.data ?? {};
  if (Array.isArray(body)) return body;
  if (Array.isArray(body.data)) return body.data;
  if (Array.isArray(body.data?.items)) return body.data.items;
  if (Array.isArray(body.items)) return body.items;
  return [];
}

function safeAsync(fn, fallback, label) {
  return async () => {
    try { return await fn(); }
    catch (e) { console.warn(`[customer-dashboard] ${label} failed`, e?.message); return fallback; }
  };
}

function countByStatus(items = [], field = 'status') {
  const out = {};
  items.forEach((it) => {
    const k = normalizeKey(it?.[field] || 'unknown');
    out[k] = (out[k] || 0) + 1;
  });
  return out;
}

function toDonut(breakMap, order) {
  const keys = Object.keys(breakMap);
  const ordered = [...order.filter((k) => keys.includes(k)), ...keys.filter((k) => !order.includes(k))];
  return ordered.filter((k) => (breakMap[k] || 0) > 0).map((k) => ({ status: k, count: breakMap[k] }));
}

function normalizeLoyalty(raw) {
  const root = raw?.data?.data ?? raw?.data ?? raw ?? {};
  const d = (root.profile && typeof root.profile === 'object') ? root.profile : root;
  const availableTiers = Array.isArray(root.available_tiers) ? root.available_tiers : [];

  const pointsRaw = d.points ?? d.total_points ?? d.points_balance ?? d.balance_points ?? d.available_points ?? null;
  const points = pointsRaw != null && !Number.isNaN(Number(pointsRaw)) ? Number(pointsRaw) : null;
  const tierScore = Number(d.total_tier_score ?? points ?? 0) || 0;

  const tierRaw = d.tier ?? d.current_tier ?? d.tier_name ?? d.level ?? null;
  const tier = typeof tierRaw === 'string'
    ? tierRaw
    : (tierRaw && typeof tierRaw === 'object' ? (tierRaw.name ?? tierRaw.label ?? tierRaw.title ?? null) : null);

  let nextTierRaw = d.next_tier ?? d.next_tier_name ?? d.next_level ?? null;
  if (!nextTierRaw && availableTiers.length > 0) {
    const sorted = [...availableTiers].filter((t) => t && t.min_score != null).sort((a, b) => Number(a.min_score) - Number(b.min_score));
    nextTierRaw = sorted.find((t) => Number(t.min_score) > tierScore) || null;
  }
  const nextTierName = typeof nextTierRaw === 'string'
    ? nextTierRaw
    : (nextTierRaw && typeof nextTierRaw === 'object' ? (nextTierRaw.name ?? nextTierRaw.label ?? nextTierRaw.title ?? null) : null);

  const progressObj = (d.progress && typeof d.progress === 'object') ? d.progress : {};
  const nextTierAtRaw = d.next_tier_at ?? d.next_threshold ?? progressObj.next_threshold ??
    (nextTierRaw && typeof nextTierRaw === 'object' ? (nextTierRaw.min_score ?? nextTierRaw.threshold ?? null) : null);
  const nextTierAt = nextTierAtRaw != null && !Number.isNaN(Number(nextTierAtRaw)) ? Number(nextTierAtRaw) : null;

  let progressPct = d.progress_percent ?? d.progress_pct ?? progressObj.percentage ?? null;
  progressPct = progressPct != null && !Number.isNaN(Number(progressPct)) ? Number(progressPct) : null;
  if (progressPct == null && nextTierAt != null && nextTierAt > 0) {
    progressPct = Math.min(Math.round((tierScore / nextTierAt) * 100), 100);
  }

  let pointsToNext = d.points_to_next ?? d.points_remaining ?? progressObj.points_needed ?? null;
  pointsToNext = pointsToNext != null && !Number.isNaN(Number(pointsToNext)) ? Number(pointsToNext) : null;
  if (pointsToNext == null && nextTierAt != null && nextTierAt > 0) {
    pointsToNext = Math.max(Math.round(nextTierAt - tierScore), 0);
  }

  return { points, tier, nextTierName, nextTierAt, pointsToNext, progressPct };
}

function formatBytes(bytes) {
  if (!bytes || Number.isNaN(Number(bytes))) return '';
  const kb = Number(bytes) / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

/* ══════════════════════════════════════════════════════════════
 * UI Primitives
 * ══════════════════════════════════════════════════════════════ */
const CARD = 'bg-white rounded-2xl border border-ink-200/80 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)]';
const CARD_P = `${CARD} p-6`;
const LABEL = 'text-[11px] font-bold text-ink-500 uppercase tracking-widest';
const CARD_TITLE = 'text-base font-semibold text-navy-900';

function StatusBadge({ status }) {
  const tone = STATUS_TONE[String(status || '').trim().toLowerCase()] || 'default';
  const toneClass = {
    warning: 'border-brand-200 bg-brand-50 text-brand-800',
    info: 'border-accent-200 bg-accent-50 text-accent-800',
    success: 'border-accent-200 bg-accent-50 text-accent-800',
    danger: 'border-navy-200 bg-navy-50 text-navy-800',
    default: 'border-ink-200 bg-ink-100 text-ink-700',
  }[tone] || 'border-ink-200 bg-ink-100 text-ink-700';

  return (
    <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${toneClass}`}>
      {String(status || 'Unknown').replace(/_/g, ' ')}
    </span>
  );
}

function SectionTitle({ icon: Icon, title, iconCls = 'text-navy-500', action }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <h2 className={`${CARD_TITLE} flex items-center gap-2`}>
        {Icon && <Icon size={16} className={iconCls} />}
        {title}
      </h2>
      {action}
    </div>
  );
}

function KpiTile({ label, value, icon: Icon, tone = 'cases', sub, to, badge }) {
  const d = DOMAIN[tone];
  const body = (
    <div className={`h-full rounded-2xl border border-t-4 border-ink-200 bg-white p-5 shadow-card transition-shadow hover:shadow-popover ${d.border}`}>
      <div className="flex items-start justify-between">
        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${d.soft} ${d.text}`}>
          <Icon size={20} strokeWidth={2} aria-hidden="true" />
        </div>
        {badge && (
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${d.soft} ${d.text}`}>
            {badge}
          </span>
        )}
      </div>
      <div className="mt-4">
        <div className={LABEL}>{label}</div>
        <div className="mt-1 text-2xl font-bold tracking-tight text-navy-900 tabular-nums">{value ?? '—'}</div>
        {sub && <div className="mt-1.5 text-sm text-ink-600">{sub}</div>}
      </div>
    </div>
  );
  return to ? <Link to={to} className="no-underline block h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">{body}</Link> : body;
}

function LoyaltyCard({ loyalty }) {
  const style = (loyalty.tier && TIER_STYLE[String(loyalty.tier).toLowerCase()]) || DEFAULT_TIER_STYLE;
  const hasProgress = loyalty.progressPct != null && loyalty.progressPct > 0;

  return (
    <div className={`${CARD_P} bg-gradient-to-br ${style.card} to-white`}>
      <SectionTitle icon={Award} iconCls="text-brand-800" title="Loyalty Rewards" />
      <div className="flex items-center justify-between mb-4">
        <div>
          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold capitalize ${style.ring}`}>
            <Award size={13} />
            {loyalty.tier ? `${loyalty.tier} Tier` : 'Member'}
          </span>
        </div>
        <div className="text-right">
          <div className={LABEL}>Points Balance</div>
          <div className="text-2xl font-extrabold text-ink-900 tabular-nums">
            {loyalty.points != null ? loyalty.points.toLocaleString() : '0'}
          </div>
        </div>
      </div>

      {loyalty.nextTierName && (
        <div>
          <div className="flex justify-between text-xs font-semibold text-ink-600 mb-1.5">
            <span>Progress to {loyalty.nextTierName}</span>
            <span>{loyalty.progressPct ?? 0}%</span>
          </div>
          <div className="h-2.5 w-full bg-ink-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full bg-gradient-to-r ${style.bar} transition-all duration-500`}
              style={{ width: `${hasProgress ? loyalty.progressPct : 4}%` }}
            />
          </div>
          {loyalty.pointsToNext != null && (
            <div className="text-[11px] text-ink-500 mt-1.5">
              {loyalty.pointsToNext.toLocaleString()} pts away from {loyalty.nextTierName}
            </div>
          )}
        </div>
      )}

      <Link to="/app/loyalty" className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-navy-600 hover:underline">
        View rewards & history <ArrowRight size={12} />
      </Link>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
 * Main Customer Dashboard
 * ══════════════════════════════════════════════════════════════ */
export default function CustomerDashboard() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const [nowMs] = useState(() => Date.now());

  useEffect(() => { window.scrollTo(0, 0); }, []);

  // Backend analytics (optional enrichment)
  const { data: analytics, isLoading: analyticsLoading } = useCustomerDashboardAnalytics();

  // Direct domain queries (100% real data, resilient fallbacks)
  const casesQ = useQuery({
    queryKey: ['customer-dash', 'cases'],
    queryFn: safeAsync(async () => unwrapList(await listCases({ page_size: 100 })), [], 'cases'),
    staleTime: 60_000,
  });

  const apptsQ = useQuery({
    queryKey: ['customer-dash', 'appointments'],
    queryFn: safeAsync(async () => unwrapList(await listAppointments({ page: 1, page_size: 100 })), [], 'appointments'),
    staleTime: 60_000,
  });

  const consultsQ = useQuery({
    queryKey: ['customer-dash', 'consultations'],
    queryFn: safeAsync(async () => unwrapList(await listConsultations({ page_size: 100 })), [], 'consultations'),
    staleTime: 60_000,
  });

  const invoicesQ = useQuery({
    queryKey: ['customer-dash', 'invoices'],
    queryFn: safeAsync(async () => unwrapList(await listInvoices({ page_size: 100 })), [], 'invoices'),
    staleTime: 60_000,
  });

  const docsQ = useQuery({
    queryKey: ['customer-dash', 'documents'],
    queryFn: safeAsync(async () => unwrapList(await listDocuments({ page_size: 20 })), [], 'documents'),
    staleTime: 60_000,
  });

  const walletQ = useQuery({
    queryKey: ['customer-dash', 'wallet'],
    queryFn: safeAsync(async () => {
      const r = await getMyWallet();
      return r?.data?.data ?? r?.data ?? null;
    }, null, 'wallet'),
    staleTime: 60_000,
  });

  const loyaltyQ = useQuery({
    queryKey: ['customer-dash', 'loyalty'],
    queryFn: safeAsync(async () => getLoyaltyDashboard(), null, 'loyalty'),
    staleTime: 60_000,
  });

  const caseList = useMemo(() => casesQ.data || [], [casesQ.data]);
  const apptList = useMemo(() => apptsQ.data || [], [apptsQ.data]);
  const consultList = useMemo(() => consultsQ.data || [], [consultsQ.data]);
  const invoiceList = useMemo(() => invoicesQ.data || [], [invoicesQ.data]);
  const docList = useMemo(() => docsQ.data || [], [docsQ.data]);
  const loyalty = useMemo(() => normalizeLoyalty(loyaltyQ.data), [loyaltyQ.data]);

  const activeCases = useMemo(
    () => caseList.filter((c) => ['open', 'in_progress', 'in progress', 'on_hold'].includes(normalizeKey(c.status))),
    [caseList]
  );

  const upcomingAppts = useMemo(() => {
    return apptList
      .filter((a) => {
        const t = getApptTime(a);
        const st = normalizeKey(a.status);
        return t && new Date(t).getTime() >= nowMs && ['pending', 'confirmed', 'in progress', 'rescheduled'].includes(st);
      })
      .sort((a, b) => new Date(getApptTime(a)) - new Date(getApptTime(b)));
  }, [apptList, nowMs]);

  const nextAppt = upcomingAppts[0] || analytics?.next_appointment || null;

  const activeConsults = useMemo(
    () => consultList.filter((c) => ['requested', 'pending', 'accepted', 'in progress'].includes(normalizeKey(c.status))),
    [consultList]
  );

  const unpaidInvoices = useMemo(
    () => invoiceList.filter((inv) => ['issued', 'unpaid', 'overdue', 'partially paid'].includes(normalizeKey(inv.status))),
    [invoiceList]
  );

  const liveWalletBalance = walletQ.data?.balance_minor ?? analytics?.stats?.wallet_balance_minor ?? 0;
  const liveEscrowLocked = walletQ.data?.escrow_locked_minor ?? 0;

  // Build 30-day activity series from real appointments + consultations
  const activity30Days = useMemo(() => {
    const days = [];
    const map = {};
    for (let i = 29; i >= 0; i -= 1) {
      const dt = new Date(nowMs - i * 86_400_000);
      const iso = dt.toISOString().slice(0, 10);
      const row = { date: iso, label: dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), appointments: 0, consultations: 0 };
      days.push(row);
      map[iso] = row;
    }
    apptList.forEach((a) => {
      const t = getApptTime(a);
      if (!t) return;
      const iso = new Date(t).toISOString().slice(0, 10);
      if (map[iso]) map[iso].appointments += 1;
    });
    consultList.forEach((c) => {
      const t = c.created_at || c.scheduled_at;
      if (!t) return;
      const iso = new Date(t).toISOString().slice(0, 10);
      if (map[iso]) map[iso].consultations += 1;
    });
    return days;
  }, [apptList, consultList, nowMs]);

  const caseDonut = useMemo(
    () => toDonut(countByStatus(caseList, 'status'), STATUS_ORDER.cases),
    [caseList]
  );

  const apptDonut = useMemo(
    () => toDonut(countByStatus(apptList, 'status'), STATUS_ORDER.appointments),
    [apptList]
  );

  const insights = useMemo(() => {
    const list = [];
    if (upcomingAppts.length > 0) {
      list.push({
        tone: 'emerald',
        title: `${upcomingAppts.length} upcoming appointment${upcomingAppts.length > 1 ? 's' : ''}`,
        detail: nextAppt ? `Next session ${formatDateTime(getApptTime(nextAppt))}` : 'Check your schedule',
      });
    }
    if (unpaidInvoices.length > 0) {
      list.push({
        tone: 'amber',
        title: `${unpaidInvoices.length} pending invoice${unpaidInvoices.length > 1 ? 's' : ''}`,
        detail: 'Review and settle outstanding billing',
      });
    }
    if (activeCases.length > 0) {
      list.push({
        tone: 'blue',
        title: `${activeCases.length} active legal case${activeCases.length > 1 ? 's' : ''}`,
        detail: 'Track milestones and lawyer updates',
      });
    }
    if (docList.length > 0) {
      list.push({
        tone: 'violet',
        title: `${docList.length} document${docList.length > 1 ? 's' : ''} in vault`,
        detail: 'Securely stored and ready to share',
      });
    }
    return list;
  }, [upcomingAppts.length, nextAppt, unpaidInvoices.length, activeCases.length, docList.length]);

  const isLoading = analyticsLoading && casesQ.isLoading && apptsQ.isLoading;

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1600px] space-y-6 p-4 sm:p-6 lg:p-8">
        <Skeleton className="h-32 w-full rounded-3xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-80 lg:col-span-2 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      </div>
    );
  }

  const firstName = user?.full_name?.split(' ')[0] || 'Client';

  return (
    <div className="-m-4 mx-auto min-h-screen max-w-[1600px] space-y-6 bg-ink-50/90 p-4 sm:-m-6 sm:p-6 lg:p-8">

      {/* 1. Customer hero */}
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-navy-900 via-accent-900 to-navy-900 p-6 text-white shadow-lg shadow-navy-500/15 sm:p-7">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-14 -left-10 h-44 w-44 rounded-full bg-brand-400/20 blur-2xl" />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-navy-50 backdrop-blur-sm">
              <Sparkles size={13} aria-hidden="true" /> Customer Dashboard
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Good day, {firstName} 👋
            </h1>
            <p className="mt-1 text-sm font-medium leading-relaxed text-navy-100/90">
              Keep up with your cases, appointments, consultations, and legal documents.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link to="/app/appointments/book" className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-navy-900">
              <Plus size={16} aria-hidden="true" /> Book appointment
            </Link>
            <Link to="/app/consultations/new" className="inline-flex items-center gap-1.5 rounded-xl bg-accent-500 px-4 py-2.5 text-sm font-bold text-navy-900 transition-colors hover:bg-accent-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-navy-900">
              <MessageSquare size={16} aria-hidden="true" /> New consultation
            </Link>
            <Link to="/app/lawyers" className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-navy-900">
              <Search size={16} aria-hidden="true" /> Find a lawyer
            </Link>
          </div>
        </div>
      </header>

      {/* 2. Overview */}
      <section aria-label="Account overview" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiTile
          tone="cases"
          label="Active Cases"
          value={activeCases.length}
          icon={Briefcase}
          sub={`${caseList.length} total cases`}
          badge={activeCases.length > 0 ? 'Active' : null}
          to="/app/cases"
        />
        <KpiTile
          tone="time"
          label="Upcoming Appointments"
          value={upcomingAppts.length}
          icon={Calendar}
          sub={`${apptList.length} total booked`}
          badge={upcomingAppts.length > 0 ? 'Scheduled' : null}
          to="/app/appointments"
        />
        <KpiTile
          tone="comms"
          label="Active Consultations"
          value={activeConsults.length}
          icon={MessageSquare}
          sub={`${consultList.length} total sessions`}
          badge={activeConsults.length > 0 ? 'Live' : null}
          to="/app/consultations"
        />
        <KpiTile
          tone="revenue"
          label="Wallet & Escrow"
          value={<AmountDisplay amountMinor={liveWalletBalance + liveEscrowLocked} />}
          icon={Wallet}
          sub={unpaidInvoices.length > 0 ? `${unpaidInvoices.length} unpaid invoice(s)` : 'All invoices settled'}
          to="/app/wallet"
        />
      </section>

      {/* 3. Insights Strip (only renders when there is real data) */}
      {insights.length > 0 && <PracticeInsightsStrip insights={insights} />}

      {/* 4. Shortcuts */}
      <section aria-labelledby="customer-shortcuts-title">
        <h2 id="customer-shortcuts-title" className="mb-3 text-lg font-bold text-navy-900">Shortcuts</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: 'Book Appointment', desc: 'Schedule a lawyer', icon: Calendar, grad: 'from-accent-700 to-accent-800', to: '/app/appointments/book' },
            { label: 'Start Consultation', desc: 'Chat, voice or video', icon: Video, grad: 'from-accent-700 to-accent-800', to: '/app/consultations/new' },
            { label: 'Browse Lawyers', desc: 'Verified specialists', icon: Search, grad: 'from-navy-700 to-navy-800', to: '/app/lawyers' },
            { label: 'Upload Document', desc: 'Add to legal vault', icon: Upload, grad: 'from-brand-700 to-brand-800', to: '/app/documents' },
          ].map((q) => (
            <Link
              key={q.label}
              to={q.to}
              className="flex items-center gap-3.5 rounded-2xl border border-ink-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-popover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
            >
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${q.grad} text-white`}>
                <q.icon size={18} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-ink-900">{q.label}</div>
                <div className="truncate text-sm text-ink-600">{q.desc}</div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 5. Charts Row */}
      <section aria-label="Activity and case charts" className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <PracticeActivityLineChart
            data={activity30Days}
            title="30-Day Legal Activity"
            subtitle="Appointments & consultations over the last 30 days"
          />
        </div>
        <ColorfulDonutCard
          title="Case Breakdown"
          icon={PieIcon}
          data={caseDonut}
          colorFor={colorFor}
          labelFor={(k) => STATUS_LABEL[k] || k}
          emptyText="No cases recorded yet"
        />
      </section>

      {/* 6. Main Operational Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 cols: Upcoming Appointments & Active Cases */}
        <div className="lg:col-span-2 space-y-6">
          {/* Upcoming Appointments */}
          <div className={CARD}>
            <div className="p-5 border-b border-ink-100 flex items-center justify-between">
              <h2 className={`${CARD_TITLE} flex items-center gap-2`}>
                <Calendar size={16} className="text-accent-700" />
                Upcoming Appointments
              </h2>
              <Link to="/app/appointments" className="inline-flex items-center gap-1 rounded text-sm font-semibold text-navy-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                View All <ChevronRight size={13} />
              </Link>
            </div>
            <div className="divide-y divide-ink-100">
              {upcomingAppts.slice(0, 5).map((a) => {
                const apptId = a._id || a.id;
                const lawyer = a.lawyer_name || a.lawyer?.full_name || 'Assigned Lawyer';
                const mode = a.appointment_type || a.mode || 'remote';
                return (
                  <Link
                    key={apptId}
                    to={`/app/appointments/${apptId}`}
                    className="flex items-center justify-between gap-4 p-4 transition-colors hover:bg-ink-50/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 sm:p-5"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-accent-50 text-accent-700 flex items-center justify-center shrink-0">
                        {mode === 'remote' || mode === 'video' ? <Video size={18} /> : <Calendar size={18} />}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-ink-900 text-sm truncate">{lawyer}</div>
                        <div className="text-xs text-ink-500 mt-0.5 flex items-center gap-1.5">
                          <Clock size={12} /> {formatDateTime(getApptTime(a))}
                        </div>
                      </div>
                    </div>
                    <StatusBadge status={a.status} />
                  </Link>
                );
              })}
              {upcomingAppts.length === 0 && (
                <div className="p-8 text-center">
                  <p className="text-sm text-ink-500 mb-3">No upcoming appointments scheduled.</p>
                  <Button variant="ghost" onClick={() => navigate('/app/appointments/book')} className="border border-ink-200">
                    Book an Appointment
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Active Cases */}
          <div className={CARD}>
            <div className="p-5 border-b border-ink-100 flex items-center justify-between">
              <h2 className={`${CARD_TITLE} flex items-center gap-2`}>
                <Briefcase size={16} className="text-navy-500" />
                Recent Cases
              </h2>
              <Link to="/app/cases" className="inline-flex items-center gap-1 rounded text-sm font-semibold text-navy-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                View All <ChevronRight size={13} />
              </Link>
            </div>
            <div className="divide-y divide-ink-100">
              {caseList.slice(0, 5).map((c) => {
                const cid = c._id || c.id;
                return (
                  <Link
                    key={cid}
                    to={`/app/cases/${cid}`}
                    className="flex items-center justify-between gap-4 p-4 transition-colors hover:bg-ink-50/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 sm:p-5"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-navy-50 text-navy-600 flex items-center justify-center shrink-0">
                        <Briefcase size={18} />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-ink-900 text-sm truncate">{c.title || 'Legal Case'}</div>
                        <div className="text-xs text-ink-500 mt-0.5 truncate">
                          {c.case_number || 'Case'}{c.lawyer_name ? ` · with ${c.lawyer_name}` : ''}
                        </div>
                      </div>
                    </div>
                    <StatusBadge status={c.status} />
                  </Link>
                );
              })}
              {caseList.length === 0 && (
                <div className="p-8 text-center">
                  <p className="mb-3 text-sm text-ink-600">No cases yet. Start with a consultation to discuss your legal needs.</p>
                  <Button variant="ghost" onClick={() => navigate('/app/consultations/new')} className="border border-ink-200">
                    Start a consultation
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right col: Appointment Status Donut, Recent Docs, Loyalty */}
        <div className="space-y-6">
          <ColorfulDonutCard
            title="Appointment Status"
            icon={Activity}
            data={apptDonut}
            colorFor={colorFor}
            labelFor={(k) => STATUS_LABEL[k] || k}
            emptyText="No appointments yet"
          />

          {/* Recent Documents */}
          <div className={CARD}>
            <div className="p-5 border-b border-ink-100 flex items-center justify-between">
              <h2 className={`${CARD_TITLE} flex items-center gap-2`}>
                <FileText size={16} className="text-brand-800" />
                Recent Documents
              </h2>
              <Link to="/app/documents" className="inline-flex items-center gap-1 rounded text-sm font-semibold text-navy-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                Vault <ChevronRight size={13} />
              </Link>
            </div>
            <div className="divide-y divide-ink-100">
              {docList.slice(0, 5).map((doc) => {
                const did = doc._id || doc.id;
                const name = doc.original_filename || doc.title || doc.filename || 'Document';
                return (
                  <button
                    type="button"
                    key={did}
                    onClick={() => downloadDocument(did, name)}
                    aria-label={`Download ${name}`}
                    className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-800 flex items-center justify-center shrink-0">
                        <FileText size={15} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-ink-800 truncate">{name}</div>
                        <div className="text-[11px] text-ink-500">
                          {formatBytes(doc.file_size)}{doc.file_size && doc.created_at ? ' · ' : ''}
                          {doc.created_at ? new Date(doc.created_at).toLocaleDateString() : ''}
                        </div>
                      </div>
                    </div>
                    <Download size={16} aria-hidden="true" className="shrink-0 text-navy-700" />
                  </button>
                );
              })}
              {docList.length === 0 && (
                <div className="p-6 text-center text-xs text-ink-500">No documents uploaded yet.</div>
              )}
            </div>
          </div>

          <LoyaltyCard loyalty={loyalty} />
        </div>
      </div>

      {/* 7. Next Appointment Spotlight Banner */}
      {nextAppt && (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-ink-900 via-navy-950 to-ink-900 p-6 sm:p-8 text-white shadow-lg">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent-500/20 text-accent-300 text-xs font-bold">
                <Flame size={13} /> Next Scheduled Session
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold">
                {nextAppt.lawyer_name || nextAppt.lawyer?.full_name || 'Assigned Lawyer'}
              </h2>
              <div className="flex flex-wrap items-center gap-4 text-sm text-ink-300">
                <span className="inline-flex items-center gap-1.5">
                  <Clock size={15} className="text-navy-400" />
                  {formatDateTime(getApptTime(nextAppt))}
                </span>
                <span className="inline-flex items-center gap-1.5 capitalize">
                  {(nextAppt.appointment_type || nextAppt.mode) === 'remote' ? <Video size={15} className="text-accent-400" /> : <Phone size={15} className="text-accent-400" />}
                  {String(nextAppt.appointment_type || nextAppt.mode || 'remote').replace(/_/g, ' ')}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Button
                onClick={() => navigate(`/app/appointments/${nextAppt._id || nextAppt.id}`)}
                className="px-6 font-semibold shadow-sm"
              >
                View / Join Session <ArrowRight size={16} className="ml-2" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 8. Explore Platform */}
      <section aria-labelledby="explore-platform-title">
        <h2 id="explore-platform-title" className="mb-4 flex items-center gap-2 text-lg font-bold text-navy-900">
          <Receipt size={18} className="text-navy-500" /> Explore Platform
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { title: 'CLE Courses', sub: 'Legal education', icon: GraduationCap, bg: 'bg-accent-50 text-accent-700', border: 'hover:border-accent-300', to: '/app/courses' },
            { title: 'Events', sub: 'Upcoming webinars', icon: Mic, bg: 'bg-navy-50 text-navy-700', border: 'hover:border-navy-300', to: '/app/events' },
            { title: 'Legal Services', sub: 'Request packages', icon: Scale, bg: 'bg-brand-50 text-brand-800', border: 'hover:border-brand-300', to: '/app/service-offerings' },
            { title: 'Media Hub', sub: 'Podcasts & videos', icon: PlayCircle, bg: 'bg-navy-50 text-navy-600', border: 'hover:border-navy-300', to: '/app/media' },
          ].map((item) => (
            <Link
              key={item.title}
              to={item.to}
              className={`flex items-center justify-between rounded-2xl border border-ink-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-popover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ${item.border}`}
            >
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl ${item.bg} flex items-center justify-center`}>
                  <item.icon size={20} aria-hidden="true" />
                </div>
                <div>
                  <div className="text-sm font-bold text-ink-900">{item.title}</div>
                  <div className="text-xs text-ink-500">{item.sub}</div>
                </div>
              </div>
              <ChevronRight size={16} className="text-ink-500" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
