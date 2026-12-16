// src/shared/components/ui/ConfirmDialog.jsx
import { useTranslation } from 'react-i18next';
import { Dialog } from './Dialog';
import { Button } from './Button';

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Are you sure?',
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  loading = false,
}) {
  const { t } = useTranslation();
  const displayTitle = title === 'Are you sure?' ? t('common.are_you_sure') : title;
  const displayConfirm = confirmLabel === 'Confirm' ? t('common.confirm') : confirmLabel;
  const displayCancel = cancelLabel === 'Cancel' ? t('common.cancel') : cancelLabel;
  return (
    <Dialog open={open} onClose={onClose} title={displayTitle} size="sm">
      {description && (
        <p className="text-sm text-ink-700">{description}</p>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose} disabled={loading}>
          {displayCancel}
        </Button>
        <Button
          variant={danger ? 'danger' : 'primary'}
          onClick={onConfirm}
          disabled={loading}
        >
          {loading ? t('common.working') : displayConfirm}
        </Button>
      </div>
    </Dialog>
  );
}

export default ConfirmDialog;
