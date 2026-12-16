import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const COLORS = {
  open:        '#3A5070',
  in_progress: '#007D8A',
  on_hold:     '#BF4A00',
  closed:      '#005C66',
  archived:    '#94A3B8',
};

export function CaseStatusDonut({ data = [] }) {
  const series = data
    .filter((d) => d.status !== 'unknown')
    .map((d) => ({ name: d.status.replace('_', ' '), value: d.count, key: d.status }));

  if (!series.length) {
    return (
      <div className="h-[260px] flex items-center justify-center text-sm text-ink-500">
        No cases yet.
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie
          data={series}
          dataKey="value"
          nameKey="name"
          innerRadius={60}
          outerRadius={90}
          paddingAngle={3}
        >
          {series.map((s) => (
            <Cell key={s.key} fill={COLORS[s.key] || '#94A3B8'} />
          ))}
        </Pie>
        <Tooltip
          formatter={(v, n) => [`${v}`, n]}
          contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
        />
        <Legend wrapperStyle={{ fontSize: 12, textTransform: 'capitalize' }} />
      </PieChart>
    </ResponsiveContainer>
  );
}