// src/platform/pages/dashboard/LawyerDashboard.jsx
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Briefcase, Calendar, Receipt, Wallet, ShieldCheck, ShieldAlert,
  ArrowRight, Check, MessageSquare, FileText, TrendingUp, Clock,
  ChevronRight, Activity, Video, GraduationCap, Mic, PlayCircle,
  Scale, Sparkles, Target, ArrowUpRight,
  Star, Award, Phone,
  CheckCircle2, Plus, Flame, PieChart as PieIcon,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

// API & Hooks
import { listCases }           from '../../../api/endpoints/cases';
import { listAppointments }    from '../../../api/endpoints/appointments';
import { listInvoices }        from '../../../api/endpoints/invoices';
import { getMyWallet }         from '../../../api/endpoints/wallets';
import { getLoyaltyDashboard } from '../../../api/endpoints/loyalty';
import { listDocuments }       from '../../../api/endpoints/documents';
import { listConsultations }   from '../../../api/endpoints/consultations';
import { listCourses }         from '../../../api/endpoints/courses';
import { listEvents }          from '../../../api/endpoints/events';
import { listOfferings }       from '../../../api/endpoints/serviceOfferings';
import { listMedia }           from '../../../api/endpoints/media';
import { getLawyerRatings }    from '../../../api/endpoints/ratings';

import { useMyLawyerProfile }  from '../../../hooks/queries/useLawyersQuery';
import { useMyCredentials }    from '../../../hooks/queries/useCredentialsQuery';
import { useMe }               from '../../../hooks/queries/useUsersQuery';
import { useLawyerDashboardAnalytics } from '../../../hooks/queries/useLawyerDashboardQuery';
import { useMyVerificationStatus } from '../../../hooks/queries/useLawyerProfileQuery';

import { useAuthStore }        from '../../../store/authStore';

// UI Components
import { Skeleton }            from '../../../shared/components/ui/Skeleton';
import { ProgressRing }        from '../../../shared/components/ui/ProgressRing';
import { Badge }               from '../../../shared/components/ui/Badge';
import { Button }              from '../../../shared/components/ui/Button';
import { AmountDisplay }       from '../../../shared/components/money/AmountDisplay';
import { formatDate, STATUS_TONE, formatDateTime } from '../../../lib/appointments';

// Colorful Chart Components
import {
  RevenueAnalyticsChart,
  PracticeActivityLineChart,
  MonthlyWorkloadBarChart,
  ColorfulDonutCard,
  PracticeRadarChart,
  PracticePipelineCard,
  PracticeInsightsStrip,
} from './components/LawyerCharts';

import { debug } from '../../../lib/debug';
const log = debug('lawyer-dashboard');

/* ══════════════════════════════════════════════════════════════
 * Design tokens & vibrant palettes
 * ══════════════════════════════════════════════════════════════ */
const STATUS_COLORS = {
  open: '#3A5070', 'in progress': '#005C66', 'on hold': '#993B00',
  closed: '#16314A', archived: '#94A3B8', cancelled: '#16314A',
  scheduled: '#007D8A', confirmed: '#005C66', completed: '#16314A',
  rescheduled: '#993B00', 'no show': '#FF8733', no_show: '#FF8733', pending: '#993B00',
  requested: '#993B00', accepted: '#3A5070', declined: '#16314A',
  paid: '#005C66', issued: '#3A5070', 'partially paid': '#005C66',
  unpaid: '#16314A', void: '#CBD5E1', refunded: '#007D8A', overdue: '#16314A', draft: '#94A3B8',
  unknown: '#94A3B8',
};
const colorFor = (s) => STATUS_COLORS[normalizeKey(s)] || '#94A3B8';

const CONSULT_MODE_COLORS = {
  video: '#3A5070',
  audio: '#005C66',
  voice: '#005C66',
  phone: '#005C66',
  chat: '#005C66',
  message: '#005C66',
  'in person': '#993B00',
  in_person: '#993B00',
};
const CONSULT_MODE_LABEL = {
  video: 'Video Call', audio: 'Audio Call', voice: 'Voice Call', phone: 'Phone Call',
  chat: 'Live Chat', message: 'Live Chat', in_person: 'In-Person', 'in person': 'In-Person',
};
const modeColor = (k) => CONSULT_MODE_COLORS[normalizeKey(k)] || '#16314A';
const modeLabel = (k) => CONSULT_MODE_LABEL[normalizeKey(k)] || STATUS_LABEL[normalizeKey(k)] || k;

const STATUS_ORDER = {
  cases: ['open', 'in progress', 'on hold', 'closed', 'archived'],
  appointments: ['scheduled', 'confirmed', 'accepted', 'rescheduled', 'completed', 'cancelled', 'no show', 'pending'],
  consultations: ['pending', 'requested', 'accepted', 'in progress', 'completed', 'cancelled', 'declined'],
  invoices: ['paid', 'issued', 'partially paid', 'unpaid', 'overdue', 'refunded', 'draft', 'void'],
};

const STATUS_LABEL = {
  open: 'Open', 'in progress': 'Active', 'on hold': 'On Hold',
  closed: 'Closed', archived: 'Archived', unknown: 'Other',
  scheduled: 'Scheduled', confirmed: 'Confirmed', accepted: 'Accepted',
  completed: 'Completed', cancelled: 'Cancelled', 'no show': 'No Show',
  rescheduled: 'Rescheduled', pending: 'Pending', requested: 'Requested', declined: 'Declined',
  paid: 'Paid', issued: 'Issued', 'partially paid': 'Partial', unpaid: 'Unpaid',
  overdue: 'Overdue', refunded: 'Refunded', draft: 'Draft', void: 'Void',
};

const DOMAIN = {
  cases:   { grad: 'from-navy-700 to-navy-800',   ring: 'ring-navy-100',    soft: 'bg-navy-50',    text: 'text-navy-600',    bgTint: 'from-navy-50/70 via-white to-white' },
  revenue: { grad: 'from-brand-700 to-brand-800',  ring: 'ring-brand-100',   soft: 'bg-brand-50',   text: 'text-brand-800',   bgTint: 'from-brand-50/80 via-white to-white' },
  time:    { grad: 'from-accent-700 to-accent-800',  ring: 'ring-accent-100', soft: 'bg-accent-50', text: 'text-accent-700', bgTint: 'from-accent-50/70 via-white to-white' },
  comms:   { grad: 'from-accent-700 to-accent-800', ring: 'ring-accent-100',  soft: 'bg-accent-50',  text: 'text-accent-800',  bgTint: 'from-accent-50/70 via-white to-white' },
  danger:  { grad: 'from-navy-700 to-navy-800',     ring: 'ring-navy-100',    soft: 'bg-navy-50',    text: 'text-navy-700',    bgTint: 'from-navy-50/70 via-white to-white' },
};

/* ══════════════════════════════════════════════════════════════
 * Loyalty & Ratings Normalizers (100% API-driven)
 * ══════════════════════════════════════════════════════════════ */
const TIER_STYLE = {
  bronze:   { ring: 'bg-brand-100 text-brand-700', bar: 'from-brand-400 to-brand-600', card: 'from-brand-50'  },
  silver:   { ring: 'bg-ink-200 text-ink-700',   bar: 'from-ink-400 to-ink-600',   card: 'from-ink-100'  },
  gold:     { ring: 'bg-brand-100 text-brand-700',   bar: 'from-brand-400 to-brand-600',   card: 'from-brand-50'   },
  platinum: { ring: 'bg-navy-100 text-navy-700', bar: 'from-navy-400 to-navy-600', card: 'from-navy-50'  },
  diamond:  { ring: 'bg-accent-100 text-accent-800',     bar: 'from-accent-400 to-accent-600',     card: 'from-accent-50'    },
};
const DEFAULT_TIER_STYLE = {
  ring: 'bg-ink-100 text-ink-600',
  bar:  'from-ink-300 to-ink-500',
  card: 'from-ink-50',
};
const styleForTier = (tier) =>
  (tier && TIER_STYLE[String(tier).toLowerCase()]) || DEFAULT_TIER_STYLE;

