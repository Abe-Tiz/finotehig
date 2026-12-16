// src/platform/pages/dashboard/components/LawyerCharts.jsx
import { useState, useMemo } from 'react';
import {
  ResponsiveContainer, Tooltip, CartesianGrid, XAxis, YAxis,
  AreaChart, Area, LineChart, Line, BarChart, Bar,
  PieChart, Pie, Cell, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  Legend,
} from 'recharts';
import {
  TrendingUp, BarChart3, Activity, PieChart as PieIcon,
  Radar as RadarIcon, Layers, Sparkles,
} from 'lucide-react';
import { AmountDisplay } from '../../../../shared/components/money/AmountDisplay';

/* ══════════════════════════════════════════════════════════════
 * Vibrant Chart Palettes & Tooltip
 * ══════════════════════════════════════════════════════════════ */
const CHART_PALETTE = [
  '#16314A', // navy
  '#005C66', // success
  '#993B00', // warning
  '#BF4A00', // brand
  '#007D8A', // accent
  '#005C66', // accent deep
  '#16314A', // danger
  '#3A5070', // navy muted
];

const TOOLTIP_STYLE = {
  backgroundColor: 'rgba(6, 27, 48, 0.94)',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: 12,
  boxShadow: '0 16px 32px -8px rgba(6, 27, 48, 0.35)',
  color: '#F8FAFC',
  fontSize: 12,
  fontWeight: 600,
  padding: '10px 14px',
};

const LABEL_CLS = 'text-[11px] font-bold text-ink-500 uppercase tracking-widest';

