export function ConsentCheckbox({ checked, onChange }) {
  return (
    <label className="flex items-center gap-2 text-sm bg-amber-50 border border-amber-200 rounded px-3 py-2">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>I consent to this session being recorded and transcribed for the record.</span>
    </label>
  );
}