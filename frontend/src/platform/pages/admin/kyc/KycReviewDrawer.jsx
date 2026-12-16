// src/platform/pages/admin/kyc/KycReviewDrawer.jsx
import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  ShieldCheck, XCircle, Download, User, FileText, Loader2,
  Eye, CheckSquare, ExternalLink, Award, Building2, MapPin, Hash,
} from 'lucide-react';
import { Modal } from '../../../../shared/components/ui/Modal';
import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';
import { useApproveKyc, useRejectKyc } from '../../../../hooks/queries/useKycQuery';
import { downloadKycFile, getKycFileBlob } from '../../../../api/endpoints/kyc';

export function KycReviewDrawer({ kyc, onClose }) {
  const { t } = useTranslation();
  const approve = useApproveKyc();
  const reject = useRejectKyc();
  const [tier, setTier] = useState(2);
  const [reason, setReason] = useState('');
  const [downloading, setDownloading] = useState(null);

  // Active preview state
  const [activeDoc, setActiveDoc] = useState(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState(null);
  const [previewMime, setPreviewMime] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Compliance checklist state
  const [checklist, setChecklist] = useState({
    idNumberMatch: false,
    photoMatch: false,
    licenseValid: false,
    taxTinVerified: false,
    insuranceValid: false,
    efaaDisciplinaryCleared: false,
    faydaConsentVerified: false,
  });

  const docs = [
    { field: 'front',          label: t('adminKyc.docs.front'),                         src: kyc?.document_front_url },
    { field: 'back',           label: t('adminKyc.docs.back'),                          src: kyc?.document_back_url },
    { field: 'selfie',         label: t('adminKyc.docs.selfie'),                   src: kyc?.selfie_url },
    { field: 'license',        label: t('adminKyc.docs.license'),              src: kyc?.license_document_url },
    { field: 'insurance',      label: t('adminKyc.docs.insurance'),   src: kyc?.insurance_document_url },
    { field: 'poa',            label: t('adminKyc.docs.poa'),              src: kyc?.poa_document_url },
    { field: 'commercial_reg', label: t('adminKyc.docs.commercial_reg'),     src: kyc?.commercial_reg_document_url },
    { field: 'tax_clearance',  label: t('adminKyc.docs.tax_clearance'),                 src: kyc?.tax_clearance_url },
  ].filter((d) => d.src);

  useEffect(() => {
    if (docs.length > 0 && !activeDoc) {
      loadPreview(docs[0]);
    }
  }, [kyc]);

  const loadPreview = async (doc) => {
    if (!kyc?._id || !doc) return;
    setActiveDoc(doc);
    setLoadingPreview(true);

    if (previewBlobUrl) {
      URL.revokeObjectURL(previewBlobUrl);
      setPreviewBlobUrl(null);
    }

    try {
      const res = await getKycFileBlob(kyc._id, doc.field);
      const blob = res.data;
      const url = URL.createObjectURL(blob);
      setPreviewBlobUrl(url);
      setPreviewMime(blob.type || 'image/jpeg');
    } catch {
      toast.error(t('adminKyc.preview_failed', { label: doc.label }));
      setPreviewBlobUrl(null);
    } finally {
      setLoadingPreview(false);
    }
  };

  if (!kyc) return null;

  const onApprove = async () => {
    try {
      await approve.mutateAsync({ id: kyc._id, body: { tier: Number(tier) } });
      toast.success(t('adminKyc.approved_success'));
      onClose?.();
    } catch (e) {
      toast.error(e?.response?.data?.error?.message || e?.message || t('adminKyc.approve_failed'));
    }
  };

  const onReject = async () => {
    if (reason.trim().length < 3) return toast.error(t('adminKyc.reason_required'));
    try {
      await reject.mutateAsync({ id: kyc._id, body: { reason: reason.trim() } });
      toast.success(t('adminKyc.rejected_success'));
      onClose?.();
    } catch (e) {
      toast.error(e?.response?.data?.error?.message || e?.message || t('adminKyc.reject_failed'));
    }
  };

  const onDownload = async (label, field) => {
    setDownloading(field);
    try {
      const res = await downloadKycFile(kyc._id, field);
      const blob = res.data;

      let filename = `kyc-${kyc.document_type || 'doc'}-${field}`;
      const cd = res.headers?.['content-disposition'] || '';
      const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd);
      if (m) filename = decodeURIComponent(m[1]);
      else if (blob?.type) {
        const ext = blob.type.split('/')[1]?.split('+')[0];
        if (ext) filename += '.' + ext;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      toast.success(t('adminKyc.downloaded', { label }));
    } catch (e) {
      toast.error(e?.response?.data?.error?.message || e?.message || t('adminKyc.download_failed'));
    } finally {
      setDownloading(null);
    }
  };

  const isLawyer = kyc.user_type === 'lawyer' || Boolean(kyc.license_number);

  return (
    <Modal open onClose={onClose} title={t('adminKyc.review_title')} size="xl">
      <div className="space-y-6 max-h-[85vh] overflow-y-auto pr-1">
        {/* User Info Header */}
        <div className="card card-body flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50 border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-brand-100 flex items-center justify-center text-brand-700 font-bold shrink-0">
              <User size={22} />
            </div>
            <div className="min-w-0">
              <div className="text-base font-bold text-navy-950 truncate flex items-center gap-2">
                {kyc.owner_name || kyc.full_name || kyc.user_id}
                <span className={`text-[10px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-full ${
                  isLawyer ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-700'
                }`}>
                  {t(`adminKyc.user_type_values.${kyc.user_type || (isLawyer ? 'lawyer' : 'customer')}`, { defaultValue: isLawyer ? t('adminKyc.advocate') : t('adminKyc.client') })}
                </span>
              </div>
              <div className="text-xs text-ink-500 truncate">
                {kyc.owner_email || kyc.user_email || 'No email registered'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`chip ${
              kyc.status === 'approved' ? 'chip-closed' : kyc.status === 'rejected' ? 'chip-archived' : 'chip-hold'
            }`}>
              {t(`adminKyc.status.${kyc.status}`, { defaultValue: kyc.status })}
            </span>
          </div>
        </div>

        {/* Legal & Identification Details Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {(kyc.first_name || kyc.father_name) && (
            <div className="card card-body border-slate-200 p-3">
              <div className="text-[11px] font-semibold text-ink-500 uppercase tracking-wide">Ethiopian Legal Name (የሙሉ ስም)</div>
              <div className="font-bold text-navy-900 mt-0.5">
                {[kyc.first_name, kyc.father_name, kyc.grandfather_name].filter(Boolean).join(' ')}
              </div>
            </div>
          )}
          <div className="card card-body border-slate-200 p-3">
            <div className="text-[11px] font-semibold text-ink-500 uppercase tracking-wide">ID Document Type</div>
            <div className="font-bold text-navy-900 capitalize mt-0.5">
              {(kyc.document_type || '—').replace('_', ' ')}
            </div>
          </div>
          <div className="card card-body border-slate-200 p-3">
            <div className="text-[11px] font-semibold text-ink-500 uppercase tracking-wide">Document ID Number</div>
            <div className="font-bold text-navy-900 font-mono mt-0.5">{kyc.document_number || '—'}</div>
          </div>
          {kyc.date_of_birth && (
            <div className="card card-body border-slate-200 p-3">
              <div className="text-[11px] font-semibold text-ink-500 uppercase tracking-wide">Date of Birth</div>
              <div className="font-bold text-navy-900 mt-0.5">{String(kyc.date_of_birth).slice(0, 10)}</div>
            </div>
          )}

          {/* Advocate-Specific Fields */}
          {isLawyer && (
            <>
              <div className="card card-body border-indigo-100 bg-indigo-50/40 p-3">
                <div className="text-[11px] font-semibold text-indigo-700 uppercase tracking-wide flex items-center gap-1">
                  <Award size={13} /> MoJ License Number
                </div>
                <div className="font-bold text-navy-900 font-mono mt-0.5">{kyc.license_number || 'Under Review'}</div>
              </div>
              <div className="card card-body border-indigo-100 bg-indigo-50/40 p-3">
                <div className="text-[11px] font-semibold text-indigo-700 uppercase tracking-wide">Court Jurisdiction</div>
                <div className="font-bold text-navy-900 capitalize mt-0.5">
                  {(kyc.license_level || 'Federal High Court').replace('_', ' ')}
                </div>
              </div>
              <div className="card card-body border-indigo-100 bg-indigo-50/40 p-3">
                <div className="text-[11px] font-semibold text-indigo-700 uppercase tracking-wide flex items-center gap-1">
                  <Hash size={13} /> Taxpayer TIN
                </div>
                <div className="font-bold text-navy-900 font-mono mt-0.5">{kyc.tin_number || 'Verified with MoR'}</div>
              </div>
              {kyc.license_expiry_date && (
                <div className="card card-body border-indigo-100 bg-indigo-50/40 p-3">
                  <div className="text-[11px] font-semibold text-indigo-700 uppercase tracking-wide">Annual Renewal Stamp</div>
                  <div className="font-bold text-navy-900 mt-0.5">{kyc.license_expiry_date}</div>
                </div>
              )}
              {kyc.efaa_membership_number && (
                <div className="card card-body border-indigo-100 bg-indigo-50/40 p-3">
                  <div className="text-[11px] font-semibold text-indigo-700 uppercase tracking-wide">EFAA Bar Membership</div>
                  <div className="font-bold text-navy-900 font-mono mt-0.5">{kyc.efaa_membership_number}</div>
                </div>
              )}
              {kyc.insurance_policy_number && (
                <div className="card card-body border-indigo-100 bg-indigo-50/40 p-3">
                  <div className="text-[11px] font-semibold text-indigo-700 uppercase tracking-wide flex items-center gap-1">
                    <ShieldCheck size={13} /> Indemnity Insurance
                  </div>
                  <div className="font-bold text-navy-900 font-mono text-xs mt-0.5">{kyc.insurance_policy_number}</div>
                  <div className="text-[10px] text-ink-500 truncate">{kyc.insurance_provider || 'Licensed Insurer'}</div>
                </div>
              )}
            </>
          )}

          {kyc.company_name && (
            <div className="card card-body border-slate-200 p-3">
              <div className="text-[11px] font-semibold text-ink-500 uppercase tracking-wide flex items-center gap-1">
                <Building2 size={13} /> Registered Entity
              </div>
              <div className="font-bold text-navy-900 mt-0.5">{kyc.company_name}</div>
            </div>
          )}

          {kyc.poa_number && (
            <div className="card card-body border-slate-200 p-3">
              <div className="text-[11px] font-semibold text-ink-500 uppercase tracking-wide">DARA PoA Code</div>
              <div className="font-bold text-navy-900 font-mono mt-0.5">{kyc.poa_number}</div>
            </div>
          )}

          {kyc.source_of_funds && (
            <div className="card card-body border-slate-200 p-3">
              <div className="text-[11px] font-semibold text-ink-500 uppercase tracking-wide">Source of Funds</div>
              <div className="font-bold text-navy-900 capitalize text-xs mt-0.5">
                {kyc.source_of_funds.replace('_', ' ')}
              </div>
            </div>
          )}

          {kyc.is_pep !== undefined && (
            <div className="card card-body border-slate-200 p-3">
              <div className="text-[11px] font-semibold text-ink-500 uppercase tracking-wide">AML/CFT PEP Status</div>
              <div className="font-bold mt-1">
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  kyc.is_pep ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                }`}>
                  {kyc.is_pep ? `PEP (${(kyc.pep_category || 'domestic').replace('_', ' ')})` : 'Standard Non-PEP'}
                </span>
                {kyc.pep_details && (
                  <div className="text-[11px] font-medium text-amber-900 mt-1">{kyc.pep_details}</div>
                )}
              </div>
            </div>
          )}

          {kyc.fayda_consent && (
            <div className="card card-body border-slate-200 p-3">
              <div className="text-[11px] font-semibold text-ink-500 uppercase tracking-wide">Digital ID Consent</div>
              <div className="font-bold mt-1">
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                  Proc. 1284/2023 Consent Confirmed
                </span>
              </div>
            </div>
          )}

          {kyc.ubo_declaration && (
            <div className="card card-body border-slate-200 p-3 sm:col-span-2 md:col-span-3">
              <div className="text-[11px] font-semibold text-ink-500 uppercase tracking-wide">
                Ultimate Beneficial Ownership (UBO $\ge 10\%$)
              </div>
              <div className="font-mono text-xs text-navy-900 mt-1 whitespace-pre-line bg-slate-50 p-2 rounded border border-slate-200">
                {kyc.ubo_declaration}
              </div>
            </div>
          )}

          {kyc.address && (
            <div className="card card-body border-slate-200 p-3 sm:col-span-2 md:col-span-3">
              <div className="text-[11px] font-semibold text-ink-500 uppercase tracking-wide flex items-center gap-1">
                <MapPin size={13} /> Physical Residential / Office Address
              </div>
              <div className="font-medium text-navy-900 text-xs mt-0.5">{kyc.address}</div>
            </div>
          )}
        </div>

        {/* Document Inspection & Interactive Preview */}
        {docs.length > 0 && (
          <section className="space-y-3 border border-slate-200 rounded-xl p-4 bg-white shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-navy-900 flex items-center gap-1.5">
                  <Eye size={16} className="text-brand-700" /> {t('adminKyc.preview_title')}
                </h3>
                <p className="text-xs text-ink-500">{t('adminKyc.preview_hint')}</p>
              </div>

              {/* Document Tabs */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {docs.map((doc) => (
                  <button
                    key={doc.field}
                    type="button"
                    onClick={() => loadPreview(doc)}
                    className={`text-xs px-2.5 py-1 rounded-md font-medium transition-colors ${
                      activeDoc?.field === doc.field
                        ? 'bg-brand-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {doc.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Document Viewer Area */}
            <div className="min-h-[280px] max-h-[460px] bg-slate-900 rounded-lg overflow-hidden flex flex-col items-center justify-center relative p-2">
              {loadingPreview ? (
                <div className="text-white flex items-center gap-2 text-xs py-16">
                  <Loader2 size={20} className="animate-spin text-brand-400" />
                  {t('adminKyc.loading_preview')}
                </div>
              ) : previewBlobUrl ? (
                previewMime?.includes('pdf') ? (
                  <iframe
                    src={previewBlobUrl}
                    title={activeDoc?.label}
                    className="w-full h-[420px] rounded bg-white"
                  />
                ) : (
                  <img
                    src={previewBlobUrl}
                    alt={activeDoc?.label}
                    className="max-h-[420px] max-w-full object-contain rounded"
                  />
                )
              ) : (
                <div className="text-slate-400 text-xs py-16 text-center space-y-1">
                  <FileText size={32} className="mx-auto text-slate-500 mb-2" />
                  <p>{t('adminKyc.choose_document')}</p>
                </div>
              )}

              {/* Action Toolbar on Preview */}
              {activeDoc && (
                <div className="w-full bg-slate-950/80 backdrop-blur-xs px-3 py-2 text-white flex items-center justify-between mt-2 rounded">
                  <span className="text-xs font-semibold">{activeDoc.label}</span>
                  <div className="flex items-center gap-2">
                    {previewBlobUrl && (
                      <a
                        href={previewBlobUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-xs bg-white/20 hover:bg-white/30 text-white border-0 flex items-center gap-1"
                      >
                        <ExternalLink size={12} /> {t('adminKyc.open_full')}
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onDownload(activeDoc.label, activeDoc.field)}
                      disabled={downloading === activeDoc.field}
                      className="btn btn-xs bg-brand-600 hover:bg-brand-700 text-white border-0 flex items-center gap-1"
                    >
                      {downloading === activeDoc.field ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Download size={12} />
                      )}
                      {t('adminKyc.download_clean_copy')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Ethiopian Legal Compliance Checklist */}
        <section className="card card-body bg-slate-50 border-slate-200 space-y-3">
          <h4 className="text-xs font-bold text-navy-950 uppercase tracking-wider flex items-center gap-1.5">
            <CheckSquare size={14} className="text-brand-700" /> Compliance Officer Verification Checklist (የህግ ተገዢነት ማረጋገጫ)
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <label className="flex items-center gap-2 p-2 bg-white rounded border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={checklist.idNumberMatch}
                onChange={(e) => setChecklist({ ...checklist, idNumberMatch: e.target.checked })}
                className="checkbox checkbox-sm"
              />
              <span className="text-ink-700">Full name & Document number match visual ID scan</span>
            </label>
            <label className="flex items-center gap-2 p-2 bg-white rounded border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={checklist.photoMatch}
                onChange={(e) => setChecklist({ ...checklist, photoMatch: e.target.checked })}
                className="checkbox checkbox-sm"
              />
              <span className="text-ink-700">Selfie photo matches National ID facial features</span>
            </label>
            <label className="flex items-center gap-2 p-2 bg-white rounded border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={checklist.faydaConsentVerified}
                onChange={(e) => setChecklist({ ...checklist, faydaConsentVerified: e.target.checked })}
                className="checkbox checkbox-sm"
              />
              <span className="text-ink-700">Digital ID Verification Consent confirmed (Proc. 1284/2023)</span>
            </label>
            {isLawyer && (
              <>
                <label className="flex items-center gap-2 p-2 bg-white rounded border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checklist.licenseValid}
                    onChange={(e) => setChecklist({ ...checklist, licenseValid: e.target.checked })}
                    className="checkbox checkbox-sm"
                  />
                  <span className="text-ink-700">Ministry of Justice Advocacy License has active annual stamp</span>
                </label>
                <label className="flex items-center gap-2 p-2 bg-white rounded border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checklist.taxTinVerified}
                    onChange={(e) => setChecklist({ ...checklist, taxTinVerified: e.target.checked })}
                    className="checkbox checkbox-sm"
                  />
                  <span className="text-ink-700">Tax Identification Number (TIN) verified with MoR registry</span>
                </label>
                <label className="flex items-center gap-2 p-2 bg-white rounded border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checklist.insuranceValid}
                    onChange={(e) => setChecklist({ ...checklist, insuranceValid: e.target.checked })}
                    className="checkbox checkbox-sm"
                  />
                  <span className="text-ink-700">Professional Indemnity Insurance Policy active (Proc. 1249/2021 Art. 37)</span>
                </label>
                <label className="flex items-center gap-2 p-2 bg-white rounded border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checklist.efaaDisciplinaryCleared}
                    onChange={(e) => setChecklist({ ...checklist, efaaDisciplinaryCleared: e.target.checked })}
                    className="checkbox checkbox-sm"
                  />
                  <span className="text-ink-700">EFAA Membership & Disciplinary Good Standing confirmed (Art. 45/51)</span>
                </label>
              </>
            )}
          </div>
        </section>

        {/* Approval Section */}
        <div className="card card-body space-y-4 border-emerald-200 bg-emerald-50/30">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
            <div className="font-bold text-sm text-navy-950">{t('adminKyc.approve_identity')}</div>
              <p className="text-xs text-ink-600">{t('adminKyc.assign_tier_hint')}</p>
            </div>
            <select
              className="input input-sm max-w-[200px] bg-white font-medium text-xs"
              value={tier}
              onChange={(e) => setTier(e.target.value)}
            >
              <option value={1}>{t('adminKyc.tier_1')}</option>
              <option value={2}>{t('adminKyc.tier_2')}</option>
              <option value={3}>{t('adminKyc.tier_3')}</option>
            </select>
          </div>
          <Button onClick={onApprove} disabled={approve.isPending} className="w-full sm:w-auto bg-emerald-700 hover:bg-emerald-800 text-white">
            <ShieldCheck size={16} className="mr-1.5" />
            {approve.isPending ? t('adminKyc.approving') : t('adminKyc.issue_badge')}
          </Button>
        </div>

        {/* Rejection Section */}
        <div className="card card-body space-y-3 border-danger-200 bg-danger-50/30">
          <div>
            <div className="font-bold text-sm text-danger-950">{t('adminKyc.reject_title')}</div>
            <p className="text-xs text-danger-700">{t('adminKyc.reject_hint')}</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t('adminKyc.reject_placeholder')}
              className="flex-1 bg-white text-xs"
            />
            <Button variant="danger" onClick={onReject} disabled={reject.isPending} className="shrink-0">
              <XCircle size={15} className="mr-1" />
              {reject.isPending ? t('adminKyc.rejecting') : t('adminKyc.reject_action')}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