function normalizeLoyalty(raw) {
  const root = raw?.data?.data ?? raw?.data ?? raw ?? {};
  const d = (root.profile && typeof root.profile === 'object') ? root.profile : root;
  const availableTiers = Array.isArray(root.available_tiers) ? root.available_tiers : [];

  const pointsRaw =
    d.points ?? d.total_points ?? d.points_balance ?? d.balance_points ??
    d.available_points ?? d.current_points ?? d.earned_points ??
    d.lifetime_points ?? d.points_earned ?? null;
  const points = pointsRaw != null && !Number.isNaN(Number(pointsRaw)) ? Number(pointsRaw) : null;

  const tierScoreRaw = d.total_tier_score ?? points;
  const tierScore = tierScoreRaw != null && !Number.isNaN(Number(tierScoreRaw)) ? Number(tierScoreRaw) : 0;

  const tierRaw =
    d.tier ?? d.current_tier ?? d.tier_name ?? d.tier_label ??
    d.level ?? d.membership_tier ?? d.current_level ?? null;
  const tier =
    typeof tierRaw === 'string' ? tierRaw :
    (tierRaw && typeof tierRaw === 'object'
      ? (tierRaw.name ?? tierRaw.label ?? tierRaw.title ?? tierRaw.code ?? null)
      : null);

  let nextTierRaw =
    d.next_tier ?? d.next_tier_name ?? d.next_level ??
    d.next_tier_info ?? d.next_membership_tier ?? null;

  if (!nextTierRaw && availableTiers.length > 0) {
    const sorted = [...availableTiers]
      .filter((t) => t && t.min_score != null)
      .sort((a, b) => Number(a.min_score) - Number(b.min_score));
    nextTierRaw = sorted.find((t) => Number(t.min_score) > tierScore) || null;
  }

  const nextTierName =
    typeof nextTierRaw === 'string' ? nextTierRaw :
    (nextTierRaw && typeof nextTierRaw === 'object'
      ? (nextTierRaw.name ?? nextTierRaw.label ?? nextTierRaw.title ?? nextTierRaw.code ?? null)
      : null);

  const progressObj = (d.progress && typeof d.progress === 'object') ? d.progress : {};
  const tierProgressObj = (d.tier_progress && typeof d.tier_progress === 'object') ? d.tier_progress : {};

  const nextTierAtRaw =
    d.next_tier_at ?? d.next_threshold ?? d.next_tier_threshold ??
    d.next_tier_points ?? d.tier_threshold ?? d.threshold ??
    progressObj.next_threshold ?? progressObj.tier_threshold ??
    tierProgressObj.next_threshold ??
    (nextTierRaw && typeof nextTierRaw === 'object'
      ? (nextTierRaw.min_score ?? nextTierRaw.threshold ?? nextTierRaw.points ?? nextTierRaw.min_points ?? nextTierRaw.required_points ?? null)
      : null);
  const nextTierAt = nextTierAtRaw != null && !Number.isNaN(Number(nextTierAtRaw)) ? Number(nextTierAtRaw) : null;

  const progressPctRaw =
    d.progress_percent ?? d.progress_pct ?? d.tier_progress_percent ??
    progressObj.percentage ?? progressObj.percent ?? progressObj.pct ??
    tierProgressObj.percentage ?? tierProgressObj.percent ??
    (typeof d.progress === 'number' ? d.progress : null);
  let progressPct = progressPctRaw != null && !Number.isNaN(Number(progressPctRaw)) ? Number(progressPctRaw) : null;

  const pointsToNextRaw =
    d.points_to_next ?? d.points_to_next_tier ?? d.points_remaining ??
    d.remaining_points ?? d.points_needed ??
    progressObj.points_needed ?? progressObj.remaining ?? progressObj.points_to_next ??
    tierProgressObj.points_needed ?? tierProgressObj.remaining ?? null;
  let pointsToNext = pointsToNextRaw != null && !Number.isNaN(Number(pointsToNextRaw)) ? Number(pointsToNextRaw) : null;

  if (progressPct == null && nextTierAt != null && nextTierAt > 0) {
    progressPct = Math.min(Math.round((tierScore / nextTierAt) * 100), 100);
  }
  if (pointsToNext == null && nextTierAt != null && nextTierAt > 0) {
    pointsToNext = Math.max(Math.round(nextTierAt - tierScore), 0);
  }

  const hasAny =
    tier != null || points != null || nextTierName != null ||
    nextTierAt != null || availableTiers.length > 0;
  return { points, tier, nextTierName, nextTierAt, pointsToNext, progressPct, hasAny };
}

function normalizeRatings(raw) {
  const root = raw?.data?.data ?? raw?.data ?? raw ?? {};
  const d = (root.stats && typeof root.stats === 'object') ? root.stats : root;
  const reviews = Array.isArray(root.ratings) ? root.ratings : (Array.isArray(d.reviews) ? d.reviews : []);

  const overall = Number(
    d.avg_overall ?? d.rating ?? d.average_rating ?? d.rating_average ??
    d.avg_rating ?? d.overall_rating ?? d.overall ?? 0
  ) || 0;
  const count = Number(
    d.count ?? d.reviews_count ?? d.review_count ?? d.total_reviews ??
    d.rating_count ?? d.num_reviews ?? reviews.length
  ) || 0;
  const breakdown = d.rating_breakdown ?? d.breakdown ?? d.category_ratings ?? d.scores ?? {};
  const pick = (...keys) => {
    for (const k of keys) {
      const v = breakdown?.[k] ?? d?.[k];
      if (v != null) {
        const n = Number(v);
        if (Number.isFinite(n) && n > 0) return n;
      }
    }
    return null;
  };
  return {
    overall,
    count,
    reviews,
    breakdown: {
      professionalism: pick('avg_professionalism', 'professionalism', 'professionalism_rating', 'professional'),
      communication: pick('avg_communication', 'communication', 'communication_rating'),
      expertise: pick('avg_expertise', 'expertise', 'expertise_rating', 'expert'),
      punctuality: pick('avg_punctuality', 'punctuality', 'punctuality_rating'),
      value: pick('avg_value', 'value', 'value_rating', 'value_for_money'),
    },
  };
}

/* ══════════════════════════════════════════════════════════════
 * Helpers
 * ══════════════════════════════════════════════════════════════ */
function getApptTime(a) { return a.scheduled_start || a.scheduled_end || a.created_at; }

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
    catch (e) { console.warn(`[dashboard] ${label} failed`, e?.message); return fallback; }
  };
}

function normalizeKey(k) {
  return String(k || '').trim().toLowerCase().replace(/_/g, ' ');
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

/* ══════════════════════════════════════════════════════════════
 * Colorful UI Primitives
 * ══════════════════════════════════════════════════════════════ */
const CARD = 'bg-white rounded-2xl border border-ink-200/80 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)]';
const CARD_P = `${CARD} p-6`;
const LABEL = 'text-[11px] font-bold text-ink-500 uppercase tracking-widest';
const H3 = 'text-sm font-extrabold text-ink-900';
const VALUE = 'text-2xl font-extrabold text-ink-900 tracking-tight';

function SectionTitle({ icon: Icon, title, iconCls = 'text-navy-500', action }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <h3 className={`${H3} flex items-center gap-2`}>
        {Icon && <Icon size={16} className={iconCls} />}
        {title}
      </h3>
      {action}
    </div>
  );
}

