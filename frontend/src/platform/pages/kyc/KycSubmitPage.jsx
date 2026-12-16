// src/platform/pages/kyc/KycSubmitPage.jsx
import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  IdCard, Upload, CheckCircle2, Clock, XCircle, AlertTriangle,
  Award, Building2, User, FileText, ShieldAlert, MapPin, Hash,
  Briefcase, CheckSquare, ShieldCheck,
} from 'lucide-react';

import { api } from '../../../api/client';
import { useSubmitKyc } from '../../../hooks/queries/useKycQuery';
import { useAuthStore } from '../../../store/authStore';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { FileDropzone } from '../../../shared/components/ui/FileDropzone';

const DOC_TYPES = [
  ['fayda_id',       'Fayda National ID (ዲጂታል መታወቂያ - FIN)'],
  ['national_id',    'National / Kebele ID (የነዋሪነት መታወቂያ)'],
  ['passport',       'Ethiopian Passport (ፓስፖርት)'],
  ['yellow_card',    'Foreign National of ET Origin (ትውልደ ኢትዮጵያዊ)'],
  ['driver_license', "Driver's License (መንጃ ፈቃድ)"],
];

const COURT_LEVELS = [
  ['federal_first_instance', 'Federal First Instance Court (የፌዴራል የመጀመሪያ ደረጃ ፍርድ ቤት)'],
  ['federal_high_court',     'Federal High Court (የፌዴራል ከፍተኛ ፍርድ ቤት)'],
  ['federal_supreme_court',  'Federal Supreme Court & Cassation (የፌዴራል ጠቅላይ ፍርድ ቤት እና ሰበር)'],
];

const ENTITY_TYPES = [
  ['plc',                 'Private Limited Company - PLC (ኃ.የተ.የግ.ማ)'],
  ['share_company',       'Share Company - S.C. (አክሲዮን ማህበር)'],
  ['sole_proprietorship', 'Sole Proprietorship (የግል ድርጅት)'],
  ['partnership',         'General / Limited Partnership (ሽርክና ማህበር)'],
];

const INSURANCE_PROVIDERS = [
  'Ethiopian Insurance Corporation (የኢትዮጵያ መድን ድርጅት)',
  'Awash Insurance Company S.C.',
  'Nyala Insurance S.C.',
  'Africa Insurance Company S.C.',
  'NIB Insurance Company S.C.',
  'United Insurance S.C. (UNIC-ETHIOPIA)',
  'Global Insurance Company S.C.',
  'Lion Insurance S.C.',
  'Oromia Insurance S.C.',
  'Zemen Insurance S.C.',
  'Other Licensed Insurer',
];

const SOURCE_OF_FUNDS = [
  ['legal_practice',      'Advocacy & Legal Practice Services (የጥብቅና አገልግሎት ክፍያ)'],
  ['business_operations', 'Commercial Trading / Business Revenue (የንግድ ገቢ)'],
  ['employment_salary',   'Employment Salary / Professional Remuneration (ደመወዝ)'],
  ['investment_capital',  'Investment & Real Estate Yields (የኢንቨስትመንት ገቢ)'],
  ['inheritance_family',  'Inheritance / Family Remittance (ውርስ ወይም የቤተሰብ ድጋፍ)'],
];

const PEP_CATEGORIES = [
  ['domestic',           'Domestic PEP (የሀገር ውስጥ ፖለቲካዊ ተጋላጭ ሰው - ሚኒስትር፣ ዳኛ፣ ወዘተ)'],
  ['foreign',            'Foreign PEP (የውጭ ሀገር ከፍተኛ የመንግስት ኃላፊ)'],
  ['international_org',  'Senior International Org Official (የአለም አቀፍ ድርጅት ኃላፊ)'],
  ['family_associate',   'Immediate Family Member or Close Associate (የቅርብ ቤተሰብ ወይም ተባባሪ)'],
];