function EmptyChart({ icon: Icon = TrendingUp, title = 'No data yet', subtitle = 'Data will appear as activity grows.', gradient = 'from-navy-50 to-accent-50 text-navy-500' }) {
  return (
    <div className="h-60 flex flex-col items-center justify-center text-center px-4">
      <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${gradient} flex items-center justify-center mb-3 shadow-sm`}>
        <Icon size={22} />
      </div>
      <p className="text-sm font-bold text-ink-700">{title}</p>
      <p className="text-xs text-ink-500 mt-1 max-w-[240px]">{subtitle}</p>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
 * 1. Interactive Revenue & Billing Chart (Area / Line / Bar)
 * ══════════════════════════════════════════════════════════════ */
export function RevenueAnalyticsChart({ data = [], lifetimeEarnedMinor = 0, outstandingMinor = 0 }) {
  const [chartType, setChartType] = useState('area'); // 'area' | 'line' | 'bar'

  const hasValues = useMemo(
    () => data.some((d) => (d.paid || 0) > 0 || (d.billed || 0) > 0),
    [data]
  );

  const formatted = useMemo(() => data.map((d) => {
    const parts = String(d.month || '').split('-');
    let shortMonth = d.month;
    if (parts.length === 2) {
      const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, 1);
      if (!Number.isNaN(dt.getTime())) {
        shortMonth = dt.toLocaleDateString('en-US', { month: 'short' });
      }
    }
    return { ...d, label: shortMonth };
  }), [data]);

  return (
    <div className="bg-white rounded-2xl border border-ink-200/80 shadow-[0_4px_20px_-4px_rgba(10,46,80,0.08)] p-6 relative overflow-hidden">
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-brand-400 via-accent-500 to-navy-500" />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-brand-700 to-brand-800 text-white flex items-center justify-center shadow-sm">
              <TrendingUp size={16} />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-ink-900">Revenue & Billing Trend · 12 Months</h3>
              <p className="text-xs text-ink-500 font-medium">Collected vs. billed volume (ETB)</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-4 text-right mr-1">
            <div>
              <div className={LABEL_CLS}>Collected</div>
              <div className="text-sm font-extrabold text-accent-700 tabular-nums">
                <AmountDisplay amountMinor={lifetimeEarnedMinor} />
              </div>
            </div>
            <div>
              <div className={LABEL_CLS}>Outstanding</div>
              <div className="text-sm font-extrabold text-navy-700 tabular-nums">
                <AmountDisplay amountMinor={outstandingMinor} />
              </div>
            </div>
          </div>

          <div className="inline-flex rounded-xl bg-ink-100 p-1">
            {[
              { id: 'area', label: 'Area' },
              { id: 'line', label: 'Line' },
              { id: 'bar', label: 'Bar' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setChartType(t.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                  chartType === t.id
                    ? 'bg-white text-navy-600 shadow-sm'
                    : 'text-ink-500 hover:text-ink-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {!hasValues ? (
        <EmptyChart
          icon={TrendingUp}
          title="No revenue activity yet"
          subtitle="Monthly collected and billed revenue will plot here once invoices are issued."
          gradient="from-brand-50 to-brand-100 text-brand-800"
        />
      ) : (
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'area' ? (
              <AreaChart data={formatted} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="paidGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#005C66" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#005C66" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="billedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#993B00" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#993B00" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b', fontWeight: 600 }} dy={8} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b', fontWeight: 500 }} width={48} />
                <Tooltip contentStyle={TOOLTIP_STYLE} itemStyle={{ color: '#F8FAFC' }} labelStyle={{ color: '#CBD5E1', marginBottom: 4 }} formatter={(v, name) => [`ETB ${Number(v).toLocaleString()}`, name]} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12, fontWeight: 600, paddingTop: 8 }} />
                <Area type="monotone" dataKey="billed" name="Billed" stroke="#993B00" strokeWidth={2.5} fill="url(#billedGrad)" dot={{ r: 2.5, fill: '#fff', stroke: '#993B00', strokeWidth: 2 }} />
                <Area type="monotone" dataKey="paid" name="Collected" stroke="#005C66" strokeWidth={2.5} fill="url(#paidGrad)" dot={{ r: 3, fill: '#fff', stroke: '#005C66', strokeWidth: 2 }} activeDot={{ r: 5 }} />
              </AreaChart>
            ) : chartType === 'line' ? (
              <LineChart data={formatted} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b', fontWeight: 600 }} dy={8} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b', fontWeight: 500 }} width={48} />
                <Tooltip contentStyle={TOOLTIP_STYLE} itemStyle={{ color: '#F8FAFC' }} labelStyle={{ color: '#CBD5E1', marginBottom: 4 }} formatter={(v, name) => [`ETB ${Number(v).toLocaleString()}`, name]} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12, fontWeight: 600, paddingTop: 8 }} />
                <Line type="monotone" dataKey="billed" name="Billed" stroke="#993B00" strokeWidth={3} dot={{ r: 3.5, fill: '#993B00', stroke: '#fff', strokeWidth: 2 }} activeDot={{ r: 6 }} />
                <Line type="monotone" dataKey="paid" name="Collected" stroke="#005C66" strokeWidth={3} dot={{ r: 3.5, fill: '#005C66', stroke: '#fff', strokeWidth: 2 }} activeDot={{ r: 6 }} />
              </LineChart>
            ) : (
              <BarChart data={formatted} margin={{ top: 10, right: 8, left: -12, bottom: 0 }} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b', fontWeight: 600 }} dy={8} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b', fontWeight: 500 }} width={48} />
                <Tooltip contentStyle={TOOLTIP_STYLE} itemStyle={{ color: '#F8FAFC' }} labelStyle={{ color: '#CBD5E1', marginBottom: 4 }} formatter={(v, name) => [`ETB ${Number(v).toLocaleString()}`, name]} cursor={{ fill: 'rgba(10,46,80,0.06)' }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12, fontWeight: 600, paddingTop: 8 }} />
                <Bar dataKey="billed" name="Billed" fill="#993B00" radius={[6, 6, 0, 0]} maxBarSize={20} />
                <Bar dataKey="paid" name="Collected" fill="#005C66" radius={[6, 6, 0, 0]} maxBarSize={20} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
 * 2. Multi-Line Practice Activity Graph (7D / 14D / 30D)
 * ══════════════════════════════════════════════════════════════ */
export function PracticeActivityLineChart({ data = [] }) {
  const [days, setDays] = useState(14);

  const sliced = useMemo(() => {
    const slice = data.slice(-days);
    return slice.map((d) => {
      const dt = new Date(d.date);
      const label = Number.isNaN(dt.getTime())
        ? d.date
        : dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      return { ...d, label };
    });
  }, [data, days]);

  const hasActivity = sliced.some((d) => (d.consultations || 0) + (d.appointments || 0) + (d.cases || 0) > 0);

  return (
    <div className="bg-white rounded-2xl border border-ink-200/80 shadow-[0_4px_20px_-4px_rgba(10,46,80,0.08)] p-6 relative overflow-hidden">
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-navy-500 via-accent-500 to-navy-500" />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-navy-700 to-accent-800 text-white flex items-center justify-center shadow-sm">
            <Activity size={16} />
          </span>
          <div>
            <h3 className="text-sm font-extrabold text-ink-900">Daily Practice Activity</h3>
            <p className="text-xs text-ink-500 font-medium">Appointments, consultations & new cases</p>
          </div>
        </div>

        <div className="inline-flex rounded-xl bg-ink-100 p-1 self-start sm:self-auto">
          {[7, 14, 30].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                days === d
                  ? 'bg-white text-accent-800 shadow-sm'
                  : 'text-ink-500 hover:text-ink-800'
              }`}
            >
              {d}D
            </button>
          ))}
        </div>
      </div>

      {!hasActivity ? (
        <EmptyChart
          icon={Activity}
          title={`No activity in last ${days} days`}
          subtitle="Appointments, consultations, and new cases will appear on this line graph."
          gradient="from-navy-50 to-accent-100 text-accent-800"
        />
      ) : (
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={sliced} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b', fontWeight: 600 }} dy={8} minTickGap={16} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b', fontWeight: 500 }} width={36} />
              <Tooltip contentStyle={TOOLTIP_STYLE} itemStyle={{ color: '#F8FAFC' }} labelStyle={{ color: '#CBD5E1', marginBottom: 4 }} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12, fontWeight: 600, paddingTop: 8 }} />
              <Line type="monotone" dataKey="appointments" name="Appointments" stroke="#3A5070" strokeWidth={2.5} dot={{ r: 3, fill: '#3A5070', stroke: '#fff', strokeWidth: 1.5 }} activeDot={{ r: 5 }} />
              <Line type="monotone" dataKey="consultations" name="Consultations" stroke="#005C66" strokeWidth={2.5} dot={{ r: 3, fill: '#005C66', stroke: '#fff', strokeWidth: 1.5 }} activeDot={{ r: 5 }} />
              <Line type="monotone" dataKey="cases" name="New Cases" stroke="#BF4A00" strokeWidth={2.5} dot={{ r: 3, fill: '#BF4A00', stroke: '#fff', strokeWidth: 1.5 }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
 * 3. Monthly Workload Grouped Bar Chart
 * ══════════════════════════════════════════════════════════════ */
export function MonthlyWorkloadBarChart({ data = [] }) {
  const recent = useMemo(() => data.slice(-6).map((d) => {
    const parts = String(d.month || '').split('-');
    let label = d.month;
    if (parts.length === 2) {
      const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, 1);
      if (!Number.isNaN(dt.getTime())) label = dt.toLocaleDateString('en-US', { month: 'short' });
    }
    return { ...d, label };
  }), [data]);

  const hasData = recent.some((d) => (d.cases || 0) + (d.consultations || 0) + (d.appointments || 0) > 0);

  return (
    <div className="bg-white rounded-2xl border border-ink-200/80 shadow-[0_4px_20px_-4px_rgba(10,46,80,0.08)] p-6 relative overflow-hidden">
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-accent-500 via-navy-500 to-accent-500" />
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-accent-800 to-navy-800 text-white flex items-center justify-center shadow-sm">
            <BarChart3 size={16} />
          </span>
          <div>
            <h3 className="text-sm font-extrabold text-ink-900">Monthly Workload · Last 6 Months</h3>
            <p className="text-xs text-ink-500 font-medium">Cases, consultations & appointments volume</p>
          </div>
        </div>
      </div>

      {!hasData ? (
        <EmptyChart
          icon={BarChart3}
          title="No monthly workload yet"
          subtitle="Your monthly volume comparison will appear here."
          gradient="from-accent-50 to-navy-100 text-navy-600"
        />
      ) : (
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={recent} margin={{ top: 10, right: 8, left: -20, bottom: 0 }} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b', fontWeight: 600 }} dy={8} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b', fontWeight: 500 }} width={36} />
              <Tooltip contentStyle={TOOLTIP_STYLE} itemStyle={{ color: '#F8FAFC' }} labelStyle={{ color: '#CBD5E1', marginBottom: 4 }} cursor={{ fill: 'rgba(10,46,80,0.06)' }} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12, fontWeight: 600, paddingTop: 8 }} />
              <Bar dataKey="cases" name="Cases" fill="#16314A" radius={[6, 6, 0, 0]} maxBarSize={22} />
              <Bar dataKey="consultations" name="Consultations" fill="#BF4A00" radius={[6, 6, 0, 0]} maxBarSize={22} />
              <Bar dataKey="appointments" name="Appointments" fill="#007D8A" radius={[6, 6, 0, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
 * 4. Colorful Pie / Donut Chart Card
 * ══════════════════════════════════════════════════════════════ */
export function ColorfulDonutCard({
  title,
  subtitle,
  icon: Icon = PieIcon,
  accentGradient = 'from-navy-500 to-navy-600',
  data = [],
  colorMap,
  labelMap = {},
  centerLabel = 'Total',
  isPie = false,
  onSegment,
  action,
}) {
  const total = data.reduce((s, x) => s + (x.count || 0), 0);
  const getColor = (status, idx) => (colorMap ? colorMap(status) : CHART_PALETTE[idx % CHART_PALETTE.length]);
  const getLabel = (status) => labelMap[status] || status;

  return (
    <div className="bg-white rounded-2xl border border-ink-200/80 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] p-5 flex flex-col h-full">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5">
          <span className={`w-8 h-8 rounded-xl bg-gradient-to-br ${accentGradient} text-white flex items-center justify-center shadow-sm shrink-0`}>
            <Icon size={15} />
          </span>
          <div>
            <h3 className="text-sm font-extrabold text-ink-900 leading-tight">{title}</h3>
            {subtitle && <p className="text-[11px] text-ink-500 font-medium">{subtitle}</p>}
          </div>
        </div>
        {action}
      </div>

      {total === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
          <div className="w-10 h-10 rounded-xl bg-ink-100 text-ink-500 flex items-center justify-center mb-2">
            <Icon size={18} />
          </div>
          <p className="text-xs font-semibold text-ink-500">No records yet</p>
        </div>
      ) : (
        <>
          <div className="relative h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="count"
                  nameKey="status"
                  innerRadius={isPie ? 0 : 48}
                  outerRadius={70}
                  paddingAngle={isPie ? 2 : 3}
                  cornerRadius={isPie ? 2 : 5}
                  stroke="none"
                  onClick={(d) => onSegment?.(d.status)}
                  style={{ cursor: onSegment ? 'pointer' : 'default' }}
                >
                  {data.map((entry, idx) => (
                    <Cell key={entry.status || idx} fill={getColor(entry.status, idx)} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  itemStyle={{ color: '#F8FAFC' }}
                  formatter={(v, n) => [`${v} (${Math.round((v / total) * 100)}%)`, getLabel(n)]}
                />
              </PieChart>
            </ResponsiveContainer>
            {!isPie && (
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-[10px] font-bold uppercase tracking-wider text-ink-500">{centerLabel}</span>
                <span className="text-2xl font-extrabold text-ink-900 tabular-nums leading-tight">{total}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-1.5 mt-2 pt-3 border-t border-ink-100">
            {data.map((item, idx) => {
              const pct = Math.round((item.count / total) * 100);
              const c = getColor(item.status, idx);
              return (
                <button
                  key={item.status}
                  type="button"
                  onClick={() => onSegment?.(item.status)}
                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-ink-50 hover:bg-ink-100 text-[11px] font-bold text-ink-700 transition-colors"
                >
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: c }} />
                  <span className="capitalize">{getLabel(item.status)}</span>
                  <span className="text-ink-500 tabular-nums">{item.count} ({pct}%)</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
 * 5. Practice Health & Client Satisfaction Radar Chart
 * ══════════════════════════════════════════════════════════════ */
export function PracticeRadarChart({ metrics = [] }) {
  const hasAny = metrics.some((m) => m.score > 0);

  return (
    <div className="bg-white rounded-2xl border border-ink-200/80 shadow-[0_4px_20px_-4px_rgba(0,188,209,0.08)] p-6 relative overflow-hidden h-full flex flex-col">
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-accent-500 via-accent-500 to-navy-500" />
      <div className="flex items-center gap-2.5 mb-2">
        <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-accent-700 to-accent-800 text-white flex items-center justify-center shadow-sm">
          <RadarIcon size={16} />
        </span>
        <div>
          <h3 className="text-sm font-extrabold text-ink-900">Practice Performance Radar</h3>
          <p className="text-xs text-ink-500 font-medium">Multi-dimensional practice health (0–100)</p>
        </div>
      </div>

      {!hasAny ? (
        <EmptyChart
          icon={RadarIcon}
          title="Performance radar warming up"
          subtitle="Complete cases, consultations, and invoices to populate your practice radar."
          gradient="from-accent-50 to-accent-100 text-accent-800"
        />
      ) : (
        <div className="flex-1 min-h-[240px]">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="72%" data={metrics}>
              <PolarGrid stroke="#e2e8f0" />
              <PolarAngleAxis dataKey="axis" tick={{ fill: '#475569', fontSize: 11, fontWeight: 700 }} />
              <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 10 }} />
              <Tooltip contentStyle={TOOLTIP_STYLE} itemStyle={{ color: '#F8FAFC' }} formatter={(v) => [`${v}%`, 'Score']} />
              <Radar
                name="Practice Score"
                dataKey="score"
                stroke="#005C66"
                strokeWidth={2.5}
                fill="#005C66"
                fillOpacity={0.32}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
 * 6. Practice Conversion Funnel & Case Priority Bars
 * ══════════════════════════════════════════════════════════════ */
export function PracticePipelineCard({ stages = [], priorities = [] }) {
  const maxStage = Math.max(1, ...stages.map((s) => s.count || 0));
  const totalPriority = priorities.reduce((s, p) => s + (p.count || 0), 0);

  return (
    <div className="bg-white rounded-2xl border border-ink-200/80 shadow-[0_4px_20px_-4px_rgba(0,92,102,0.08)] p-6 relative overflow-hidden h-full flex flex-col justify-between">
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-accent-500 via-accent-500 to-accent-500" />
      <div>
        <div className="flex items-center gap-2.5 mb-4">
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-accent-700 to-accent-800 text-white flex items-center justify-center shadow-sm">
            <Layers size={16} />
          </span>
          <div>
            <h3 className="text-sm font-extrabold text-ink-900">Practice Pipeline & Case Priority</h3>
            <p className="text-xs text-ink-500 font-medium">Client journey & workload urgency</p>
          </div>
        </div>

        <div className="space-y-3">
          {stages.map((st) => {
            const widthPct = st.count > 0 ? Math.max(10, Math.round((st.count / maxStage) * 100)) : 4;
            return (
              <div key={st.label}>
                <div className="flex items-center justify-between text-xs font-bold mb-1">
                  <span className="text-ink-700">{st.label}</span>
                  <span className="text-ink-900 tabular-nums">{st.count}</span>
                </div>
                <div className="h-3 bg-ink-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${st.gradient} transition-all duration-500`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-6 pt-4 border-t border-ink-100">
        <div className="flex items-center justify-between mb-2">
          <span className={LABEL_CLS}>Case Priority Mix</span>
          <span className="text-[11px] font-bold text-ink-500">{totalPriority} total</span>
        </div>
        {totalPriority === 0 ? (
          <div className="text-xs text-ink-500">No prioritized cases yet.</div>
        ) : (
          <div className="space-y-2">
            <div className="h-3 w-full rounded-full overflow-hidden flex bg-ink-100">
              {priorities.map((p) => (
                <div
                  key={p.label}
                  style={{ width: `${(p.count / totalPriority) * 100}%`, background: p.color }}
                  title={`${p.label}: ${p.count}`}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-3">
              {priorities.map((p) => (
                <span key={p.label} className="inline-flex items-center gap-1.5 text-[11px] font-bold text-ink-600">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: p.color }} />
                  {p.label}: <span className="text-ink-900 tabular-nums">{p.count}</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
 * 7. Practice Data Insights Strip
 * ══════════════════════════════════════════════════════════════ */
export function PracticeInsightsStrip({ insights = [] }) {
  if (!insights.length) return null;
  const tones = {
    brand: {
      border: 'border-t-brand-500',
      badge: 'border-brand-200 bg-brand-50 text-brand-800',
    },
    navy: {
      border: 'border-t-navy-700',
      badge: 'border-navy-200 bg-navy-50 text-navy-800',
    },
    accent: {
      border: 'border-t-accent-700',
      badge: 'border-accent-200 bg-accent-50 text-accent-800',
    },
    ink: {
      border: 'border-t-ink-500',
      badge: 'border-ink-200 bg-ink-100 text-ink-800',
    },
  };

  return (
    <section className="rounded-2xl border border-ink-200 bg-white p-5 shadow-card">
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-800">
          <Sparkles size={14} />
        </span>
        <div>
          <h2 className="text-sm font-bold text-navy-900">Practice Data Insights</h2>
          <p className="mt-0.5 text-xs text-ink-600">A quick view of your practice performance</p>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {insights.map((ins) => (
          <div
            key={ins.label}
            className={`rounded-xl border border-t-4 border-ink-200 bg-white p-4 shadow-sm ${tones[ins.tone]?.border || tones.ink.border}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-ink-600">{ins.label}</span>
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${tones[ins.tone]?.badge || tones.ink.badge}`}>
                {ins.badge}
              </span>
            </div>
            <div className="mt-2 text-2xl font-extrabold leading-tight text-navy-900 tabular-nums">{ins.value}</div>
            <div className="mt-1.5 text-xs leading-relaxed text-ink-600">{ins.detail}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
