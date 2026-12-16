// src/platform/pages/cases/components/ChangeStatusDialog.jsx
import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';

import { useChangeCaseStatus } from '../../../../hooks/queries/useCasesQuery';
import { Modal } from '../../../../shared/components/ui/Modal';
import { Button } from '../../../../shared/components/ui/Button';
import { Select } from '../../../../shared/components/ui/Select';
import { Textarea } from '../../../../shared/components/ui/Textarea';

const STATUSES = [
  { value: 'open',        label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'on_hold',     label: 'On hold' },
  { value: 'closed',      label: 'Closed' },
  { value: 'archived',    label: 'Archived' },
];

export function ChangeStatusDialog({ open, onClose, caseId, currentStatus }) {
  const changeStatus = useChangeCaseStatus();
  const [status, setStatus] = useState(currentStatus || 'open');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) {
      setStatus(currentStatus || 'open');
      setReason('');
    }
  }, [open, currentStatus]);

  const onSubmit = async (e) => {
    e.preventDefault();
    try {
      await changeStatus.mutateAsync({
        id: caseId,
        body: { status, reason: reason.trim() || undefined },
      });
      toast.success('Status updated');
      onClose?.();
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || 'Failed to change status');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Change case status" size="md">
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label">New status</label>
          <Select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            options={STATUSES}
          />
        </div>

        <div>
          <label className="label">Reason (optional)</label>
          <Textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Client settled out of court"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={changeStatus.isPending}>
            {changeStatus.isPending ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}