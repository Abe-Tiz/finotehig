export function TranscriptPanel({ segments }) {
  if (!segments.length) return <div className="card card-body text-ink-500">No transcript yet.</div>;
  return (
    <div className="card card-body space-y-3 overflow-y-auto h-full">
      {segments.map((s, i) => (
        <div key={i} className="border-l-2 border-brand-200 pl-3">
          <div className="text-xs text-ink-500">
            {s.speaker} · {s.at ? new Date(s.at).toLocaleTimeString() : ''}
          </div>
          <p className="mt-1">{s.text}</p>
        </div>
      ))}
    </div>
  );
}