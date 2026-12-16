export function ExternalSourceBadge({ source }) {
  if (!source) return null;
  return <span className="chip chip-progress">{source.charAt(0).toUpperCase() + source.slice(1)}</span>;
}