// src/shared/components/ui/TimePicker.jsx
import { Input } from './Input';

export function TimePicker({ value, onChange, className = '', ...rest }) {
  return (
    <Input
      type="time"
      value={value || ''}
      onChange={(e) => onChange?.(e.target.value)}
      className={className}
      {...rest}
    />
  );
}

export default TimePicker;