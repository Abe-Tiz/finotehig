import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';

import { useAddNote } from '../../../../hooks/queries/useCasesQuery';
import { Modal } from '../../../../shared/components/ui/Modal';
import { Button } from '../../../../shared/components/ui/Button';
import { Textarea } from '../../../../shared/components/ui/Textarea';

export function AddNoteDialog({ open, onClose, caseId }) {
  const addNote = useAddNote();
  const [content, setContent] = useState('');
  const [isPrivate, setIsPrivate] = useState(true);

  useEffect(() => {
    if (open) {
      setContent('');
      setIsPrivate(true);
    }
  }, [open]);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!content.trim()) return toast.error('Note cannot be empty');
    try {
      await addNote.mutateAsync({
        id: caseId,
        body: { content: content.trim(), is_private: isPrivate },
      });
      toast.success('Note added');
      onClose?.();
    } catch (err) {
      toast.error(err?.message || 'Failed to add note');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add note" size="md">
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label">Note</label>
          <Textarea
            rows={5}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Internal memo, observation, next step…"
            required
          />
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={isPrivate}
            onChange={(e) => setIsPrivate(e.target.checked)}
          />
          Private — visible only to you
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={addNote.isPending || !content.trim()}>
            {addNote.isPending ? 'Saving…' : 'Add note'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}