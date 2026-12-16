// src/platform/pages/documents/components/DocumentRow.jsx
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FileText, Download, Trash2, Briefcase, Users, Share2 } from 'lucide-react';
import { useDeleteDocument } from '../../../../hooks/queries/useDocumentsQuery';
import { downloadDocument } from '../../../../api/endpoints/documents';

function formatBytes(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function extractMessage(err, fallback = 'Something went wrong') {
  const res = err?.response?.data || {};
  return (
    res?.error?.message ||
    res?.message ||
    res?.error?.detail ||
    err?.message ||
    fallback
  );
}

export function DocumentRow({ document: doc, canDelete }) {
  const remove = useDeleteDocument();
  const id = doc._id || doc.id;
  const name = doc.file_name || doc.name || 'document';

  const onDownload = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await downloadDocument(id, name);
    } catch (err) {
      toast.error(extractMessage(err, 'Download failed'));
    }
  };

  const onDelete = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
    remove.mutate(id, {
      onSuccess: () => toast.success('Deleted'),
      onError: (err) => toast.error(extractMessage(err, 'Delete failed')),
    });
  };

  const caseTitle = doc.case?.title;
  const caseNumber = doc.case?.case_number;
  const hasCase = Boolean(doc.case_id);

  const isSharedWithMe = Boolean(doc.shared_with_me);
  const sharedBy = doc.shared_by;
  const shareCount = Array.isArray(doc.shared_with) ? doc.shared_with.length : 0;

  return (
    <li className="hover:bg-ink-50">
      <Link
        to={`/app/documents/${id}`}
        className="flex items-center gap-3 p-3 no-underline"
      >
        <div className="w-9 h-9 rounded bg-brand-50 text-brand-700 flex items-center justify-center shrink-0">
          <FileText size={16} />
        </div>

        <div className="min-w-0 flex-1">
          {/* Title row */}
          <div className="flex items-center gap-2 min-w-0">
            <div className="text-sm font-medium text-navy-900 truncate">
              {name}
            </div>
            {isSharedWithMe && (
              <span className="shrink-0 text-[10px] uppercase tracking-wide bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded">
                Shared with me
              </span>
            )}
          </div>

          {/* Subtitle row: size · date · case · sharer · share count · tags */}
          <div className="text-xs text-ink-500 mt-0.5 flex items-center gap-2 flex-wrap">
            <span>{formatBytes(doc.file_size_bytes || doc.size)}</span>

            {doc.created_at && (
              <>
                <span>·</span>
                <span>{new Date(doc.created_at).toLocaleDateString()}</span>
              </>
            )}

            {/* Case badge */}
            {hasCase && (
              <span
                title={
                  caseTitle && caseNumber
                    ? `${caseTitle} · ${caseNumber}`
                    : caseTitle || caseNumber || 'Linked to a case'
                }
                className="inline-flex items-center gap-1 text-[10px] bg-brand-50 text-brand-700 px-1.5 py-0.5 rounded max-w-[260px]"
              >
                <Briefcase size={10} className="shrink-0" />
                <span className="truncate">
                  {caseTitle && caseNumber
                    ? `${caseTitle} · ${caseNumber}`
                    : caseTitle || caseNumber || 'Case'}
                </span>
              </span>
            )}

            {/* Sender side: how many people I've shared with */}
            {!isSharedWithMe && shareCount > 0 && (
              <span
                title={`Shared with ${shareCount} ${shareCount === 1 ? 'person' : 'people'}`}
                className="inline-flex items-center gap-1 text-[10px] bg-ink-100 text-ink-700 px-1.5 py-0.5 rounded"
              >
                <Users size={10} />
                Shared with {shareCount}
              </span>
            )}

            {/* Receiver side: who shared it with me */}
            {isSharedWithMe && sharedBy && (
              <span
                title={`Shared by ${sharedBy.name || sharedBy.email || 'another user'}`}
                className="inline-flex items-center gap-1 text-[10px] bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded max-w-[220px]"
              >
                <Share2 size={10} className="shrink-0" />
                <span className="truncate">
                  From {sharedBy.name || sharedBy.email || 'another user'}
                </span>
              </span>
            )}

            {Array.isArray(doc.tags) && doc.tags.length > 0 && (
              <>
                <span>·</span>
                <span className="truncate">{doc.tags.join(', ')}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex gap-1 shrink-0">
          <button
            type="button"
            onClick={onDownload}
            className="p-2 rounded hover:bg-ink-100 text-ink-600"
            title="Download"
          >
            <Download size={14} />
          </button>

          {/* Only owners see the delete button — matches your backend rule */}
          {canDelete && !isSharedWithMe && (
            <button
              type="button"
              onClick={onDelete}
              disabled={remove.isPending}
              className="p-2 rounded hover:bg-danger-50 text-danger-600 disabled:opacity-50"
              title="Delete"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </Link>
    </li>
  );
}