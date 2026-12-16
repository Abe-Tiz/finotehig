export function TermsAcceptCheckbox({ checked, onChange, required = true }) {
  return (
    <div className="flex items-start gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl">
      <input
        type="checkbox"
        id="terms"
        checked={checked}
        onChange={onChange}
        required={required}
        className="mt-1 w-4 h-4 text-brand-700 rounded border-slate-300 focus:ring-brand-500"
      />
      <label htmlFor="terms" className="text-sm text-slate-600 leading-tight">
        I agree to the <span className="font-bold text-slate-900">Terms of Service</span> and understand that this request will be reviewed by the lawyer before any payment is processed.
      </label>
    </div>
  );
}