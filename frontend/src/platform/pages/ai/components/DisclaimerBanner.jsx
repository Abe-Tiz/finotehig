export function DisclaimerBanner({ compact = false }) {
  if (compact) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
        <strong>Important:</strong> AI output is a draft aid, not legal advice.
      </div>
    );
  }
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <strong>Important:</strong> AI output is a draft aid, not legal advice.
      Always verify content before using it in a real matter.
    </div>
  );
}