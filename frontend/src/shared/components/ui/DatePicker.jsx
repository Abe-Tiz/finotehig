// src/shared/components/ui/DatePicker.jsx
import { Input } from './Input';

export function DatePicker({ value, onChange, min, max, className = '', ...rest }) {
  return (
    <Input
      type="date"
      value={value || ''}
      min={min}
      max={max}
      onChange={(e) => onChange?.(e.target.value)}
      className={className}
      {...rest}
    />
  );
}

export default DatePicker;