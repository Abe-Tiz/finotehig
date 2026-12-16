import { useState } from 'react';
import { Award, Check, Copy, ExternalLink, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export function CertificateCard({ certificate, onOpenModal }) {
  const [copied, setCopied] = useState(false);
  if (!certificate) return null;

  const code = certificate.verification_code;
  const issuedDate = certificate.issued_at
    ? new Date(certificate.issued_at).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'Recently';

  const copyCode = (e) => {
    e.stopPropagation();
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="card border border-slate-200 overflow-hidden hover:shadow-md transition-shadow bg-white flex flex-col justify-between">
      {/* Decorative Certificate Header */}
      <div className="bg-gradient-to-r from-navy-900 via-navy-800 to-brand-900 text-white p-5 relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 w-24 h-24 rounded-full bg-brand-500/10 pointer-events-none" />
        <div className="flex items-center justify-between relative z-10">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-amber-400/20 border border-amber-300/40 flex items-center justify-center">
              <Award size={18} className="text-amber-400" />
            </div>
            <span className="text-xs uppercase tracking-wider font-semibold text-amber-300">
              Verified Credential
            </span>
          </div>
          {certificate.cle_credit_hours > 0 && (
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-white/10 text-emerald-300 border border-white/20">
              {certificate.cle_credit_hours}h CLE
            </span>
          )}
        </div>

        <h3 className="mt-3 font-bold text-base text-white line-clamp-2">
          {certificate.course_title || 'Legal Continuing Education Certificate'}
        </h3>
        {certificate.course_title_am && (
          <p className="text-xs text-brand-200 mt-0.5 line-clamp-1">
            {certificate.course_title_am}
          </p>
        )}
      </div>

      {/* Body Details */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between text-xs text-ink-500 border-b border-slate-100 pb-2">
          <span>Date Issued</span>
          <span className="font-semibold text-navy-900">{issuedDate}</span>
        </div>

        {/* Verification Code with Copy */}
        <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 flex items-center justify-between text-xs">
          <div>
            <div className="text-[10px] uppercase font-bold text-ink-500 tracking-wider">
              Verification Code
            </div>
            <div className="font-mono font-semibold text-navy-900">{code}</div>
          </div>
          <button
            type="button"
            onClick={copyCode}
            className="p-1.5 rounded hover:bg-slate-200 text-ink-500 transition-colors"
            title="Copy verification code"
          >
            {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
          </button>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="p-4 pt-0 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <Link
          to={`/courses/verify/${code}`}
          target="_blank"
          className="text-xs font-medium text-brand-700 hover:text-brand-700 flex items-center gap-1"
        >
          <ShieldCheck size={14} /> Verify Publicly <ExternalLink size={11} />
        </Link>

        {onOpenModal && (
          <button
            type="button"
            onClick={() => onOpenModal(certificate)}
            className="btn btn-sm btn-primary"
          >
            View Certificate
          </button>
        )}
      </div>
    </div>
  );
}
