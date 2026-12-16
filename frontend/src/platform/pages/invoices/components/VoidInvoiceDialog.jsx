import { useState } from 'react';
import toast from 'react-hot-toast';
import { useVoidInvoice } from '../../../../hooks/queries/useInvoicesQuery';
import { Modal } from '../../../../shared/components/ui/Modal';
import { Button } from '../../../../shared/components/ui/Button';

export function VoidInvoiceDialog({ open, onClose, invoiceId }) {
  const voidIt = useVoidInvoice();
  const [reason, setReason] = useState('');

  const onVoid = async () => {
    if (reason.trim().length < 3) return toast.error('Reason required');
    try {
      await voidIt.mutateAsync({ id: invoiceId, body: { reason: reason.trim() } });
      toast.success('Voided');
      onClose?.();
      setReason('');
    } catch (e) { toast.error(e?.message || 'Failed to void'); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Void invoice" size="sm">
      <div className="space-y-4">
        <p className="text-sm text-ink-500">This cannot be undone.</p>
        <textarea className="input min-h-[80px]" placeholder="Reason for voiding"
          value={reason} onChange={(e) => setReason(e.target.value)} />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="danger" onClick={onVoid} disabled={voidIt.isPending}>
            {voidIt.isPending ? 'Voiding…' : 'Void invoice'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}