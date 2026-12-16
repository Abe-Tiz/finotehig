export function StorageModeBadge({ mode }) {
  if (!mode) return null;
  return <span className="chip chip-archived">{mode === 'upload' ? 'Uploaded' : 'Linked'}</span>;
}