export function RatingDistribution({ distribution, total }) {
  return (
    <div className="space-y-1">
      {[5, 4, 3, 2, 1].map((star) => {
        const count = distribution[star] ?? 0;
        const pct = total ? Math.round((count / total) * 100) : 0;
        return (
          <div key={star} className="flex items-center gap-2 text-sm">
            <span className="w-8 text-ink-500">{star}★</span>
            <div className="flex-1 h-2 bg-ink-100 rounded overflow-hidden">
              <div className="h-full bg-warn-400" style={{ width: `${pct}%` }} />
            </div>
            <span className="w-10 text-right text-ink-500 text-xs">{count}</span>
          </div>
        );
      })}
    </div>
  );
}