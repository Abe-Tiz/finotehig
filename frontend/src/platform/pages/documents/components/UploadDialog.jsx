import { useState } from 'react';
import toast from 'react-hot-toast';
import { useUploadDocument } from '../../../../hooks/queries/useDocumentsQuery';
import { Modal } from '../../../../shared/components/ui/Modal';
import { Button } from '../../../../shared/components/ui/Button';

export function UploadDialog({ open, onClose }) {
  const upload = useUploadDocument();
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(0);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!file) return toast.error('Choose a file first');
    const fd = new FormData();
    fd.append('file', file);
    try {
      await upload.mutateAsync({
        formData: fd,
        onUploadProgress: (evt) => setProgress(Math.round((evt.loaded / evt.total) * 100)),
      });
      toast.success('Uploaded');
      setFile(null); setProgress(0);
      onClose?.();
    } catch (err) { toast.error(err?.message || 'Upload failed'); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Upload document" size="md">
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label">File</label>
          <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} className="input" />
        </div>
        {progress > 0 && (
          <div className="h-2 bg-ink-100 rounded overflow-hidden">
            <div className="h-full bg-brand-500" style={{ width: `${progress}%` }} />
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={!file || upload.isPending}>
            {upload.isPending ? 'Uploading…' : 'Upload'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}