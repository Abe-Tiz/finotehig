import { useState } from 'react';
import { BookOpen, Upload, Link2, ShieldCheck, Clock, XCircle } from 'lucide-react';

import { useMyCredentials } from '../../../hooks/queries/useCredentialsQuery';
import { Button } from '../../../shared/components/ui/Button';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { EmptyState } from '../../../shared/components/ui/EmptyState';
import { CredentialUploadDialog } from './CredentialUploadDialog';
import { CredentialLinkDialog } from './CredentialLinkDialog';

function StatusBadge({ status }) {
  if (status === 'verified')
    return <span className="badge-verified"><ShieldCheck size={12} /> Verified</span>;
  if (status === 'rejected')
    return <span className="chip chip-archived"><XCircle size={12} /> Rejected</span>;
  return <span className="chip chip-hold"><Clock size={12} /> Pending</span>;
}

export default function CredentialsPage() {
  const { data, isLoading } = useMyCredentials();
  const creds = data?.items || [];
  const [uploadOpen, setUploadOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-brand-50 flex items-center justify-center">
            <BookOpen size={20} className="text-brand-700" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-navy-900">Credentials</h1>
            <p className="text-sm text-ink-500">
              Upload your bar license, degrees, and specializations. Admin verifies each one.
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setUploadOpen(true)}>
            <Upload size={14} className="mr-1" /> Upload
          </Button>
          <Button variant="ghost" onClick={() => setLinkOpen(true)}>
            <Link2 size={14} className="mr-1" /> Add link
          </Button>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-40" />
      ) : creds.length === 0 ? (
        <EmptyState
          title="No credentials yet"
          description="Upload your bar license at minimum to become verified."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {creds.map((c) => (
            <div key={c._id} className="card card-body">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-navy-900">{c.title}</div>
                  <div className="text-xs text-ink-500 mt-1">{c.issuing_institution}</div>
                </div>
                <StatusBadge status={c.verification_status} />
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                <span className="chip chip-archived">{c.credential_type}</span>
                {c.storage_mode && <span className="chip chip-archived">{c.storage_mode}</span>}
                {c.external_source && <span className="chip chip-progress">{c.external_source}</span>}
              </div>
              {c.rejection_reason && (
                <p className="text-xs text-danger-600 mt-2">Rejected: {c.rejection_reason}</p>
              )}
            </div>
          ))}
        </div>
      )}

      <CredentialUploadDialog open={uploadOpen} onClose={() => setUploadOpen(false)} />
      <CredentialLinkDialog open={linkOpen} onClose={() => setLinkOpen(false)} />
    </div>
  );
}