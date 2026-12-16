// src/shared/components/ui/Radio.jsx
export function Radio({ checked, onChange, label, name, value, disabled, className = '' }) {
  return (
    <label className={`inline-flex items-center gap-2 text-sm text-navy-900 ${disabled ? 'opacity-50' : 'cursor-pointer'} ${className}`}>
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.checked)}
        className="accent-brand-500"
      />
      {label}
    </label>
  );
}

export function RadioGroup({ value, onChange, options = [], name, className = '' }) {
  return (
    <div className={`space-y-2 ${className}`}>
      {options.map((o) => (
        <Radio
          key={o.value}
          name={name}
          value={o.value}
          label={o.label}
          checked={value === o.value}
          onChange={() => onChange?.(o.value)}
        />
      ))}
    </div>
  );
}

export default Radio;