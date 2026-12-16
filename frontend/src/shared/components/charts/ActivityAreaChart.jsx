import { AreaChart, Area, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid } from 'recharts';

function dayLabel(iso) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function ActivityAreaChart({ data = [] }) {
  const series = data.map((d) => ({
    day: dayLabel(d.date),
    consultations: d.consultations,
    appointments: d.appointments,
  }));

  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={series} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="cGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%"  stopColor="#FF6800" stopOpacity={0.35} />
            <stop offset="95%" stopColor="#FF6800" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="aGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%"  stopColor="#007D8A" stopOpacity={0.35} />
            <stop offset="95%" stopColor="#007D8A" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
        <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#64748B' }} stroke="#CBD5E1" interval={4} />
        <YAxis tick={{ fontSize: 12, fill: '#64748B' }} stroke="#CBD5E1" />
        <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Area type="monotone" dataKey="consultations" stroke="#FF6800" strokeWidth={2}
              fill="url(#cGrad)" name="Consultations" />
        <Area type="monotone" dataKey="appointments" stroke="#007D8A" strokeWidth={2}
              fill="url(#aGrad)" name="Appointments" />
      </AreaChart>
    </ResponsiveContainer>
  );
}