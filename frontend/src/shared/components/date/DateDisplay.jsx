import { fmtDate, fmtDateTime } from '../../../lib/date';

export function DateDisplay({ value, withTime = false, className }) {
  return <span className={className}>{withTime ? fmtDateTime(value) : fmtDate(value)}</span>;
}