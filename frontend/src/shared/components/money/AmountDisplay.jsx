import { formatMinor } from '../../../lib/money';

export function AmountDisplay({ amountMinor = 0, currency = 'ETB', className }) {
  return <span className={className}>{formatMinor(amountMinor, currency)}</span>;
}