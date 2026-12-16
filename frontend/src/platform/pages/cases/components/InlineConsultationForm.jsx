import { Input } from '../../../../shared/components/ui/Input';
import { Select } from '../../../../shared/components/ui/Select';
import { usePaymentToggle } from '../../../../store/paymentToggleStore';

const MODES = [
  { value: 'chat',  label: 'Chat' },
  { value: 'voice', label: 'Voice' },
  { value: 'video', label: 'Video' },
];

export function InlineConsultationForm({ value, onChange }) {
  const set = (k, v) => onChange({ ...value, [k]: v });
  const pilot = usePaymentToggle((s) => s.pilot_mode);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="label">Mode</label>
          <Select
            value={value.mode || 'chat'}
            onChange={(e) => set('mode', e.target.value)}
            options={MODES}
          />
        </div>
        <div>
          <label className="label">Fee (minor units)</label>
          <Input
            type="number"
            min="0"
            value={value.fee_minor ?? 0}
            onChange={(e) => set('fee_minor', Number(e.target.value))}
            disabled={pilot}
          />
          {pilot && (
            <p className="helper-text">Free (Pilot) — payments are disabled.</p>
          )}
        </div>
      </div>
    </div>
  );
}