function KpiTile({ label, value, icon: Icon, tone = 'cases', sub, to, badge }) {
  const d = DOMAIN[tone];
  const body = (
    <div className={`rounded-2xl border border-ink-200/80 bg-gradient-to-br ${d.bgTint} p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] hover:shadow-[0_12px_28px_-8px_rgba(10,46,80,0.18)] hover:-translate-y-0.5 transition-all cursor-pointer h-full relative overflow-hidden`}>
      <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${d.grad}`} />
      <div className="flex items-start justify-between">
        <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${d.grad} text-white flex items-center justify-center shadow-sm`}>
          <Icon size={20} strokeWidth={2.3} />
        </div>
        {badge && (
          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${d.soft} ${d.text}`}>
            {badge}
          </span>
        )}
      </div>
      <div className="mt-4">
        <div className={LABEL}>{label}</div>
        <div className="text-3xl font-extrabold text-ink-900 tracking-tight mt-1 tabular-nums">{value ?? '—'}</div>
        {sub && <div className="text-xs text-ink-500 font-semibold mt-1.5">{sub}</div>}
      </div>
    </div>
  );
  return to ? <Link to={to} className="no-underline block h-full">{body}</Link> : body;
}

function FinancialTile({ label, value, icon: Icon, tone = 'revenue', sub, to, emphasis }) {
  const d = DOMAIN[tone];
  const body = (
    <div className={`rounded-2xl border border-ink-200/80 p-5 bg-gradient-to-br ${d.bgTint} ${emphasis ? 'ring-2 ring-brand-200/80' : ''} shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] hover:shadow-[0_12px_28px_-8px_rgba(191,74,0,0.18)] hover:-translate-y-0.5 transition-all cursor-pointer h-full`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${d.grad} text-white flex items-center justify-center shadow-sm`}>
            <Icon size={16} strokeWidth={2.4} />
          </div>
          <div className={LABEL}>{label}</div>
        </div>
        <ArrowUpRight size={15} className="text-ink-500" />
      </div>
      <div className={`${VALUE} mt-3 tabular-nums`}>{value}</div>
      {sub && <div className="text-xs text-ink-500 font-semibold mt-1">{sub}</div>}
    </div>
  );
  return to ? <Link to={to} className="no-underline block h-full">{body}</Link> : body;
}

/* ══════════════════════════════════════════════════════════════
 * Operational Sub-Components
 * ══════════════════════════════════════════════════════════════ */
