import { useState } from 'react';
import toast from 'react-hot-toast';

import { Modal } from '../../../shared/components/ui/Modal';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { useUploadCredential } from '../../../hooks/queries/useCredentialsQuery';

const TYPES = [
  ['license', 'Bar license'],
  ['degree', 'Degree'],
  ['specialization', 'Specialization'],
  ['cle', 'CLE certificate'],
];

export function CredentialUploadDialog({ open, onClose }) {
  const upload = useUploadCredential();
  const [file, setFile] = useState(null);
  const [form, setForm] = useState({
    credential_type: 'license',
    title: '',
    issuing_institution: '',
    issue_date: '',
    expiry_date: '',
  });

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    if (!file) return toast.error('File required');
    const fd = new FormData();
    fd.append('file', file);
    Object.entries(form).forEach(([k, v]) => {
      if (v) fd.append(k, v);
    });
    try {
      await upload.mutateAsync(fd);
      toast.success('Uploaded — pending verification');
      onClose?.();
      setForm({
        credential_type: 'license',
        title: '',
        issuing_institution: '',
        issue_date: '',
        expiry_date: '',
      });
      setFile(null);
    } catch (err) {
      toast.error(err?.message || 'Upload failed');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Upload credential" size="lg">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label">File (PDF / JPG / PNG)</label>
          <input
            type="file"
            accept="application/pdf,image/*"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="input"
          />
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="label">Type</label>
            <select
              className="input"
              value={form.credential_type}
              onChange={(e) => set('credential_type', e.target.value)}
            >
              {TYPES.map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Title</label>
            <Input
              value={form.title}
              onChange={(e) => set('title', e.target.value)}
              placeholder="LLB — Bachelor of Laws"
              required
            />
          </div>
          <div>
            <label className="label">Issuing institution</label>
            <Input
              value={form.issuing_institution}
              onChange={(e) => set('issuing_institution', e.target.value)}
              placeholder="Addis Ababa University"
              required
            />
          </div>
          <div>
            <label className="label">Issue date</label>
            <Input
              type="date"
              value={form.issue_date}
              onChange={(e) => set('issue_date', e.target.value)}
            />
          </div>
          <div>
            <label className="label">Expiry date</label>
            <Input
              type="date"
              value={form.expiry_date}
              onChange={(e) => set('expiry_date', e.target.value)}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={upload.isPending}>
            {upload.isPending ? 'Uploading…' : 'Upload'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}