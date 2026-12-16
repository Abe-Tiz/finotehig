import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { formatMinor } from '../../../lib/money';

function monthLabel(ym) {
  const [y, m] = ym.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleString('en', { month: 'short' });
}

export function RevenueAreaChart({ data = [], currency = 'ETB' }) {
  const series = data.map((d) => ({
    month: monthLabel(d.month),
    amount: d.total_minor / 100,
  }));

  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={series} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%"  stopColor="#FF6800" stopOpacity={0.4} />
            <stop offset="95%" stopColor="#FF6800" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
        <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} stroke="#CBD5E1" />
        <YAxis tick={{ fontSize: 12, fill: '#64748B' }} stroke="#CBD5E1"
               tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v} />
        <Tooltip
          formatter={(value) => [`${value.toFixed(2)} ${currency}`, 'Revenue']}
          contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
        />
        <Area type="monotone" dataKey="amount" stroke="#FF6800" strokeWidth={2}
              fill="url(#revGrad)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}