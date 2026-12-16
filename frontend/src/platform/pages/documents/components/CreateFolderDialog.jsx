// src/platform/pages/documents/components/CreateFolderDialog.jsx
import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { useCreateFolder } from '../../../../hooks/queries/useDocumentsQuery';
import { Modal } from '../../../../shared/components/ui/Modal';
import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';

export function CreateFolderDialog({ open, onClose, parentId = null }) {
  const create = useCreateFolder();
  const [name, setName] = useState('');

  useEffect(() => {
    if (open) setName('');
  }, [open]);

  const onSubmit = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return toast.error('Folder name is required');

    try {
      await create.mutateAsync({
        name: trimmed,
        parent_folder_id: parentId || undefined,
      });
      toast.success('Folder created');
      onClose?.();
    } catch (err) {
      const code = err?.response?.data?.error?.code;
      const msg = err?.response?.data?.error?.message;

      if (code === 'duplicate_resource') {
        toast.error('A folder with that name already exists here.');
      } else if (code === 'validation_error') {
        toast.error(msg || 'Invalid folder name');
      } else {
        toast.error(msg || 'Failed to create folder');
      }
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="New folder" size="sm">
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label">Folder name</label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Contracts"
            autoFocus
            required
            disabled={create.isPending}
          />
        </div>

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={create.isPending}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={create.isPending || !name.trim()}>
            {create.isPending ? 'Creating…' : 'Create folder'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}