function VerificationChecklist() {
  const { data: user } = useMe();
  const { data: profile } = useMyLawyerProfile();
  const { data: creds } = useMyCredentials();
  const credList = creds?.items || [];
  const hasProfile = Boolean(profile?.license_number);
  const hasKyc = user?.kyc_status === 'approved';
  const hasLicense = credList.some((c) => c.credential_type === 'license' && c.verification_status === 'verified');
  const isVerified = profile?.verification_status === 'verified';

  const steps = [
    { label: 'Professional profile', desc: 'Bio, photo, specializations complete', done: hasProfile, to: '/app/profile/lawyer' },
    { label: 'KYC approval', desc: 'National ID verification', done: hasKyc, to: '/app/kyc' },
    { label: 'Bar association license', desc: 'Active license on file', done: hasLicense, to: '/app/credentials' },
  ];
  const completed = steps.filter((s) => s.done).length;

  return (
    <div className={CARD_P}>
      <SectionTitle
        icon={isVerified ? ShieldCheck : ShieldAlert}
        iconCls={isVerified ? 'text-accent-700' : 'text-brand-800'}
        title="Verification"
        action={
          <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${isVerified ? 'bg-accent-100 text-accent-700' : 'bg-brand-100 text-brand-700'}`}>
            {completed}/3
          </span>
        }
      />
      <div className="space-y-3">
        {steps.map((s) => (
          <div key={s.label} className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${s.done ? 'bg-accent-100 text-accent-700' : 'bg-ink-100 text-ink-500'}`}>
                {s.done ? <Check size={12} strokeWidth={3} /> : <span className="w-1.5 h-1.5 rounded-full bg-ink-400" />}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-ink-800 truncate">{s.label}</div>
                <div className="text-xs text-ink-500 truncate">{s.desc}</div>
              </div>
            </div>
            {!s.done && (
              <Link to={s.to} className="text-navy-600 text-[11px] font-bold hover:underline shrink-0 flex items-center gap-0.5">
                Complete <ArrowRight size={11} />
              </Link>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function LoyaltyCard({ loyalty }) {
  const l = loyalty || normalizeLoyalty(null);
  const style = styleForTier(l.tier);
  const hasProgress = l.progressPct != null && l.progressPct > 0;

  return (
    <div className={`${CARD_P} bg-gradient-to-br ${style.card} to-white`}>
      <SectionTitle icon={Award} iconCls="text-brand-800" title="Loyalty Program" />
      {!l.hasAny ? (
        <div className="text-center py-6">
          <div className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-800 flex items-center justify-center mx-auto mb-3">
            <Award size={20} />
          </div>
          <p className="text-sm font-semibold text-ink-700">No loyalty data yet</p>
          <p className="text-xs text-ink-500 mt-1">Earn points as you complete work.</p>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-3 mb-3">
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${style.ring}`}>
              <Star size={20} strokeWidth={2.5} fill="currentColor" />
            </div>
            <div>
              <div className="text-lg font-extrabold text-ink-900">
                {l.tier || 'Member'}
                {l.tier && <span className="text-sm font-medium text-ink-500"> Tier</span>}
              </div>
              <div className="text-xs text-ink-500 font-medium tabular-nums">
                {l.points != null ? `${l.points.toLocaleString()} points` : '— points'}
              </div>
            </div>
          </div>

          {hasProgress && (
            <>
              <div className="h-2.5 bg-white rounded-full overflow-hidden ring-1 ring-ink-200">
                <div
                  className={`h-full bg-gradient-to-r ${style.bar} rounded-full transition-all`}
                  style={{ width: `${Math.min(l.progressPct, 100)}%` }}
                />
              </div>
              <div className="text-[11px] font-semibold text-ink-500 mt-2">
                {l.pointsToNext != null && l.nextTierName
                  ? `${l.pointsToNext.toLocaleString()} pts to ${l.nextTierName}`
                  : l.pointsToNext != null
                    ? `${l.pointsToNext.toLocaleString()} pts to next tier`
                    : l.nextTierName
                      ? `${Math.round(l.progressPct)}% toward ${l.nextTierName}`
                      : `${Math.round(l.progressPct)}% toward next tier`}
              </div>
            </>
          )}

          {!hasProgress && l.nextTierName && (
            <div className="text-[11px] font-semibold text-ink-500 mt-2">
              Next tier: {l.nextTierName}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function RatingsCard({ ratings }) {
  const hasData = ratings && (ratings.count > 0 || ratings.overall > 0);

  if (!hasData) {
    return (
      <div className={CARD_P}>
        <SectionTitle icon={Star} iconCls="text-brand-800" title="Ratings & Reviews" />
        <div className="text-center py-6">
          <div className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-800 flex items-center justify-center mx-auto mb-3">
            <Star size={20} />
          </div>
          <p className="text-sm font-semibold text-ink-700">No reviews yet</p>
          <p className="text-xs text-ink-500 mt-1">Client reviews will appear here.</p>
        </div>
      </div>
    );
  }

  const r = ratings;
  const b = r.breakdown || {};
  const rows = [
    ['Professionalism', b.professionalism, 'bg-navy-500'],
    ['Communication', b.communication, 'bg-accent-500'],
    ['Expertise', b.expertise, 'bg-brand-500'],
    ['Punctuality', b.punctuality, 'bg-accent-500'],
    ['Value', b.value, 'bg-navy-500'],
  ].filter(([, v]) => v != null && v > 0);

  return (
    <div className={CARD_P}>
      <SectionTitle icon={Star} iconCls="text-brand-800" title="Ratings & Reviews" />
      <div className="flex items-end gap-3 mb-4">
        <div className="text-3xl font-extrabold text-ink-900 tracking-tight tabular-nums">{r.overall.toFixed(1)}</div>
        <div className="pb-1">
          <div className="flex items-center gap-0.5 text-brand-800">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star key={i} size={13} fill={i < Math.round(r.overall) ? 'currentColor' : 'none'} strokeWidth={2} />
            ))}
          </div>
          <div className="text-[11px] font-semibold text-ink-500 mt-0.5">
            {r.count} {r.count === 1 ? 'review' : 'reviews'}
          </div>
        </div>
      </div>
      {rows.length > 0 && (
        <div className="space-y-2">
          {rows.map(([label, val, barColor]) => (
            <div key={label} className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-ink-600 w-24 truncate">{label}</span>
              <div className="flex-1 h-1.5 bg-ink-100 rounded-full overflow-hidden">
                <div className={`h-full ${barColor} rounded-full`} style={{ width: `${(val / 5) * 100}%` }} />
              </div>
              <span className="text-[11px] font-bold text-ink-900 tabular-nums w-6 text-right">{val.toFixed(1)}</span>
            </div>
          ))}
        </div>
      )}
      {r.reviews?.length > 0 && r.reviews[0]?.review_text && (
        <div className="mt-4 pt-3 border-t border-ink-100">
          <div className="text-[11px] font-bold text-ink-500 uppercase tracking-wider mb-1">Latest review</div>
          <p className="text-xs text-ink-600 italic line-clamp-2">“{r.reviews[0].review_text}”</p>
          <div className="text-[11px] font-semibold text-ink-500 mt-1">— {r.reviews[0].rater_name || 'Verified Client'}</div>
        </div>
      )}
    </div>
  );
}

function CasesNeedingAction({ cases = [], navigate }) {
  const [nowMs] = useState(() => Date.now());
  const active = cases.filter((c) => !['closed', 'archived'].includes(normalizeKey(c.status)));
  return (
    <div className={CARD}>
      <div className="p-5 border-b border-ink-100 flex items-center justify-between">
        <h3 className={`${H3} flex items-center gap-2`}>
          <Flame size={16} className="text-navy-700" /> Cases Needing Action
        </h3>
        <Link to="/app/cases" className="text-xs font-bold text-navy-600 hover:underline flex items-center gap-1">
          View all <ChevronRight size={12} />
        </Link>
      </div>
      <div className="divide-y divide-ink-100">
        {active.slice(0, 5).map((c) => {
          const days = c.updated_at ? Math.max(0, Math.round((nowMs - new Date(c.updated_at)) / 86400000)) : 0;
          const urgentCase = c.priority === 'urgent' || c.priority === 'high' || c.is_urgent;
          return (
            <div key={c._id || c.id} onClick={() => navigate(`/app/cases/${c._id || c.id}`)} className="px-5 py-3.5 hover:bg-navy-50/40 cursor-pointer flex items-center justify-between gap-3 transition-colors">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-navy-50 to-navy-100 text-navy-600 flex items-center justify-center shrink-0">
                  <Briefcase size={15} />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-ink-900 truncate max-w-[280px]">
                    {c.case_number ? `#${c.case_number} · ` : ''}{c.title || 'Untitled case'}
                  </div>
                  <div className="text-xs text-ink-500 mt-0.5 flex items-center gap-1.5">
                    <span>{c.customer_name || 'Client'}</span>
                    <span>·</span>
                    <span>{days}d ago</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {urgentCase && (
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-navy-100 text-navy-700 px-2 py-0.5 rounded-full">
                    {c.priority === 'high' ? 'High' : 'Urgent'}
                  </span>
                )}
                <Badge tone={STATUS_TONE[c.status] || 'default'} className="font-bold capitalize">
                  {STATUS_LABEL[normalizeKey(c.status)] || c.status}
                </Badge>
              </div>
            </div>
          );
        })}
        {active.length === 0 && <div className="p-6 text-center text-sm text-ink-500">No active cases.</div>}
      </div>
    </div>
  );
}

function ServiceOfferingsCard({ offerings = [], navigate }) {
  const active = offerings.filter((o) => normalizeKey(o.status) === 'active' || o.is_active);
  return (
    <div className={CARD}>
      <div className="p-5 border-b border-ink-100 flex items-center justify-between">
        <h3 className={`${H3} flex items-center gap-2`}>
          <Scale size={16} className="text-brand-800" /> Service Offerings
        </h3>
        <Link to="/app/service-offerings" className="text-xs font-bold text-navy-600 hover:underline flex items-center gap-1">
          Manage <ChevronRight size={12} />
        </Link>
      </div>
      <div className="p-5">
        <div className="grid grid-cols-3 gap-3 mb-4">
          <div className="rounded-xl bg-accent-50/70 p-2.5 text-center">
            <div className="text-[11px] font-bold text-accent-700">Active</div>
            <div className="text-lg font-extrabold text-accent-900 tabular-nums">{active.length}</div>
          </div>
          <div className="rounded-xl bg-brand-50/70 p-2.5 text-center">
            <div className="text-[11px] font-bold text-brand-700">Pending</div>
            <div className="text-lg font-extrabold text-brand-900 tabular-nums">{offerings.length - active.length}</div>
          </div>
          <div className="rounded-xl bg-ink-100 p-2.5 text-center">
            <div className="text-[11px] font-bold text-ink-600">Total</div>
            <div className="text-lg font-extrabold text-ink-900 tabular-nums">{offerings.length}</div>
          </div>
        </div>
        <div className="space-y-2">
          {offerings.slice(0, 3).map((o) => (
            <div key={o._id || o.id} onClick={() => navigate(`/app/service-offerings/${o._id || o.id}`)} className="flex items-center justify-between gap-2 py-1.5 cursor-pointer group">
              <div className="min-w-0 flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-brand-50 text-brand-800 flex items-center justify-center shrink-0">
                  <Scale size={13} />
                </div>
                <div className="text-sm font-semibold text-ink-800 truncate max-w-[150px] group-hover:text-navy-600">{o.title || o.name || 'Offering'}</div>
              </div>
              <div className="text-xs font-bold text-ink-500 tabular-nums shrink-0">
                {o.price_minor != null ? <AmountDisplay amountMinor={o.price_minor} /> : '—'}
              </div>
            </div>
          ))}
          {offerings.length === 0 && <div className="text-xs text-ink-500 py-2">No offerings yet.</div>}
        </div>
      </div>
    </div>
  );
}

function TodaySummary({ appointments = [], consultations = [], invoices = [] }) {
  const today = new Date();
  const sameDay = (d) => d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth() && d.getDate() === today.getDate();
  const todaysAppts = appointments.filter((a) => { const t = getApptTime(a); return t && sameDay(new Date(t)); }).length;
  const openConsults = consultations.filter((c) => ['pending', 'requested', 'accepted'].includes(normalizeKey(c.status))).length;
  const pendingInv = invoices.filter((i) => ['issued', 'partially paid', 'unpaid', 'overdue', 'pending'].includes(normalizeKey(i.status))).length;

  const items = [
    { label: "Today's appts", value: todaysAppts, icon: Calendar, tone: 'from-navy-500 to-accent-500', bg: 'bg-navy-50/60', to: '/app/appointments' },
    { label: 'Open consults', value: openConsults, icon: MessageSquare, tone: 'from-accent-500 to-accent-500', bg: 'bg-accent-50/60', to: '/app/consultations' },
    { label: 'Unpaid invoices', value: pendingInv, icon: Receipt, tone: 'from-brand-500 to-brand-500', bg: 'bg-brand-50/60', to: '/app/invoices' },
  ];

  return (
    <div className={CARD_P}>
      <SectionTitle icon={Target} iconCls="text-navy-700" title="Today's Focus" />
      <div className="grid grid-cols-3 gap-2.5">
        {items.map((it) => (
          <Link key={it.label} to={it.to} className="no-underline">
            <div className={`rounded-xl border border-ink-100 ${it.bg} p-3 hover:shadow-sm transition-all`}>
              <div className={`w-7 h-7 rounded-lg bg-gradient-to-br ${it.tone} text-white flex items-center justify-center shadow-sm`}>
                <it.icon size={13} />
              </div>
              <div className="text-2xl font-extrabold text-ink-900 mt-2.5 tabular-nums leading-none">{it.value}</div>
              <div className="text-[11px] font-bold text-ink-600 mt-1 leading-tight">{it.label}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function UpcomingSchedule({ appointments = [], navigate }) {
  const upcoming = appointments
    .filter((a) => { const t = getApptTime(a); return t && new Date(t) >= new Date() && !['cancelled', 'no_show', 'no show'].includes(normalizeKey(a.status)); })
    .sort((a, b) => new Date(getApptTime(a)) - new Date(getApptTime(b)))
    .slice(0, 5);

  return (
    <div className={CARD}>
      <div className="p-5 border-b border-ink-100 flex items-center justify-between">
        <h3 className={`${H3} flex items-center gap-2`}>
          <Calendar size={16} className="text-navy-600" /> Upcoming Schedule
        </h3>
        <Link to="/app/appointments" className="text-xs font-bold text-navy-600 hover:underline flex items-center gap-1">
          View all <ChevronRight size={12} />
        </Link>
      </div>
      <div className="divide-y divide-ink-100">
        {upcoming.map((a) => {
          const when = new Date(getApptTime(a));
          const isToday = when.toDateString() === new Date().toDateString();
          const type = normalizeKey(a.appointment_type || a.mode || 'video');
          const ModeIcon = type === 'video' || type === 'remote' ? Video : type === 'audio' || type === 'phone' || type === 'voice' ? Phone : MessageSquare;
          return (
            <div key={a._id || a.id} onClick={() => navigate(`/app/appointments/${a._id || a.id}`)} className="px-5 py-3.5 flex items-center gap-3 hover:bg-navy-50/40 cursor-pointer transition-colors">
              <div className={`w-14 py-1 rounded-xl text-center shrink-0 ${isToday ? 'bg-navy-600 text-white' : 'bg-ink-100 text-ink-700'}`}>
                <div className={`text-[10px] font-bold uppercase ${isToday ? 'text-navy-100' : 'text-ink-500'}`}>
                  {isToday ? 'Today' : when.toLocaleDateString('en-US', { weekday: 'short' })}
                </div>
                <div className="text-xs font-extrabold tabular-nums">
                  {when.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-ink-900 truncate">{a.customer_name || a.lawyer_name || 'Client'}</div>
                <div className="text-xs text-ink-500 truncate">{a.title || a.topic || 'Session'} · <span className="capitalize">{type}</span></div>
              </div>
              <div className="w-8 h-8 rounded-xl bg-navy-50 text-navy-600 flex items-center justify-center shrink-0">
                <ModeIcon size={14} />
              </div>
            </div>
          );
        })}
        {upcoming.length === 0 && <div className="p-6 text-center text-sm text-ink-500">No upcoming appointments.</div>}
      </div>
    </div>
  );
}

function RecentActivity({ documents = [], consultations = [], invoices = [], navigate }) {
  const events = [];
  documents.slice(0, 2).forEach((d) => events.push({
    icon: FileText, tone: 'bg-navy-50 text-navy-600',
    title: 'Document uploaded', desc: d.title || d.name || 'Untitled',
    time: d.created_at, to: `/app/documents/${d._id || d.id}`,
  }));
  consultations.slice(0, 2).forEach((c) => events.push({
    icon: CheckCircle2, tone: 'bg-accent-50 text-accent-700',
    title: `Consultation ${c.status || 'update'}`, desc: c.customer_name || c.topic || 'Session',
    time: c.updated_at || c.created_at, to: `/app/consultations/${c._id || c.id}`,
  }));
  invoices.slice(0, 2).forEach((i) => events.push({
    icon: Receipt, tone: 'bg-brand-50 text-brand-800',
    title: `Invoice ${i.status || 'issued'}`, desc: `#${i.invoice_number || i.number || i._id?.slice(0, 6) || '—'}`,
    time: i.created_at, to: `/app/invoices/${i._id || i.id}`,
  }));
  events.sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0));

  return (
    <div className={CARD}>
      <div className="p-5 border-b border-ink-100 flex items-center justify-between">
        <h3 className={`${H3} flex items-center gap-2`}>
          <Activity size={16} className="text-accent-800" /> Recent Activity
        </h3>
        <Link to="/app/activity" className="text-xs font-bold text-navy-600 hover:underline flex items-center gap-1">
          All <ChevronRight size={12} />
        </Link>
      </div>
      <div className="divide-y divide-ink-100">
        {events.slice(0, 5).map((e, i) => (
          <div key={i} onClick={() => e.to && navigate(e.to)} className="px-5 py-3.5 flex items-center gap-3 hover:bg-ink-50 cursor-pointer transition-colors">
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${e.tone}`}>
              <e.icon size={14} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-ink-900 truncate">{e.title}</div>
              <div className="text-xs text-ink-500 truncate">{e.desc}</div>
            </div>
            <div className="text-[11px] font-medium text-ink-500 shrink-0">
              {e.time ? formatDate(e.time) : '—'}
            </div>
          </div>
        ))}
        {events.length === 0 && <div className="p-6 text-center text-sm text-ink-500">No recent activity.</div>}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
 * Main Component
 * ══════════════════════════════════════════════════════════════ */
export default function LawyerDashboard() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const vs = useMyVerificationStatus();
  const profile = useMyLawyerProfile();

  /* ── Data Fetching ── */
  const cases = useQuery({ queryKey: ['cases', 'list', { page: 1 }], queryFn: safeAsync(async () => { const r = await listCases({ page: 1, page_size: 100 }); return { items: unwrapList(r) }; }, { items: [] }, 'cases'), retry: false });
  const appts = useQuery({ queryKey: ['appointments', 'list', { page: 1 }], queryFn: safeAsync(async () => { const r = await listAppointments({ page: 1, page_size: 100 }); return { items: unwrapList(r) }; }, { items: [] }, 'appointments'), retry: false });
  const invoices = useQuery({ queryKey: ['invoices', 'list', { page: 1 }], queryFn: safeAsync(async () => { const r = await listInvoices({ page: 1, page_size: 100 }); return { items: unwrapList(r) }; }, { items: [] }, 'invoices'), retry: false });
  const wallet = useQuery({ queryKey: ['wallet', 'me'], queryFn: safeAsync(async () => { const r = await getMyWallet(); return r?.data?.data ?? r?.data ?? { balance_minor: 0 }; }, { balance_minor: 0 }, 'wallet'), retry: false });
  const loyalty = useQuery({ queryKey: ['loyalty', 'dashboard'], queryFn: safeAsync(async () => normalizeLoyalty(await getLoyaltyDashboard()), normalizeLoyalty(null), 'loyalty'), retry: false });
  const documents = useQuery({ queryKey: ['documents', { page: 1, page_size: 10 }], queryFn: safeAsync(() => listDocuments({ page: 1, page_size: 10 }).then(unwrapList), [], 'documents'), retry: false });
  const consultations = useQuery({ queryKey: ['consultations', { page: 1, page_size: 100 }], queryFn: safeAsync(() => listConsultations({ page: 1, page_size: 100 }).then(unwrapList), [], 'consultations'), retry: false });
  const courses = useQuery({ queryKey: ['courses'], queryFn: safeAsync(async () => unwrapList(await listCourses({ page: 1, page_size: 10 })), [], 'courses'), retry: false });
  const events = useQuery({ queryKey: ['events'], queryFn: safeAsync(async () => unwrapList(await listEvents({ page: 1, page_size: 10 })), [], 'events'), retry: false });
  const offerings = useQuery({ queryKey: ['offerings'], queryFn: safeAsync(async () => unwrapList(await listOfferings({ page: 1, page_size: 10 })), [], 'offerings'), retry: false });
  const media = useQuery({ queryKey: ['media'], queryFn: safeAsync(async () => unwrapList(await listMedia({ page: 1, page_size: 10 })), [], 'media'), retry: false });
  const ratingsQuery = useQuery({
    queryKey: ['ratings', 'lawyer', user?.id],
    enabled: Boolean(user?.id),
    queryFn: safeAsync(async () => (await getLawyerRatings(user.id))?.data?.data ?? null, null, 'ratings'),
    retry: false,
  });

  const analytics = useLawyerDashboardAnalytics();

  useEffect(() => { log.info('mounted'); return () => log.info('unmounted'); }, []);

  const isLoading = cases.isLoading || appts.isLoading || invoices.isLoading;

  /* ── Normalize lists ── */
  const apptList = useMemo(() => appts.data?.items ?? [], [appts.data]);
  const docList = useMemo(() => (Array.isArray(documents.data) ? documents.data : []), [documents.data]);
  const consList = useMemo(() => (Array.isArray(consultations.data) ? consultations.data : []), [consultations.data]);
  const caseList = useMemo(() => cases.data?.items ?? [], [cases.data]);
  const invoiceList = useMemo(() => invoices.data?.items ?? [], [invoices.data]);
  const courseList = Array.isArray(courses.data) ? courses.data : [];
  const eventList = Array.isArray(events.data) ? events.data : [];
  const offeringList = useMemo(() => (Array.isArray(offerings.data) ? offerings.data : []), [offerings.data]);
  const mediaList = Array.isArray(media.data) ? media.data : [];

  /* ── Derived breakdowns (prefer backend analytics, fallback to client lists) ── */
  const a = analytics.data;
  const caseBreak = a?.case_breakdown && Object.keys(a.case_breakdown).length > 0 ? a.case_breakdown : countByStatus(caseList);
  const apptBreak = a?.appt_breakdown && Object.keys(a.appt_breakdown).length > 0 ? a.appt_breakdown : countByStatus(apptList);
  const consBreak = a?.consult_breakdown && Object.keys(a.consult_breakdown).length > 0 ? a.consult_breakdown : countByStatus(consList);
  const invBreak = a?.invoice_breakdown && Object.keys(a.invoice_breakdown).length > 0 ? a.invoice_breakdown : countByStatus(invoiceList);
  const priorityBreak = a?.case_priority && Object.keys(a.case_priority).length > 0 ? a.case_priority : countByStatus(caseList, 'priority');

  const totalCases = Object.values(caseBreak).reduce((s, n) => s + n, 0);
  const totalAppts = Object.values(apptBreak).reduce((s, n) => s + n, 0);
  const totalConsults = Object.values(consBreak).reduce((s, n) => s + n, 0);
  const totalInvoices = Object.values(invBreak).reduce((s, n) => s + n, 0);

  /* ── Donut datasets ── */
  const caseDonutData = useMemo(() => toDonut(caseBreak, STATUS_ORDER.cases), [caseBreak]);
  const invDonutData = useMemo(() => toDonut(invBreak, STATUS_ORDER.invoices), [invBreak]);
  const apptDonutData = useMemo(() => toDonut(apptBreak, STATUS_ORDER.appointments), [apptBreak]);

  const modeBreakdown = useMemo(() => {
    if (a?.consult_mode && Object.keys(a.consult_mode).length > 0) {
      return Object.entries(a.consult_mode)
        .map(([status, count]) => ({ status, count }))
        .filter((x) => x.count > 0)
        .sort((x, y) => y.count - x.count);
    }
    const counts = {};
    consList.forEach((c) => {
      const m = normalizeKey(c.mode || c.consultation_mode || c.channel || c.type || 'video');
      counts[m] = (counts[m] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([status, count]) => ({ status, count }))
      .filter((x) => x.count > 0)
      .sort((x, y) => y.count - x.count);
  }, [a, consList]);

  /* ── Activity by day (30 days from API or client fallback) ── */
  const activityData = useMemo(() => {
    if (Array.isArray(a?.activity_by_day) && a.activity_by_day.length > 0) {
      return a.activity_by_day;
    }
    const data = [];
    const today = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      d.setHours(0, 0, 0, 0);
      const nextDay = new Date(d);
      nextDay.setDate(nextDay.getDate() + 1);
      const inRange = (dateStr) => {
        if (!dateStr) return false;
        const dt = new Date(dateStr).getTime();
        return dt >= d.getTime() && dt < nextDay.getTime();
      };
      data.push({
        date: d.toISOString().slice(0, 10),
        appointments: apptList.filter((ap) => inRange(ap.created_at || getApptTime(ap))).length,
        consultations: consList.filter((c) => inRange(c.created_at || c.requested_at)).length,
        cases: caseList.filter((k) => inRange(k.created_at)).length,
      });
    }
    return data;
  }, [a, apptList, consList, caseList]);

  /* ── Revenue trend (12 months: API first, client invoiceList fallback) ── */
  const revenueData = useMemo(() => {
    const apiRows = Array.isArray(a?.revenue_by_month) ? a.revenue_by_month : [];
    const apiHasValues = apiRows.some((r) => (r.total_minor || r.billed_minor || r.amount_minor || r.revenue || 0) > 0);
    if (apiRows.length && (apiHasValues || invoiceList.length === 0)) {
      return apiRows.map((r) => {
        const paidMinor = r.total_minor ?? r.amount_minor ?? 0;
        const billedMinor = r.billed_minor ?? paidMinor;
        return {
          month: r.month || r.label,
          paid: paidMinor ? paidMinor / 100 : (r.revenue || 0),
          billed: billedMinor ? billedMinor / 100 : (r.revenue || 0),
        };
      });
    }

    // Client-side 12-month aggregation from invoiceList
    const now = new Date();
    const months = [];
    for (let i = 11; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      months.push({ month: key, paid: 0, billed: 0 });
    }
    const byKey = Object.fromEntries(months.map((m) => [m.month, m]));
    invoiceList.forEach((inv) => {
      const rawDate = inv.created_at || inv.issued_at || inv.paid_at;
      if (!rawDate) return;
      const dt = new Date(rawDate);
      if (Number.isNaN(dt.getTime())) return;
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      if (!byKey[key]) return;
      const status = normalizeKey(inv.status);
      const amt = (inv.total_minor ?? inv.amount_minor ?? 0) / 100;
      if (!['void', 'refunded', 'draft'].includes(status)) {
        byKey[key].billed += amt;
      }
      if (status === 'paid') {
        byKey[key].paid += amt;
      }
    });
    return months;
  }, [a, invoiceList]);

  /* ── Monthly workload (API first, client lists fallback) ── */
  const workloadData = useMemo(() => {
    const apiRows = Array.isArray(a?.workload_by_month) ? a.workload_by_month : [];
    const apiHasValues = apiRows.some((r) => (r.cases || 0) + (r.consultations || 0) + (r.appointments || 0) > 0);
    if (apiRows.length && (apiHasValues || (caseList.length + consList.length + apptList.length === 0))) {
      return apiRows;
    }

    const now = new Date();
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      months.push({ month: key, cases: 0, consultations: 0, appointments: 0 });
    }
    const byKey = Object.fromEntries(months.map((m) => [m.month, m]));
    const bucket = (list, field, dateFn) => {
      list.forEach((item) => {
        const raw = dateFn(item);
        if (!raw) return;
        const dt = new Date(raw);
        if (Number.isNaN(dt.getTime())) return;
        const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
        if (byKey[key]) byKey[key][field] += 1;
      });
    };
    bucket(caseList, 'cases', (x) => x.created_at);
    bucket(consList, 'consultations', (x) => x.created_at || x.requested_at);
    bucket(apptList, 'appointments', (x) => x.created_at || getApptTime(x));
    return months;
  }, [a, caseList, consList, apptList]);

  /* ── Money totals ── */
  const walletBalance = wallet.data?.balance_minor ?? 0;
  const lifetimeEarned = a?.kpis?.total_revenue_minor ?? invoiceList
    .filter((i) => normalizeKey(i.status) === 'paid')
    .reduce((s, i) => s + (i.total_minor ?? i.amount_minor ?? 0), 0);
  const outstanding = a?.kpis?.outstanding_minor ?? invoiceList
    .filter((i) => ['issued', 'partially paid', 'unpaid', 'overdue', 'pending'].includes(normalizeKey(i.status)))
    .reduce((s, i) => s + Math.max(0, (i.total_minor ?? i.amount_minor ?? 0) - (i.amount_paid_minor ?? 0)), 0);

  /* ── Ratings ── */
  const ratingsSource =
    ratingsQuery.data ||
    a?.ratings ||
    a?.kpis?.ratings ||
    (profile.data && (
      profile.data.average_rating != null ||
      profile.data.rating != null ||
      profile.data.reviews_count != null ||
      profile.data.rating_summary
    ) ? (profile.data.rating_summary || profile.data) : null);
  const ratings = ratingsSource ? normalizeRatings(ratingsSource) : null;

  /* ── Practice Data Insights & Radar Metrics ── */
  const totalBilledMinor = lifetimeEarned + outstanding;
  const collectionRate = totalBilledMinor > 0 ? Math.round((lifetimeEarned / totalBilledMinor) * 100) : 0;
  const closedCasesCount = (caseBreak.closed || 0) + (caseBreak.archived || 0);
  const caseResolutionRate = totalCases > 0 ? Math.round((closedCasesCount / totalCases) * 100) : 0;
  const completedConsults = consBreak.completed || 0;
  const consultCompletionRate = totalConsults > 0 ? Math.round((completedConsults / totalConsults) * 100) : 0;
  const completedAppts = (apptBreak.completed || 0) + (apptBreak.confirmed || 0);
  const apptAdherenceRate = totalAppts > 0 ? Math.round((completedAppts / totalAppts) * 100) : 0;
  const avgInvoiceMinor = totalInvoices > 0 ? Math.round(totalBilledMinor / totalInvoices) : 0;

  const insights = useMemo(() => [
    {
      label: 'Collection Rate',
      value: `${collectionRate}%`,
      badge: collectionRate >= 75 ? 'Healthy' : collectionRate > 0 ? 'Monitor' : 'New',
      tone: 'brand',
      detail: `${invBreak.paid || 0} of ${totalInvoices} invoices settled`,
    },
    {
      label: 'Case Resolution',
      value: `${caseResolutionRate}%`,
      badge: `${closedCasesCount} closed`,
      tone: 'navy',
      detail: `${(caseBreak.open || 0) + (caseBreak['in progress'] || 0)} active matters in progress`,
    },
    {
      label: 'Consult Completion',
      value: `${consultCompletionRate}%`,
      badge: `${completedConsults} done`,
      tone: 'accent',
      detail: `${modeBreakdown[0] ? modeLabel(modeBreakdown[0].status) : 'Video'} is your top channel`,
    },
    {
      label: 'Avg Invoice Value',
      value: <AmountDisplay amountMinor={avgInvoiceMinor} />,
      badge: `${totalInvoices} issued`,
      tone: 'ink',
      detail: `Across ${offeringList.length} active legal services`,
    },
  ], [collectionRate, invBreak, totalInvoices, caseResolutionRate, closedCasesCount, caseBreak, consultCompletionRate, completedConsults, modeBreakdown, avgInvoiceMinor, offeringList.length]);

  const radarMetrics = useMemo(() => [
    { axis: 'Collection', score: collectionRate },
    { axis: 'Resolution', score: caseResolutionRate },
    { axis: 'Consults', score: consultCompletionRate },
    { axis: 'Schedule', score: apptAdherenceRate },
    { axis: 'Client Score', score: ratings?.overall ? Math.round((ratings.overall / 5) * 100) : 0 },
  ], [collectionRate, caseResolutionRate, consultCompletionRate, apptAdherenceRate, ratings]);

  const pipelineStages = useMemo(() => [
    { label: 'Consultations', count: totalConsults, gradient: 'from-accent-700 to-accent-800' },
    { label: 'Appointments', count: totalAppts, gradient: 'from-accent-500 to-navy-600' },
    { label: 'Total Cases', count: totalCases, gradient: 'from-navy-500 to-navy-700' },
    { label: 'Paid Invoices', count: invBreak.paid || 0, gradient: 'from-accent-700 to-accent-800' },
  ], [totalConsults, totalAppts, totalCases, invBreak]);

  const priorityBars = useMemo(() => [
    { label: 'High', count: (priorityBreak.high || 0) + (priorityBreak.urgent || 0), color: '#16314A' },
    { label: 'Medium', count: priorityBreak.medium || 0, color: '#993B00' },
    { label: 'Low', count: priorityBreak.low || 0, color: '#005C66' },
  ], [priorityBreak]);

  const verification = vs.data || {};
  const showVerificationBanner = !verification.is_publicly_visible;
  const percent = verification.profile_completeness ?? 0;

  const nextAppt = apptList
    .filter((x) => {
      const t = getApptTime(x);
      const s = normalizeKey(x.status);
      return t && new Date(t) >= new Date() && ['pending', 'confirmed', 'rescheduled', 'accepted', 'scheduled'].includes(s);
    })
    .sort((x, y) => new Date(getApptTime(x)) - new Date(getApptTime(y)))[0];

  const todayLabel = new Date().toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  /* ── Loading state ── */
  if (isLoading) {
    return (
      <div className="space-y-6 max-w-[1600px] mx-auto p-4 sm:p-6 lg:p-8">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-36 rounded-2xl" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-72 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-ink-50/90 min-h-screen -m-4 sm:-m-6 p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] mx-auto">

      {/* ── 1. Colorful Hero Header ── */}
      <div className="rounded-3xl bg-gradient-to-r from-navy-900 via-accent-900 to-navy-900 p-6 sm:p-7 text-white shadow-lg shadow-navy-500/15 relative overflow-hidden">
        <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="absolute -left-10 -bottom-14 w-44 h-44 rounded-full bg-brand-400/20 blur-2xl pointer-events-none" />
        <div className="relative flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-xs font-bold text-navy-50 mb-2.5">
              <Sparkles size={13} /> Practice Command Center
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Good day, {user?.full_name?.split(' ')[0] || 'Counsel'} 👋
            </h1>
            <p className="text-sm text-navy-100/90 mt-1 font-medium">
              {todayLabel} · Live analytics across cases, billing & client sessions
            </p>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <Link to="/app/appointments/book" className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/20 text-white text-sm font-bold transition-all">
              <Calendar size={15} /> Book Session
            </Link>
            <Link to="/app/cases/new" className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white text-navy-700 hover:bg-navy-50 text-sm font-extrabold transition-all shadow-md">
              <Plus size={15} /> New Case
            </Link>
          </div>
        </div>
      </div>

      {/* ── 2. Verification banner ── */}
      {showVerificationBanner && (
        <div className="rounded-2xl border border-brand-200 bg-gradient-to-r from-brand-50 via-brand-50/40 to-white flex items-start sm:items-center gap-4 p-4 shadow-sm">
          <ProgressRing percent={percent} size={48} stroke={4} />
          <div className="flex-1 min-w-0">
            <div className="font-bold text-sm text-brand-900">Profile {percent}% complete — Verification pending</div>
            <p className="text-xs text-brand-800/80 mt-0.5">
              Upload your Bar Association certificate to unlock premium client matching.
            </p>
          </div>
          <Link to="/app/profile/lawyer" className="shrink-0 inline-flex items-center gap-1 text-xs font-bold bg-brand-900 text-white px-4 py-2 rounded-xl hover:bg-brand-800 transition-colors">
            Complete <ArrowRight size={13} />
          </Link>
        </div>
      )}

      {/* ── 3. Primary KPI row ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiTile
          icon={Briefcase} label="Total Cases" value={totalCases} tone="cases"
          badge={`${caseBreak.open || 0} open`}
          sub={`${caseBreak['in progress'] || 0} active · ${closedCasesCount} closed`}
          to="/app/cases"
        />
        <KpiTile
          icon={Calendar} label="Appointments" value={totalAppts} tone="time"
          badge={`${apptBreak.scheduled || 0} scheduled`}
          sub={`${apptBreak.accepted || 0} accepted · ${apptBreak.completed || 0} done`}
          to="/app/appointments"
        />
        <KpiTile
          icon={MessageSquare} label="Consultations" value={totalConsults} tone="comms"
          badge={`${consBreak.pending || consBreak.requested || 0} pending`}
          sub={`${consBreak['in progress'] || 0} active · ${completedConsults} completed`}
          to="/app/consultations"
        />
        <KpiTile
          icon={Receipt} label="Invoices" value={totalInvoices} tone="danger"
          badge={`${invBreak.paid || 0} paid`}
          sub={`${(invBreak.issued || 0) + (invBreak.unpaid || 0)} unpaid · ${invBreak.overdue || 0} overdue`}
          to="/app/invoices"
        />
      </div>

      {/* ── 4. Financial KPI row ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <FinancialTile
          icon={Wallet} label="Wallet Balance" tone="revenue" emphasis
          value={<AmountDisplay amountMinor={walletBalance} />}
          sub="Available to withdraw" to="/app/wallet"
        />
        <FinancialTile
          icon={Clock} label="Outstanding" tone="danger"
          value={<AmountDisplay amountMinor={outstanding} />}
          sub="Issued & unpaid invoices" to="/app/invoices"
        />
        <FinancialTile
          icon={TrendingUp} label="Lifetime Earned" tone="time"
          value={<AmountDisplay amountMinor={lifetimeEarned} />}
          sub="Total collected revenue" to="/app/invoices"
        />
      </div>

      {/* ── 5. Practice Data Insights Strip ── */}
      <PracticeInsightsStrip insights={insights} />

      {/* ── 6. Revenue Analytics (Area / Line / Bar) + Case Status Donut ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <RevenueAnalyticsChart
            data={revenueData}
            lifetimeEarnedMinor={lifetimeEarned}
            outstandingMinor={outstanding}
          />
        </div>
        <ColorfulDonutCard
          title="Case Status"
          subtitle="Distribution across all matters"
          icon={Briefcase}
          accentGradient="from-navy-700 to-navy-800"
          data={caseDonutData}
          colorMap={colorFor}
          labelMap={STATUS_LABEL}
          centerLabel="Cases"
          onSegment={() => navigate('/app/cases')}
          action={<Link to="/app/cases" className="text-xs font-bold text-navy-600 hover:underline">View</Link>}
        />
      </div>

      {/* ── 7. Multi-Line Activity Trend + Monthly Workload Grouped Bar Graph ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PracticeActivityLineChart data={activityData} />
        <MonthlyWorkloadBarChart data={workloadData} />
      </div>

      {/* ── 8. Colorful Pie & Donut Charts Grid ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <ColorfulDonutCard
          title="Invoice Breakdown"
          subtitle="Billing & payment statuses"
          icon={PieIcon}
          accentGradient="from-accent-700 to-accent-800"
          data={invDonutData}
          colorMap={colorFor}
          labelMap={STATUS_LABEL}
          isPie
          onSegment={() => navigate('/app/invoices')}
          action={<Link to="/app/invoices" className="text-xs font-bold text-navy-600 hover:underline">View</Link>}
        />
        <ColorfulDonutCard
          title="Consultation Modes"
          subtitle="Preferred client channels"
          icon={Video}
          accentGradient="from-accent-700 to-accent-800"
          data={modeBreakdown}
          colorMap={modeColor}
          labelMap={CONSULT_MODE_LABEL}
          centerLabel="Sessions"
          onSegment={() => navigate('/app/consultations')}
          action={<Link to="/app/consultations" className="text-xs font-bold text-navy-600 hover:underline">View</Link>}
        />
        <ColorfulDonutCard
          title="Appointment Status"
          subtitle="Scheduling outcomes"
          icon={Calendar}
          accentGradient="from-accent-500 to-navy-600"
          data={apptDonutData}
          colorMap={colorFor}
          labelMap={STATUS_LABEL}
          centerLabel="Appts"
          onSegment={() => navigate('/app/appointments')}
          action={<Link to="/app/appointments" className="text-xs font-bold text-navy-600 hover:underline">View</Link>}
        />
      </div>

      {/* ── 9. Radar Chart + Pipeline & Priority + Ratings ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <PracticeRadarChart metrics={radarMetrics} />
        <PracticePipelineCard stages={pipelineStages} priorities={priorityBars} />
        <RatingsCard ratings={ratings} />
      </div>

      {/* ── 10. Cases needing action + Service offerings ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <CasesNeedingAction cases={caseList} navigate={navigate} />
        </div>
        <ServiceOfferingsCard offerings={offeringList} navigate={navigate} />
      </div>

      {/* ── 11. Verification + Today's Focus + Loyalty ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <VerificationChecklist />
        <TodaySummary appointments={apptList} consultations={consList} invoices={invoiceList} />
        <LoyaltyCard loyalty={loyalty.data} />
      </div>

      {/* ── 12. Upcoming Schedule + Recent Activity ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <UpcomingSchedule appointments={apptList} navigate={navigate} />
        <RecentActivity documents={docList} consultations={consList} invoices={invoiceList} navigate={navigate} />
      </div>

      {/* ── 13. Next Appointment spotlight ── */}
      <div className="bg-gradient-to-r from-ink-900 via-navy-950 to-ink-900 rounded-2xl border border-navy-900/40 shadow-md p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="flex items-center gap-4 flex-1 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-navy-700 to-accent-800 text-white flex items-center justify-center shrink-0 shadow-md">
            <Calendar size={20} />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-widest text-navy-300">Next appointment</div>
            {nextAppt ? (
              <>
                <div className="text-lg font-extrabold text-white truncate mt-1">
                  {nextAppt.customer_name || nextAppt.lawyer_name || nextAppt.customer?.full_name || 'Client'}
                </div>
                <div className="text-sm font-medium text-ink-300 flex items-center gap-1.5 mt-0.5">
                  <Clock size={13} /> {formatDateTime(getApptTime(nextAppt))}
                  <span className="text-ink-500">·</span>
                  <span className="capitalize">{(nextAppt.appointment_type || 'video').replace('_', ' ')}</span>
                </div>
              </>
            ) : (
              <div className="text-sm text-ink-300 mt-1">No upcoming appointments</div>
            )}
          </div>
        </div>
        {nextAppt ? (
          <Button onClick={() => navigate(`/app/appointments/${nextAppt._id || nextAppt.id}`)} className="bg-white text-ink-900 hover:bg-navy-50 shadow-md">
            Join / view details
          </Button>
        ) : (
          <Button variant="ghost" onClick={() => navigate('/app/appointments/book')} className="border border-white/20 text-white hover:bg-white/10">
            Book now
          </Button>
        )}
      </div>

      {/* ── 14. Explore Platform ── */}
      <div>
        <h2 className="text-lg font-extrabold text-ink-900 mb-4">Explore Platform</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: GraduationCap, label: 'CLE Courses',    desc: `${courseList.length} published`,   grad: 'from-accent-700 to-accent-800',  to: '/app/courses' },
            { icon: Mic,           label: 'Events',         desc: `${eventList.length} created`,      grad: 'from-navy-700 to-navy-800',     to: '/app/events' },
            { icon: Scale,         label: 'Legal Services', desc: `${offeringList.length} offerings`, grad: 'from-brand-700 to-brand-800',  to: '/app/service-offerings' },
            { icon: PlayCircle,    label: 'Media Hub',      desc: `${mediaList.length} uploads`,      grad: 'from-navy-700 to-accent-800', to: '/app/media' },
          ].map((x) => (
            <div key={x.label} onClick={() => navigate(x.to)} className={`${CARD_P} flex items-center justify-between cursor-pointer hover:shadow-[0_12px_28px_-8px_rgba(10,46,80,0.16)] hover:-translate-y-0.5 transition-all`}>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${x.grad} text-white flex items-center justify-center shadow-sm`}>
                  <x.icon size={20} strokeWidth={2.2} />
                </div>
                <div>
                  <div className="text-sm font-bold text-ink-900">{x.label}</div>
                  <div className="text-xs text-ink-500 font-medium">{x.desc}</div>
                </div>
              </div>
              <ChevronRight size={16} className="text-ink-500" />
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}
