import { useState } from 'react';
import toast from 'react-hot-toast';

import { Modal } from '../../../shared/components/ui/Modal';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { useLinkCredential } from '../../../hooks/queries/useCredentialsQuery';

const TYPES = [
  ['license', 'Bar license'],
  ['degree', 'Degree'],
  ['specialization', 'Specialization'],
  ['cle', 'CLE'],
];
const SOURCES = [
  'credly', 'linkedin', 'coursera', 'edx', 'udemy',
  'university', 'bar_association', 'other',
];

export function CredentialLinkDialog({ open, onClose }) {
  const link = useLinkCredential();
  const [form, setForm] = useState({
    credential_type: 'cle',
    title: '',
    issuing_institution: '',
    external_url: '',
    external_source: 'credly',
    credential_id_external: '',
    issue_date: '',
  });

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    try {
      await link.mutateAsync(form);
      toast.success('Linked — pending verification');
      onClose?.();
    } catch (err) {
      toast.error(err?.message || 'Failed to link');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Register external credential" size="lg">
      <form onSubmit={submit} className="space-y-4">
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
            <label className="label">Source</label>
            <select
              className="input"
              value={form.external_source}
              onChange={(e) => set('external_source', e.target.value)}
            >
              {SOURCES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Title</label>
            <Input
              value={form.title}
              onChange={(e) => set('title', e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label">Issuing institution</label>
            <Input
              value={form.issuing_institution}
              onChange={(e) => set('issuing_institution', e.target.value)}
              required
            />
          </div>
          <div className="md:col-span-2">
            <label className="label">External URL</label>
            <Input
              type="url"
              value={form.external_url}
              onChange={(e) => set('external_url', e.target.value)}
              placeholder="https://www.credly.com/badges/..."
              required
            />
          </div>
          <div>
            <label className="label">External ID (optional)</label>
            <Input
              value={form.credential_id_external}
              onChange={(e) => set('credential_id_external', e.target.value)}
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
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={link.isPending}>
            {link.isPending ? 'Saving…' : 'Register link'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}