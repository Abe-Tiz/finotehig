// src/platform/pages/documents/DocumentDetail.jsx
import { useState, useRef, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Upload, UserPlus, X, Share2, Eye, Download, ExternalLink, FileText, Image as ImageIcon } from 'lucide-react';

import {
  useDocument,
  useDocumentVersions,
  useDocumentAccessLogs,
  useShareDocument,
  useUnshareDocument,
  useAddVersion,
  useDocumentShares,
} from '../../../hooks/queries/useDocumentsQuery';

import { api } from '../../../api/client';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { Modal } from '../../../shared/components/ui/Modal';

function formatBytes(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DocumentDetail() {
  const { id } = useParams();
  const [tab, setTab] = useState('meta');
  const [isViewerOpen, setIsViewerOpen] = useState(false);

  // ── All hooks at the top (Rules of Hooks) ─────────────────
  const doc = useDocument(id);
  const versions = useDocumentVersions(id);
  const logs = useDocumentAccessLogs(id);
  const shares = useDocumentShares(id);

  if (doc.isLoading) return <Skeleton className="h-64" />;
  if (!doc.data) return <div className="card card-body">Document not found.</div>;

  const d = doc.data;
  const sharedWith = shares.data?.items ?? [];

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 flex items-center gap-3">
            <FileText size={24} className="text-brand-700" />
            {d.name || d.file_name}
          </h1>
          <p className="text-sm text-ink-500 mt-2 flex items-center gap-2">
            {formatBytes(d.size || d.file_size_bytes)} · Uploaded{' '}
            {d.created_at ? new Date(d.created_at).toLocaleString() : '—'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="ghost" onClick={() => setIsViewerOpen(true)} className="border border-ink-200 bg-white">
            <Eye size={16} className="mr-2" /> Preview Document
          </Button>
        </div>
      </header>

      {/* ── "Shared with me" banner (receiver only) ─────────── */}
      {d.shared_with_me && d.shared_by && (
        <div className="rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-sm px-4 py-3 flex items-center gap-2">
          <Share2 size={14} />
          <span>
            Shared with you by{' '}
            <strong>{d.shared_by.name || d.shared_by.email}</strong>
            {d.my_permission && (
              <>
                {' '}· permission:{' '}
                <strong className="capitalize">{d.my_permission}</strong>
              </>
            )}
          </span>
        </div>
      )}

      <nav className="border-b border-ink-200 flex gap-4">
        {['meta', 'versions', 'logs', 'share'].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`py-2 px-1 text-sm capitalize border-b-2 ${
              tab === t
                ? 'border-brand-600 text-brand-700 font-medium'
                : 'border-transparent text-ink-500 hover:text-navy-900'
            }`}
          >
            {t}
            {t === 'versions' && versions.data?.items?.length
              ? ` (${versions.data.items.length})`
              : ''}
            {t === 'share' && sharedWith.length ? ` (${sharedWith.length})` : ''}
          </button>
        ))}
      </nav>

      {/* ═══════════════════════════════════════════════════════════
       *  META TAB (With Linked Records)
       * ═══════════════════════════════════════════════════════════ */}
      {tab === 'meta' && (
        <div className="space-y-6">
          <div className="card card-body grid grid-cols-1 sm:grid-cols-2 gap-6">
            <Field label="Type" value={d.mime_type || d.file_type} />
            <Field label="Owner" value={d.owner_name || d.owner?.email} />
            <Field label="Folder" value={d.folder_name || d.folder} />
            <Field label="Version" value={`v${d.current_version || 1}`} />
          </div>

          {/* ★ NEW: Linked Records Section */}
          <div className="card card-body">
            <h3 className="text-sm font-semibold text-navy-900 mb-4 flex items-center gap-2">
              <ExternalLink size={16} className="text-brand-700" /> Linked Records
            </h3>
            <p className="text-xs text-ink-500 mb-4">
              This document is part of the central document management system and is associated with the following records:
            </p>
            <div className="flex flex-wrap gap-3">
              {d.case_id && (
                <Link to={`/app/cases/${d.case_id}`} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-50 text-blue-700 border border-blue-100 hover:bg-blue-100 transition-colors text-sm font-medium">
                  <FileText size={14} /> View Case
                </Link>
              )}
              {d.appointment_id && (
                <Link to={`/app/appointments/${d.appointment_id}`} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-100 hover:bg-emerald-100 transition-colors text-sm font-medium">
                  <Eye size={14} /> View Appointment
                </Link>
              )}
              {d.consultation_id && (
                <Link to={`/app/consultations/${d.consultation_id}`} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-violet-50 text-violet-700 border border-violet-100 hover:bg-violet-100 transition-colors text-sm font-medium">
                  <Eye size={14} /> View Consultation
                </Link>
              )}
              {d.kyc_id && (
                <Link to={`/app/kyc`} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-50 text-amber-700 border border-amber-100 hover:bg-amber-100 transition-colors text-sm font-medium">
                  <ShieldCheck size={14} /> View KYC
                </Link>
              )}
              {d.credential_id && (
                <Link to={`/app/credentials`} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100 hover:bg-indigo-100 transition-colors text-sm font-medium">
                  <ShieldCheck size={14} /> View Credential
                </Link>
              )}
              
              {/* Fallback if no links exist */}
              {!d.case_id && !d.appointment_id && !d.consultation_id && !d.kyc_id && !d.credential_id && (
                <span className="text-sm text-ink-500 italic">No linked records found. This document is standalone.</span>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'versions' && (
        <VersionsTab documentId={id} currentVersion={d.current_version || 1} />
      )}

      {tab === 'logs' && (
        <div className="card overflow-hidden">
          {logs.isLoading ? (
            <Skeleton className="h-32 m-4" />
          ) : (logs.data?.items ?? []).length === 0 ? (
            <div className="p-4 text-sm text-ink-500">No access logs yet.</div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="text-left text-xs uppercase text-ink-500 border-b border-ink-200">
                  <th className="p-3">User</th>
                  <th className="p-3">Action</th>
                  <th className="p-3">When</th>
                  <th className="p-3">IP</th>
                </tr>
              </thead>
              <tbody>
                {(logs.data?.items ?? []).map((l, i) => (
                  <tr key={i} className="border-b border-ink-100 hover:bg-ink-50">
                    <td className="p-3 font-medium text-navy-900">{l.user_email || l.user_id}</td>
                    <td className="p-3 capitalize text-ink-600">{l.action}</td>
                    <td className="p-3 text-sm text-ink-500">
                      {l.at || l.created_at ? new Date(l.at || l.created_at).toLocaleString() : ''}
                    </td>
                    <td className="p-3 text-sm text-ink-500">{l.ip || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'share' && (
        <ShareTab
          documentId={id}
          sharedWith={sharedWith}
          isOwner={!d.shared_with_me}
        />
      )}

      {/* ★ Document Viewer Modal */}
      <DocumentViewerModal
        open={isViewerOpen}
        onClose={() => setIsViewerOpen(false)}
        documentId={id}
        mimeType={d.mime_type || d.file_type}
        fileName={d.name || d.file_name}
      />
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
 *  DOCUMENT VIEWER MODAL (Streams file without downloading)
 * ══════════════════════════════════════════════════════════════════ */
function DocumentViewerModal({ open, onClose, documentId, mimeType = '', fileName = '' }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const isImage = mimeType.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp'].some(ext => fileName.toLowerCase().endsWith(ext));
  const isPdf = mimeType === 'application/pdf' || fileName.toLowerCase().endsWith('.pdf');

  useEffect(() => {
    if (!open || !documentId) return;
    
    let active = true;
    setLoading(true);
    setError(null);
    setBlobUrl(null);

    // Fetch as blob to avoid direct download navigation
    api.get(`/documents/${documentId}/download`, { responseType: 'blob' })
      .then(res => {
        if (active) {
          const url = URL.createObjectURL(res.data);
          setBlobUrl(url);
        }
      })
      .catch(err => {
        if (active) setError('Failed to load document for preview. You may not have permission.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [open, documentId]);

  return (
    <Modal open={open} onClose={onClose} title={`Preview: ${fileName}`} size="xl">
      <div className="w-full min-h-[70vh] bg-ink-50 rounded-lg flex items-center justify-center relative overflow-hidden">
        {loading && (
          <div className="text-sm font-medium text-ink-500 flex flex-col items-center gap-3">
            <div className="w-8 h-8 rounded-full border-2 border-brand-500 border-t-transparent animate-spin" />
            Loading secure preview...
          </div>
        )}
        
        {error && (
          <div className="text-sm font-medium text-danger-600 bg-danger-50 px-4 py-3 rounded-lg border border-danger-200">
            {error}
          </div>
        )}

        {!loading && !error && blobUrl && (
          isImage ? (
            <img src={blobUrl} alt={fileName} className="max-w-full max-h-[70vh] object-contain rounded-md shadow-sm" />
          ) : isPdf ? (
            <iframe src={`${blobUrl}#toolbar=0`} className="w-full h-[70vh] rounded-md border-0" title="PDF Preview" />
          ) : (
            <div className="text-center space-y-4">
              <FileText size={48} className="mx-auto text-ink-500" />
              <p className="text-sm text-ink-600 font-medium">Preview not available for this file type.</p>
              <a href={blobUrl} download={fileName} className="inline-flex items-center gap-2 text-brand-700 font-bold hover:underline">
                <Download size={16} /> Download to view
              </a>
            </div>
          )
        )}
      </div>
    </Modal>
  );
}

/* ══════════════════════════════════════════════════════════════════
 *  SHARE TAB
 * ══════════════════════════════════════════════════════════════════ */
function ShareTab({ documentId, sharedWith, isOwner = true }) {
  const share = useShareDocument();
  const unshare = useUnshareDocument();

  const [email, setEmail] = useState('');
  const [perm, setPerm] = useState('read');

  const onSubmit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) return toast.error('Email is required');

    try {
      await share.mutateAsync({
        id: documentId,
        body: { email: trimmed, permission: perm },
      });
      toast.success(`Shared with ${trimmed}`);
      setEmail('');
    } catch (err) {
      const res = err?.response?.data || {};
      const msg = res?.error?.message || res?.message || err?.message || 'Failed to share';
      toast.error(msg);
    }
  };

  const onRevoke = (userId, userEmail) => {
    if (!window.confirm(`Revoke access for ${userEmail}?`)) return;
    unshare.mutate(
      { id: documentId, userId },
      {
        onSuccess: () => toast.success('Access revoked'),
        onError: (err) => {
          const res = err?.response?.data || {};
          const msg = res?.error?.message || res?.message || err?.message || 'Failed to revoke';
          toast.error(msg);
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      {isOwner && (
        <form onSubmit={onSubmit} className="card card-body space-y-4">
          <h3 className="text-sm font-semibold text-navy-900 flex items-center gap-2">
            <UserPlus size={14} /> Share with someone
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-[1fr_200px_auto] gap-3 items-end">
            <div>
              <label className="label">Recipient email</label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@example.com"
                disabled={share.isPending}
                required
              />
            </div>

            <div>
              <label className="label">Permission</label>
              <select
                className="input"
                value={perm}
                onChange={(e) => setPerm(e.target.value)}
                disabled={share.isPending}
              >
                <option value="read">View only</option>
                <option value="download">View + download</option>
                <option value="edit">Edit</option>
              </select>
            </div>

            <Button type="submit" disabled={share.isPending || !email.trim()}>
              {share.isPending ? 'Sharing…' : 'Share'}
            </Button>
          </div>
        </form>
      )}

      <div className="card">
        <div className="px-4 py-3 border-b border-ink-200 font-medium text-navy-900">
          People with access
        </div>

        {sharedWith.length === 0 ? (
          <div className="p-4 text-sm text-ink-500">
            {isOwner ? 'Not shared with anyone yet.' : 'You have access through a share.'}
          </div>
        ) : (
          <ul className="divide-y divide-ink-100">
            {sharedWith.map((s) => {
              const user = s.user_id || s.user || s;
              const userId = user._id || user.id || s.user_id;
              const userEmail = user.email || s.email || '—';
              const userName = user.name || '';

              return (
                <li key={s._id || userId} className="flex items-center justify-between p-4 hover:bg-ink-50">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-navy-900 truncate">
                      {userName ? `${userName} · ` : ''} {userEmail}
                    </div>
                    <div className="text-xs text-ink-500 capitalize mt-0.5 font-medium">
                      Permission: {s.permission}
                    </div>
                  </div>

                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => onRevoke(userId, userEmail)}
                      disabled={unshare.isPending}
                      className="text-sm text-danger-600 font-bold hover:underline disabled:opacity-50"
                    >
                      Revoke
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
 *  VERSIONS TAB
 * ══════════════════════════════════════════════════════════════════ */
function VersionsTab({ documentId, currentVersion }) {
  const versions = useDocumentVersions(documentId);
  const addVersion = useAddVersion();

  const fileInputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [changeNote, setChangeNote] = useState('');

  const onPickFile = (f) => {
    if (!f) return;
    const mb = f.size / (1024 * 1024);
    if (mb > 25) return toast.error('File must be under 25 MB');
    setFile(f);
  };

  const onUpload = async () => {
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    if (changeNote.trim()) fd.append('change_note', changeNote.trim());

    try {
      await addVersion.mutateAsync({ id: documentId, formData: fd });
      toast.success('New version uploaded');
      setFile(null);
      setChangeNote('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      const res = err?.response?.data || {};
      const msg = res?.error?.message || res?.message || err?.message || 'Failed to upload version';
      toast.error(msg);
    }
  };

  if (versions.isLoading) {
    return (
      <div className="card card-body space-y-3">
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
      </div>
    );
  }

  const items = versions.data?.items ?? [];

  return (
    <div className="space-y-4">
      <div className="card card-body">
        <h3 className="text-sm font-semibold text-navy-900 flex items-center gap-2 mb-3">
          <Upload size={14} /> Upload a new version
        </h3>

        {!file ? (
          <div className="space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.jpg,.jpeg,.png"
              onChange={(e) => onPickFile(e.target.files?.[0])}
              className="input"
            />
            <p className="text-xs text-ink-500">PDF, DOCX, JPG, PNG · max 25 MB</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-3 p-3 border border-ink-200 rounded-md bg-ink-50">
              <FileText size={20} className="text-brand-700 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-navy-900 truncate">{file.name}</div>
                <div className="text-xs text-ink-500">{formatBytes(file.size)}</div>
              </div>
              {!addVersion.isPending && (
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="text-ink-500 hover:text-danger-600 p-1"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <div>
              <label className="label">Change note (optional)</label>
              <Input
                value={changeNote}
                onChange={(e) => setChangeNote(e.target.value)}
                placeholder="e.g. Updated clause 4.2"
                disabled={addVersion.isPending}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  setFile(null);
                  setChangeNote('');
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                disabled={addVersion.isPending}
              >
                Cancel
              </Button>
              <Button onClick={onUpload} disabled={addVersion.isPending}>
                {addVersion.isPending ? 'Uploading…' : 'Upload version'}
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="card">
        <div className="px-4 py-3 border-b border-ink-200 font-medium text-navy-900">
          Version history
        </div>

        {items.length === 0 ? (
          <div className="p-4 text-sm text-ink-500">No versions yet.</div>
        ) : (
          <ul className="divide-y divide-ink-100">
            {items.map((v) => {
              const uploader = v.uploaded_by || {};
              const isCurrent = v.version === currentVersion;

              return (
                <li key={v._id || v.version} className="p-4 hover:bg-ink-50 transition-colors">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-navy-900">Version {v.version}</span>
                    {isCurrent && (
                      <span className="text-[10px] uppercase font-bold tracking-wide bg-brand-50 text-brand-700 px-2 py-0.5 rounded-full border border-brand-100">
                        Current
                      </span>
                    )}
                  </div>

                  {v.change_note && <div className="text-sm text-ink-700 mt-1 font-medium">{v.change_note}</div>}

                  <div className="text-xs text-ink-500 mt-2 flex items-center gap-2 flex-wrap">
                    <span>{formatBytes(v.size || v.file_size_bytes)}</span>
                    {v.mime_type && <><span>·</span><span>{v.mime_type}</span></>}
                    <span>·</span>
                    <span>{uploader.email || uploader.name || '—'}</span>
                    {(v.created_at || v.uploaded_at) && (
                      <><span>·</span><span>{new Date(v.created_at || v.uploaded_at).toLocaleString()}</span></>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function Field({ label, value }) {
  return (
    <div>
      <div className="text-xs font-bold uppercase tracking-wider text-ink-500">{label}</div>
      <div className="mt-1 text-navy-900 font-medium">{value || '—'}</div>
    </div>
  );
}