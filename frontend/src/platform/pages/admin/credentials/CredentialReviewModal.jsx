import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { ShieldCheck, XCircle, Download, ExternalLink, User } from 'lucide-react';
import { Modal } from '../../../../shared/components/ui/Modal';
import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';
import { useVerifyCredential } from '../../../../hooks/queries/useCredentialsQuery';
import { api } from '../../../../api/client';

export function CredentialReviewModal({ credential, onClose }) {
  const { t } = useTranslation();
  const verify = useVerifyCredential();
  const [reason, setReason] = useState('');

  if (!credential) return null;

  const onApprove = async () => {
    try {
      await verify.mutateAsync({ id: credential._id, body: { status: 'verified' } });
      toast.success(t('adminCredentials.verified_success'));
      onClose?.();
    } catch (e) {
      toast.error(e?.message || t('adminCredentials.approve_failed'));
    }
  };

  const onReject = async () => {
    if (reason.trim().length < 3) return toast.error(t('adminCredentials.reason_required'));
    try {
      await verify.mutateAsync({
        id: credential._id,
        body: { status: 'rejected', rejection_reason: reason.trim() },
      });
      toast.success(t('adminCredentials.rejected_success'));
      onClose?.();
    } catch (e) {
      toast.error(e?.message || t('adminCredentials.reject_failed'));
    }
  };

  const onDownload = async () => {
    try {
      const res = await api.get(`/credentials/${credential._id}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = credential.title || 'credential';
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(e?.message || t('adminCredentials.download_failed'));
    }
  };

  return (
    <Modal open onClose={onClose} title={t('adminCredentials.review_title')} size="lg">
      <div className="space-y-5">
        {/* Owner */}
        <div className="card card-body flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-navy-100 flex items-center justify-center text-navy-800">
            <User size={18} />
          </div>
          <div className="min-w-0">
            <div className="font-medium text-navy-900 truncate">
              {credential.owner_name || credential.lawyer_id}
            </div>
            {credential.owner_email && (
              <div className="text-xs text-ink-500 truncate">{credential.owner_email}</div>
            )}
          </div>
          <span className="ml-auto chip chip-hold">{t(`adminCredentials.status.${credential.verification_status}`, { defaultValue: credential.verification_status })}</span>
        </div>

        {/* Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="card card-body">
            <div className="text-xs text-ink-500">{t('common.title')}</div>
            <div className="font-medium text-navy-900">{credential.title}</div>
          </div>
          <div className="card card-body">
            <div className="text-xs text-ink-500">{t('common.type')}</div>
            <div className="font-medium text-navy-900 capitalize">{t(`adminCredentials.types.${credential.credential_type}`, { defaultValue: credential.credential_type })}</div>
          </div>
          <div className="card card-body">
            <div className="text-xs text-ink-500">{t('adminCredentials.issuer')}</div>
            <div className="font-medium text-navy-900">{credential.issuing_institution}</div>
          </div>
          <div className="card card-body">
            <div className="text-xs text-ink-500">{t('adminCredentials.mode')}</div>
            <div className="font-medium text-navy-900 capitalize">{t(`adminCredentials.modes.${credential.storage_mode}`, { defaultValue: credential.storage_mode })}</div>
          </div>
        </div>

        {/* Source */}
        {credential.storage_mode === 'link' && credential.external_url && (
          <div className="card card-body">
            <div className="text-xs text-ink-500 mb-1">
              {t('adminCredentials.external_source')}: <strong>{credential.external_source}</strong>
            </div>
            <a
              href={credential.external_url}
              target="_blank"
              rel="noreferrer"
              className="link break-all inline-flex items-center gap-1 text-sm"
            >
              {credential.external_url} <ExternalLink size={12} />
            </a>
          </div>
        )}

        {credential.storage_mode === 'upload' && credential.document_id && (
          <Button variant="ghost" onClick={onDownload}>
            <Download size={14} className="mr-1" /> {t('adminCredentials.download_view')}
          </Button>
        )}

        {/* Approve */}
        <div className="card card-body">
          <Button onClick={onApprove} disabled={verify.isPending}>
            <ShieldCheck size={14} className="mr-1" />
            {verify.isPending ? t('adminCredentials.approving') : t('adminCredentials.approve')}
          </Button>
        </div>

        {/* Reject */}
        <div className="card card-body space-y-3">
          <div>
            <label className="label">{t('adminCredentials.rejection_reason')}</label>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('adminCredentials.rejection_placeholder')} />
          </div>
          <Button variant="danger" onClick={onReject} disabled={verify.isPending}>
            <XCircle size={14} className="mr-1" />
            {verify.isPending ? t('adminCredentials.rejecting') : t('adminCredentials.reject')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
