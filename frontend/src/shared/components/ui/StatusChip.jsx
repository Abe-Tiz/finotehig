import { useTranslation } from 'react-i18next';

const STATUS_TONES = {
  active:      'chip-progress',
  open:        'chip-progress',
  in_progress: 'chip-progress',
  pending:     'chip-hold',
  requested:   'chip-hold',
  on_hold:     'chip-hold',
  draft:       'chip-archived',
  archived:    'chip-archived',
  suspended:   'chip-archived',
  closed:      'chip-closed',
  paid:        'chip-closed',
  approved:    'chip-closed',
  completed:   'chip-closed',
  verified:    'chip-closed',
  rejected:    'chip-archived',
  failed:      'chip-archived',
  void:        'chip-archived',
  cancelled:   'chip-archived',
  declined:    'chip-archived',
};

export function StatusChip({ status }) {
  const { t } = useTranslation();
  if (!status) return <span className="chip chip-archived">—</span>;
  const key = String(status).toLowerCase();
  const cls = STATUS_TONES[key] || 'chip-archived';
  return <span className={`chip ${cls} capitalize`}>{t(`common.status_values.${key}`, { defaultValue: key.replace(/_/g, ' ') })}</span>;
}

export default StatusChip;

