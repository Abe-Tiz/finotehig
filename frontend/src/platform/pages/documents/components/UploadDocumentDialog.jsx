// src/platform/pages/documents/components/UploadDocumentDialog.jsx
import { useState, useRef, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Upload, X, FileText } from 'lucide-react';

import { useUploadDocument } from '../../../../hooks/queries/useDocumentsQuery';
import { Modal } from '../../../../shared/components/ui/Modal';
import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';
import { api } from '../../../../api/client';

const MAX_MB = 25;
const ACCEPT = '.pdf,.docx,.jpg,.jpeg,.png';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/* Fetch the current user's cases for the dropdown */
function useMyCases() {
  return useQuery({
    queryKey: ['cases', 'mine'],
    queryFn: async () => {
      const res = await api.get('/cases', { params: { page: 1, page_size: 200 } });
      const body = res?.data ?? {};
      return Array.isArray(body.data) ? body.data : (body.data?.items ?? []);
    },
    staleTime: 60_000,
  });
}

export function UploadDocumentDialog({ open, onClose, folderId = null }) {
  const upload = useUploadDocument();
  const cases = useMyCases();
  const fileInputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [tags, setTags] = useState('');
  const [caseId, setCaseId] = useState('');
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (open) {
      setFile(null);
      setTags('');
      setCaseId('');
      setProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [open]);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!file) return toast.error('Choose a file first');

    const fd = new FormData();
    fd.append('file', file);
    if (caseId) fd.append('case_id', caseId);
    if (folderId) fd.append('folder_id', folderId);

    if (tags.trim()) {
      tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .forEach((t) => fd.append('tags', t));
    }

    try {
      await upload.mutateAsync({
        formData: fd,
        config: {
          onUploadProgress: (evt) => {
            if (evt.total) {
              setProgress(Math.round((evt.loaded / evt.total) * 100));
            }
          },
        },
      });
      toast.success('Uploaded');
      onClose?.();
    } catch (err) {
      const code = err?.response?.data?.error?.code;
      const msg = err?.response?.data?.error?.message;

      if (code === 'validation_error') toast.error(msg || 'File rejected');
      else if (code === 'permission_denied') toast.error('You do not have permission to upload documents.');
      else toast.error(msg || 'Upload failed');
    }
  };

  const onPickFile = (f) => {
    if (!f) return;
    const mb = f.size / (1024 * 1024);
    if (mb > MAX_MB) {
      toast.error(`File must be under ${MAX_MB} MB`);
      return;
    }
    setFile(f);
    setProgress(0);
  };

  const onDrop = (e) => {
    e.preventDefault();
    const f = e.dataTransfer?.files?.[0];
    if (f) onPickFile(f);
  };

  return (
    <Modal open={open} onClose={onClose} title="Upload document" size="md">
      <form onSubmit={onSubmit} className="space-y-4">
        {/* ── File picker ─────────────────────────────────── */}
        <div>
          <label className="label">File</label>

          {!file ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={onDrop}
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center w-full py-8 border-2 border-dashed border-ink-300 rounded-lg cursor-pointer hover:border-brand-400 hover:bg-ink-50 transition"
            >
              <Upload size={22} className="text-ink-500" />
              <div className="mt-2 text-sm text-ink-600">
                Click to upload or drag &amp; drop
              </div>
              <div className="text-xs text-ink-500 mt-1">
                PDF, DOCX, JPG, PNG · max {MAX_MB} MB
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPT}
                className="hidden"
                onChange={(e) => onPickFile(e.target.files?.[0])}
              />
            </div>
          ) : (
            <div className="flex items-center gap-3 p-3 border border-ink-200 rounded-md">
              <FileText size={20} className="text-brand-700 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-navy-900 truncate">
                  {file.name}
                </div>
                <div className="text-xs text-ink-500">{formatBytes(file.size)}</div>
              </div>
              {!upload.isPending && (
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    setProgress(0);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="text-ink-500 hover:text-danger-600"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          )}
        </div>

        {/* ── Attach to case ──────────────────────────────── */}
        <div>
          <label className="label">Attach to case (optional)</label>
          <select
            className="input"
            value={caseId}
            onChange={(e) => setCaseId(e.target.value)}
            disabled={upload.isPending || cases.isLoading}
          >
            <option value="">
              {cases.isLoading ? 'Loading cases…' : '— No case —'}
            </option>
            {(cases.data ?? []).map((c) => {
              const id = c._id || c.id;
              const label =
                c.title ||
                c.name ||
                c.case_number ||
                c.reference ||
                `Case ${id?.slice(-6)}`;
              return (
                <option key={id} value={id}>
                  {label}
                </option>
              );
            })}
          </select>
          {cases.isError && (
            <p className="text-xs text-danger-600 mt-1">
              Could not load cases. You can still upload without a case.
            </p>
          )}
        </div>

        {/* ── Progress ────────────────────────────────────── */}
        {upload.isPending && progress > 0 && (
          <div>
            <div className="h-2 bg-ink-100 rounded overflow-hidden">
              <div
                className="h-full bg-brand-500 transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="text-xs text-ink-500 mt-1 text-right">{progress}%</div>
          </div>
        )}

        {/* ── Tags ────────────────────────────────────────── */}
        <div>
          <label className="label">Tags (optional, comma separated)</label>
          <Input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="contract, evidence, motion"
            disabled={upload.isPending}
          />
        </div>

        <p className="text-xs text-ink-500">
          Files are encrypted at rest (AES-256-GCM).
        </p>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={upload.isPending}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={!file || upload.isPending}>
            {upload.isPending ? 'Uploading…' : 'Upload'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}