export default function KycSubmitPage() {
  const qc = useQueryClient();
  const submit = useSubmitKyc();
  const currentUser = useAuthStore((s) => s.user);
  const isLawyer = (currentUser?.roles || []).includes('lawyer');

  /* ── Current KYC status (from /users/me) ── */
  const { data: me, isLoading } = useQuery({
    queryKey: ['kyc-status'],
    queryFn: async () => {
      const res = await api.get('/users/me');
      return res?.data?.data;
    },
  });

  const [clientType, setClientType] = useState('individual'); // 'individual' | 'business'
  const [form, setForm] = useState({
    document_type:               'fayda_id',
    document_number:             '',
    document_front_url:          '',
    document_back_url:           '',
    selfie_url:                  '',
    license_document_url:        '',
    poa_document_url:            '',
    commercial_reg_document_url: '',
    tax_clearance_url:           '',
    insurance_document_url:      '',
    user_type:                   isLawyer ? 'lawyer' : 'customer',
    first_name:                  '',
    father_name:                 '',
    grandfather_name:            '',
    nationality:                 'ET',
    license_number:              '',
    license_level:               'federal_high_court',
    advocate_type:               'individual',
    license_expiry_date:         '',
    bar_association:             'Ethiopian Federal Advocates Association (EFAA)',
    efaa_membership_number:      '',
    insurance_policy_number:     '',
    insurance_provider:          'Ethiopian Insurance Corporation (የኢትዮጵያ መድን ድርጅት)',
    disciplinary_cleared:        true,
    fayda_consent:               true,
    tin_number:                  '',
    date_of_birth:               '',
    address:                     '',
    company_name:                '',
    entity_type:                 'plc',
    poa_number:                  '',
    is_pep:                      false,
    pep_category:                'domestic',
    pep_details:                 '',
    ubo_declaration:             '',
    source_of_funds:             isLawyer ? 'legal_practice' : 'business_operations',
  });

  useEffect(() => {
    if (isLawyer) {
      setForm((f) => ({ ...f, user_type: 'lawyer', source_of_funds: 'legal_practice' }));
    }
  }, [isLawyer]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!form.document_front_url) return toast.error('Front document scan is required');
    if (!form.document_number)    return toast.error('Document identification number is required');

    if (!form.fayda_consent) {
      return toast.error('Digital identity verification consent is required under Proclamation No. 1284/2023');
    }

    if (isLawyer) {
      if (!form.first_name || !form.father_name) {
        return toast.error('Advocate full Ethiopian name (First & Father name) is required');
      }
      if (!form.license_number) return toast.error('Ministry of Justice advocacy license number is required');
      if (!form.license_document_url) return toast.error('Advocacy license document scan is required');
      if (!form.tin_number) return toast.error('Taxpayer Identification Number (TIN) is required');
      if (!form.insurance_policy_number) return toast.error('Professional Indemnity Insurance Policy Number is required (Proc. 1249/2021 Art. 37)');
      if (!form.insurance_document_url) return toast.error('Professional Indemnity Insurance Certificate is required');
    }

    if (!isLawyer && clientType === 'business') {
      if (!form.company_name) return toast.error('Company / organization name is required');
      if (!form.tin_number) return toast.error('Business Tax Identification Number (TIN) is required');
      if (!form.commercial_reg_document_url) return toast.error('Commercial Registration Certificate scan is required');
    }

    try {
      const payload = {
        ...form,
        user_type: isLawyer ? 'lawyer' : clientType === 'business' ? 'business' : 'customer',
        document_type: clientType === 'business' ? 'commercial_reg' : form.document_type,
      };

      await submit.mutateAsync(payload);
      toast.success('KYC submitted. Compliance team will review it within 24 hours.');
      qc.invalidateQueries({ queryKey: ['kyc-status'] });
      qc.invalidateQueries({ queryKey: ['users', 'me'] });
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || err?.message || 'Failed to submit KYC');
    }
  };

  const status = me?.kyc_status || 'none';
  const rejectionReason = me?.kyc_rejection_reason;

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="card card-body animate-pulse space-y-3">
          <div className="h-6 bg-slate-200 rounded w-1/3" />
          <div className="h-4 bg-slate-200 rounded w-2/3" />
        </div>
      </div>
    );
  }

  /* ─── Fully verified ─── */
  if (status === 'approved' || status === 'verified') {
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <Header isLawyer={isLawyer} />
        <StatusCard status="approved" tier={me?.kyc_tier} verifiedAt={me?.kyc_verified_at} isLawyer={isLawyer} />
        <div className="card card-body bg-white border-slate-200 p-6 space-y-2 rounded-xl shadow-xs">
          <h3 className="font-bold text-navy-950 flex items-center gap-2">
            <ShieldCheck size={20} className="text-emerald-600" /> Verification Complete 🎉
          </h3>
          <p className="text-sm text-ink-600 leading-relaxed">
            {isLawyer
              ? 'Your legal advocacy credentials have been verified with the Ministry of Justice. Your profile is eligible for public discovery, client appointments, and legal escrow.'
              : 'Your client identity has been verified in compliance with Ethiopian AML/CFT regulations. You may now enter formal retainer agreements and execute legal representations.'}
          </p>
        </div>
      </div>
    );
  }

  /* ─── Under review ─── */
  if (status === 'pending') {
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <Header isLawyer={isLawyer} />
        <StatusCard status="pending" submittedAt={me?.kyc_submitted_at || me?.updated_at} isLawyer={isLawyer} />
        <div className="card card-body bg-white border-slate-200 p-6 space-y-2 rounded-xl shadow-xs">
          <h3 className="font-bold text-navy-950 flex items-center gap-2">
            <Clock size={20} className="text-amber-600" /> Verification Under Review
          </h3>
          <p className="text-sm text-ink-600 leading-relaxed">
            Our compliance officers are verifying your credentials against official registry records. This review typically takes under 24 hours.
          </p>
          <p className="text-xs text-ink-500">
            You will receive in-app and email notifications as soon as verification is confirmed.
          </p>
        </div>
      </div>
    );
  }

  /* ─── Form View: Rejected or New ─── */
  const isRejected = status === 'rejected';

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      <Header isLawyer={isLawyer} />
      <StatusCard status={status} isLawyer={isLawyer} />

      {isRejected && (
        <div className="card card-body border-2 border-danger-300 bg-danger-50/50 text-danger-950 space-y-2 p-5 rounded-xl">
          <div className="flex items-center gap-2 font-bold text-sm">
            <AlertTriangle size={18} className="text-danger-600 shrink-0" />
            Your previous verification submission was rejected
          </div>
          <p className="text-xs text-danger-900 bg-white p-3 rounded-lg border border-danger-200 font-medium">
            <strong>Reason:</strong> {rejectionReason || 'Document unreadable, expired, or missing annual practicing stamp.'}
          </p>
          <p className="text-xs text-danger-800">
            Please correct the issues indicated above and resubmit with updated scans.
          </p>
        </div>
      )}

      {/* Client Type Selector (for customers only) */}
      {!isLawyer && (
        <div className="card card-body bg-white border-slate-200 p-4 rounded-xl shadow-xs">
          <div className="text-xs font-bold text-navy-950 uppercase tracking-wide mb-3">Verification Track</div>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setClientType('individual')}
              className={`p-3 rounded-xl border text-left flex items-start gap-3 transition-all ${
                clientType === 'individual'
                  ? 'border-brand-600 bg-brand-50/40 text-brand-900 ring-2 ring-brand-500/20'
                  : 'border-slate-200 hover:border-slate-300 text-slate-700'
              }`}
            >
              <User size={18} className="mt-0.5 text-brand-700 shrink-0" />
              <div>
                <div className="text-sm font-bold">Individual / Personal</div>
                <div className="text-xs text-ink-500 mt-0.5">Fayda National ID, Kebele ID, or Passport</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setClientType('business')}
              className={`p-3 rounded-xl border text-left flex items-start gap-3 transition-all ${
                clientType === 'business'
                  ? 'border-brand-600 bg-brand-50/40 text-brand-900 ring-2 ring-brand-500/20'
                  : 'border-slate-200 hover:border-slate-300 text-slate-700'
              }`}
            >
              <Building2 size={18} className="mt-0.5 text-brand-700 shrink-0" />
              <div>
                <div className="text-sm font-bold">Business / Enterprise (KYB)</div>
                <div className="text-xs text-ink-500 mt-0.5">Commercial Registration & MoTRI Trade License</div>
              </div>
            </button>
          </div>
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-6">
        {/* Ethiopian Naming Convention & Legal Identity */}
        <section className="card bg-white border-slate-200 shadow-xs overflow-hidden rounded-xl">
          <header className="card-header font-bold text-sm text-navy-950 bg-slate-50 border-b border-slate-100 flex items-center gap-2">
            <User size={16} className="text-brand-700" />
            {isLawyer
              ? 'Advocate Personal Identity (የጠበቃው ማንነት መረጃ)'
              : clientType === 'business'
              ? 'Entity & Authorized Signatory (የድርጅቱና ህጋዊ ወኪል መረጃ)'
              : 'Client Personal Identity (የደንበኛው ማንነት መረጃ)'}
          </header>

          <div className="card-body space-y-4">
            {/* 3-Part Ethiopian Name */}
            <div>
              <label className="label text-xs font-semibold mb-1">
                Full Name in Ethiopian Legal Sequence (ስም ፣ የአባት ስም ፣ የአያት ስም)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  value={form.first_name}
                  onChange={(e) => set('first_name', e.target.value)}
                  placeholder="First Name (ስም)"
                  required
                />
                <Input
                  value={form.father_name}
                  onChange={(e) => set('father_name', e.target.value)}
                  placeholder="Father's Name (የአባት ስም)"
                  required
                />
                <Input
                  value={form.grandfather_name}
                  onChange={(e) => set('grandfather_name', e.target.value)}
                  placeholder="Grandfather's Name (የአያት ስም)"
                  required
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 pt-1">
              {clientType === 'business' && !isLawyer ? (
                <>
                  <div>
                    <label className="label text-xs font-semibold">Registered Entity Legal Structure</label>
                    <select
                      className="input text-xs"
                      value={form.entity_type}
                      onChange={(e) => set('entity_type', e.target.value)}
                    >
                      {ENTITY_TYPES.map(([v, l]) => (
                        <option key={v} value={v}>{l}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label text-xs font-semibold">Registered Company Name</label>
                    <Input
                      value={form.company_name}
                      onChange={(e) => set('company_name', e.target.value)}
                      placeholder="e.g. Abyssinia Legal Consultancy PLC"
                      required
                    />
                  </div>
                  <div>
                    <label className="label text-xs font-semibold">Commercial Registration / License No. (MoTRI)</label>
                    <Input
                      value={form.document_number}
                      onChange={(e) => set('document_number', e.target.value)}
                      placeholder="MoTRI/AA/14/000000"
                      required
                    />
                  </div>
                  <div>
                    <label className="label text-xs font-semibold">DARA Authenticated Power of Attorney Code</label>
                    <Input
                      value={form.poa_number}
                      onChange={(e) => set('poa_number', e.target.value)}
                      placeholder="DARA/POA/2024/0000"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="label text-xs font-semibold">Identification Document Type</label>
                    <select
                      className="input text-xs"
                      value={form.document_type}
                      onChange={(e) => set('document_type', e.target.value)}
                    >
                      {DOC_TYPES.map(([v, l]) => (
                        <option key={v} value={v}>{l}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label text-xs font-semibold">Document / ID Number (የመታወቂያ ቁጥር)</label>
                    <Input
                      value={form.document_number}
                      onChange={(e) => set('document_number', e.target.value)}
                      placeholder={form.document_type === 'fayda_id' ? '12-digit Fayda FIN (e.g. 1234 5678 9012)' : 'ET-00000000'}
                      required
                    />
                  </div>
                </>
              )}

              <div>
                <label className="label text-xs font-semibold">Taxpayer Identification Number (TIN)</label>
                <Input
                  value={form.tin_number}
                  onChange={(e) => set('tin_number', e.target.value)}
                  placeholder="10-digit TIN (e.g. 0012345678)"
                  required={isLawyer || clientType === 'business'}
                />
              </div>

              <div>
                <label className="label text-xs font-semibold">Date of Birth / Registration Date</label>
                <Input
                  type="date"
                  value={form.date_of_birth}
                  onChange={(e) => set('date_of_birth', e.target.value)}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="label text-xs font-semibold flex items-center gap-1">
                  <MapPin size={13} className="text-slate-400" /> Physical Address (Region, City, Sub-city, Woreda, Kebele)
                </label>
                <Input
                  value={form.address}
                  onChange={(e) => set('address', e.target.value)}
                  placeholder="e.g. Addis Ababa, Bole Sub-City, Woreda 03, House No. 412"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Lawyer Professional Licensing Section (Advocacy Proclamation 1249/2021) */}
        {isLawyer && (
          <section className="card bg-white border-indigo-100 shadow-xs overflow-hidden rounded-xl">
            <header className="card-header font-bold text-sm text-navy-950 bg-indigo-50/50 border-b border-indigo-100 flex items-center gap-2">
              <Award size={16} className="text-indigo-600" />
              Federal Advocacy Licensing (የፌዴራል የጥብቅና አገልግሎት ፈቃድ - አዋጅ ቁጥር 1249/2013)
            </header>

            <div className="card-body grid sm:grid-cols-2 gap-4">
              <div>
                <label className="label text-xs font-semibold">Ministry of Justice Advocacy License No.</label>
                <Input
                  value={form.license_number}
                  onChange={(e) => set('license_number', e.target.value)}
                  placeholder="e.g. MoJ/FED/ADV/2024/000"
                  required
                />
              </div>

              <div>
                <label className="label text-xs font-semibold">Court Practicing Jurisdiction Level</label>
                <select
                  className="input text-xs"
                  value={form.license_level}
                  onChange={(e) => set('license_level', e.target.value)}
                  required
                >
                  {COURT_LEVELS.map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label text-xs font-semibold">Practice Organization Form (አሰራር ዘይቤ)</label>
                <select
                  className="input text-xs"
                  value={form.advocate_type}
                  onChange={(e) => set('advocate_type', e.target.value)}
                >
                  <option value="individual">Individual Advocate (የግል ጠበቃ)</option>
                  <option value="partnership">Advocacy Partnership / Law Firm (የጥብቅና ሽርክና ማህበር)</option>
                </select>
              </div>

              <div>
                <label className="label text-xs font-semibold">Annual Practicing Certificate Expiration / Stamp</label>
                <Input
                  type="date"
                  value={form.license_expiry_date}
                  onChange={(e) => set('license_expiry_date', e.target.value)}
                />
              </div>

              <div className="sm:col-span-2 grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label text-xs font-semibold">Professional Bar Association / Law Society</label>
                  <Input
                    value={form.bar_association}
                    onChange={(e) => set('bar_association', e.target.value)}
                    placeholder="Ethiopian Federal Advocates Association (EFAA / የኢትዮጵያ ፌዴራል ጠበቆች ማህበር)"
                  />
                </div>
                <div>
                  <label className="label text-xs font-semibold">EFAA Bar Membership ID No.</label>
                  <Input
                    value={form.efaa_membership_number}
                    onChange={(e) => set('efaa_membership_number', e.target.value)}
                    placeholder="e.g. EFAA/MEM/2024/000"
                  />
                </div>
              </div>

              {/* Mandatory Professional Indemnity Insurance (Proc. 1249/2021 Art. 37) */}
              <div className="sm:col-span-2 pt-2 border-t border-indigo-100">
                <div className="text-xs font-bold text-navy-950 flex items-center gap-1.5 mb-2">
                  <ShieldCheck size={14} className="text-indigo-600" />
                  Professional Indemnity Insurance Coverage (የሙያ ኃላፊነት መድን - አዋጅ 1249/2013 አንቀጽ 37)
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label text-xs font-semibold">Underwriting Insurance Company</label>
                    <select
                      className="input text-xs"
                      value={form.insurance_provider}
                      onChange={(e) => set('insurance_provider', e.target.value)}
                    >
                      {INSURANCE_PROVIDERS.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label text-xs font-semibold">Insurance Policy Number</label>
                    <Input
                      value={form.insurance_policy_number}
                      onChange={(e) => set('insurance_policy_number', e.target.value)}
                      placeholder="e.g. POL/PI/2024/09123"
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Disciplinary Good Standing Affirmation (Art. 45) */}
              <div className="sm:col-span-2 p-3 bg-indigo-50/60 rounded-lg border border-indigo-100">
                <label className="flex items-start gap-2.5 cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    checked={form.disciplinary_cleared}
                    onChange={(e) => set('disciplinary_cleared', e.target.checked)}
                    className="checkbox checkbox-sm mt-0.5"
                  />
                  <span className="text-navy-900 leading-relaxed">
                    <strong>Disciplinary Clearance Affirmation (አንቀጽ 45):</strong> I formally declare that I have not been suspended, disbarred, or sanctioned by the Ministry of Justice Advocates Disciplinary Committee, and I am in full good standing to provide federal advocacy services.
                  </span>
                </label>
              </div>
            </div>
          </section>
        )}

        {/* AML/CFT & Source of Funds (Proclamation No. 780/2013 & FIS Directives) */}
        <section className="card bg-white border-slate-200 shadow-xs overflow-hidden rounded-xl p-4 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <ShieldAlert size={16} className="text-amber-600" />
            <h3 className="font-bold text-xs text-navy-950 uppercase tracking-wide">
              AML/CFT Statutory Compliance & Source of Funds (አዋጅ ቁጥር 780/2005)
            </h3>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label text-xs font-semibold">Primary Source of Funds / Income</label>
              <select
                className="input text-xs"
                value={form.source_of_funds}
                onChange={(e) => set('source_of_funds', e.target.value)}
              >
                {SOURCE_OF_FUNDS.map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </div>

            {clientType === 'business' && !isLawyer && (
              <div className="sm:col-span-2">
                <label className="label text-xs font-semibold">
                  Ultimate Beneficial Ownership (UBO) Declaration (ተጠቃሚ ባለቤቶች - $\ge 10\%$ ድርሻ)
                </label>
                <textarea
                  className="textarea textarea-bordered text-xs w-full bg-white font-mono"
                  rows={2}
                  value={form.ubo_declaration}
                  onChange={(e) => set('ubo_declaration', e.target.value)}
                  placeholder="State natural persons owning >= 10% equity: Full Legal Name, Nationality, Fayda FIN / Passport No., and Ownership %."
                />
              </div>
            )}
          </div>

          {/* Politically Exposed Persons (PEP) Self-Declaration */}
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
            <label className="font-bold text-xs text-navy-950 flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_pep}
                onChange={(e) => set('is_pep', e.target.checked)}
                className="checkbox checkbox-sm"
              />
              <span>I or an immediate family member am a Politically Exposed Person (PEP / ፖለቲካዊ ተጋላጭ ሰው)</span>
            </label>
            <p className="text-[11px] text-ink-500 leading-relaxed">
              Under Ethiopian AML/CFT Proclamation No. 780/2013 and Financial Intelligence Service (FIS) Directives, legal practitioners and designated institutions must apply enhanced due diligence to Politically Exposed Persons.
            </p>
            {form.is_pep && (
              <div className="grid sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="label text-xs font-semibold">PEP Categorization</label>
                  <select
                    className="input text-xs"
                    value={form.pep_category}
                    onChange={(e) => set('pep_category', e.target.value)}
                  >
                    {PEP_CATEGORIES.map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label text-xs font-semibold">Public Office / Position Held</label>
                  <Input
                    value={form.pep_details}
                    onChange={(e) => set('pep_details', e.target.value)}
                    placeholder="e.g. Senior Government Official, Judicial Officer, Ambassador"
                    className="text-xs"
                  />
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Digital ID Statutory Consent (Digital ID Proclamation No. 1284/2023) */}
        <section className="card bg-brand-50/50 border-brand-200 shadow-xs overflow-hidden rounded-xl p-4">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={form.fayda_consent}
              onChange={(e) => set('fayda_consent', e.target.checked)}
              className="checkbox checkbox-sm text-brand-700 mt-0.5 shrink-0"
              required
            />
            <div className="space-y-1">
              <span className="font-bold text-xs text-navy-950 block">
                Statutory Electronic Consent for National Digital ID Verification (አዋጅ ቁጥር 1284/2015 አንቀጽ 18)
              </span>
              <p className="text-[11px] text-ink-600 leading-relaxed">
                In compliance with the Ethiopian Digital ID Proclamation No. 1284/2023, I hereby give express, freely given legal consent for Catchy Finote-hig and authorized compliance verifiers to validate my identification details and National ID (Fayda FIN) against the National ID Program and official government registers for the sole purpose of identity verification and legal practice qualification.
              </p>
            </div>
          </label>
        </section>

        {/* Uploads Section */}
        <section className="card bg-white border-slate-200 shadow-xs overflow-hidden rounded-xl">
          <header className="card-header font-bold text-sm text-navy-950 bg-slate-50 border-b border-slate-100 flex items-center gap-2">
            <Upload size={16} className="text-brand-700" />
            Verification Document Uploads (ምስክር ወረቀቶችና የሰነድ ማረጋገጫዎች)
          </header>

          <div className="card-body space-y-4">
            <p className="text-xs text-ink-500">
              Scans must be high resolution (PDF, PNG, JPG). Ensure official stamps, signatures, and document edges are clearly visible.
            </p>

            <div className={`grid gap-4 ${isLawyer ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3' : clientType === 'business' ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-3'}`}>
              <FileDropzone
                label="Front of ID Scan"
                required
                value={form.document_front_url}
                onUploaded={(url) => set('document_front_url', url)}
              />

              <FileDropzone
                label="Back of ID Scan"
                value={form.document_back_url}
                onUploaded={(url) => set('document_back_url', url)}
              />

              <FileDropzone
                label="Verification Selfie holding ID"
                required
                value={form.selfie_url}
                onUploaded={(url) => set('selfie_url', url)}
              />

              {isLawyer && (
                <>
                  <FileDropzone
                    label="Advocacy License (with annual stamp)"
                    required
                    value={form.license_document_url}
                    onUploaded={(url) => set('license_document_url', url)}
                  />
                  <FileDropzone
                    label="Professional Indemnity Insurance Policy (Art. 37)"
                    required
                    value={form.insurance_document_url}
                    onUploaded={(url) => set('insurance_document_url', url)}
                  />
                  <FileDropzone
                    label="MoR Tax Clearance Scan (Optional)"
                    value={form.tax_clearance_url}
                    onUploaded={(url) => set('tax_clearance_url', url)}
                  />
                </>
              )}

              {!isLawyer && clientType === 'business' && (
                <>
                  <FileDropzone
                    label="Commercial Registration (MoTRI)"
                    required
                    value={form.commercial_reg_document_url}
                    onUploaded={(url) => set('commercial_reg_document_url', url)}
                  />
                  <FileDropzone
                    label="DARA Power of Attorney Scan"
                    value={form.poa_document_url}
                    onUploaded={(url) => set('poa_document_url', url)}
                  />
                </>
              )}
            </div>
          </div>
        </section>

        {/* Submit CTA */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
          <div className="text-xs text-ink-500 flex items-center gap-1.5">
            <ShieldAlert size={14} className="text-slate-400" />
            All uploaded identification documents are encrypted using AES-256-GCM.
          </div>
          <Button type="submit" disabled={submit.isPending} className="w-full sm:w-auto px-8">
            <CheckCircle2 size={16} className="mr-1.5" />
            {submit.isPending ? 'Submitting Documents…' : isRejected ? 'Resubmit for Review' : 'Submit for Verification'}
          </Button>
        </div>
      </form>
    </div>
  );
}

/* ─────────── Supporting Sub-components ─────────── */

function Header({ isLawyer }) {
  return (
    <div className="flex items-center gap-3">
      <div className="w-12 h-12 rounded-xl bg-brand-50 flex items-center justify-center text-brand-700 shrink-0">
        <IdCard size={24} />
      </div>
      <div>
        <h1 className="text-2xl font-black text-navy-950 tracking-tight">
          {isLawyer ? 'Advocate Credential & Identity Verification' : 'Identity Verification (KYC)'}
        </h1>
        <p className="text-xs sm:text-sm text-ink-500 mt-0.5">
          {isLawyer
            ? 'Compliant with Federal Advocacy Service Proclamation No. 1249/2021.'
            : 'Required for executing formal legal representation and retainers in Ethiopia.'}
        </p>
      </div>
    </div>
  );
}

function StatusCard({ status, tier, submittedAt, verifiedAt, isLawyer }) {
  const meta = {
    none:     { icon: IdCard,        tone: 'text-ink-500',     bg: 'bg-slate-100',  label: 'Not Started' },
    pending:  { icon: Clock,         tone: 'text-amber-600',   bg: 'bg-amber-100',  label: 'Pending Review' },
    approved: { icon: CheckCircle2,  tone: 'text-emerald-600', bg: 'bg-emerald-100',label: 'Fully Verified' },
    verified: { icon: CheckCircle2,  tone: 'text-emerald-600', bg: 'bg-emerald-100',label: 'Fully Verified' },
    rejected: { icon: XCircle,       tone: 'text-danger-600',  bg: 'bg-danger-100', label: 'Verification Rejected' },
  }[status] || { icon: IdCard, tone: 'text-ink-500', bg: 'bg-slate-100', label: status };

  const Icon = meta.icon;

  return (
    <div className="card card-body flex items-center gap-3.5 bg-white border-slate-200 p-4 rounded-xl shadow-xs">
      <div className={`w-10 h-10 rounded-full ${meta.bg} flex items-center justify-center shrink-0`}>
        <Icon size={20} className={meta.tone} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-bold text-sm text-navy-950 flex items-center gap-2">
          <span>Verification Status:</span>
          <span className="capitalize text-brand-700">{meta.label}</span>
          {(status === 'approved' || status === 'verified') && tier && (
            <span className="text-[10px] uppercase font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200">
              Tier {tier}
            </span>
          )}
        </div>
        <div className="text-xs text-ink-500 mt-0.5">
          {(status === 'approved' || status === 'verified') && verifiedAt && `Verified on ${new Date(verifiedAt).toLocaleDateString()}`}
          {status === 'pending'  && submittedAt && `Submitted on ${new Date(submittedAt).toLocaleString()}`}
          {status === 'pending'  && !submittedAt && 'Your documents are in the review queue.'}
          {status === 'rejected' && 'Please review the notes and resubmit with updated documents.'}
          {status === 'none'     && (isLawyer ? 'Submit your Advocacy License and ID to enable client bookings.' : 'Verify your identity to unlock retainers and representation.')}
        </div>
      </div>
    </div>
  );
}
