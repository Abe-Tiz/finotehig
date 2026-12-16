import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Download, Printer, ShieldCheck, X, ExternalLink, GraduationCap } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useMyCourseCertificates } from '../../../hooks/queries/useCoursesQuery';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { EmptyState } from '../../../shared/components/ui/EmptyState';
import { CertificateCard } from './components/CertificateCard';
import { useAuthStore } from '../../../store/authStore';
import { useHasRole } from '../../../hooks/usePermission';

export default function MyCertificatesPage() {
  const { data: certificates, isLoading } = useMyCourseCertificates();
  const [selectedCert, setSelectedCert] = useState(null);
  const currentUser = useAuthStore((s) => s.user);
  const hasRole = useHasRole();

  const isLawyer = hasRole('lawyer');
  const isAdmin = hasRole('admin');

  const items = certificates || [];

  const totalCleHours = items.reduce((acc, curr) => {
    return acc + (curr.cle_credit_hours || 0);
  }, 0);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
            <Award size={22} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-navy-900">
                {isLawyer ? 'Official CLE Certificates & Transcripts' : 'My Certificates'}
              </h1>
              {isLawyer && (
                <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Advocate Credentials
                </span>
              )}
            </div>
            <p className="text-sm text-ink-500">
              {isLawyer
                ? 'Continuing Legal Education (CLE) certificates verifiable for licensing compliance.'
                : 'Official legal credentials, verifiable badges, and proof of course completion.'}
            </p>
          </div>
        </div>

        <Link to="/app/courses/enrollments/me" className="btn btn-secondary">
          Back to My Courses
        </Link>
      </div>

      {/* Attorney CLE Record summary */}
      {isLawyer && items.length > 0 && (
        <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-900 to-teal-950 text-white flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
              <ShieldCheck size={24} />
            </div>
            <div>
              <div className="text-sm font-bold text-white">
                {totalCleHours.toFixed(1)} Accredited CLE Hours Earned
              </div>
              <div className="text-xs text-emerald-200">
                You have earned {items.length} verified credential certificates with public cryptographic validation.
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="btn btn-sm bg-white text-emerald-900 hover:bg-emerald-50 border-0 font-bold shrink-0 flex items-center gap-1.5"
          >
            <Printer size={14} /> Print CLE Transcript
          </button>
        </div>
      )}

      {/* Grid of Certificates */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Skeleton className="h-60 rounded-xl" />
          <Skeleton className="h-60 rounded-xl" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No certificates earned yet"
          description="Complete 100% of a course curriculum and pass its assessments to earn an official certificate."
          action={
            <Link to="/app/courses" className="btn btn-primary mt-2">
              Explore Courses
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((cert) => (
            <CertificateCard
              key={cert._id || cert.id}
              certificate={cert}
              onOpenModal={(c) => setSelectedCert(c)}
            />
          ))}
        </div>
      )}

      {/* Certificate Modal */}
      {selectedCert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl overflow-hidden my-8 border border-slate-200">
            {/* Modal Controls Bar */}
            <div className="bg-slate-900 text-white px-6 py-3 flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider font-semibold text-slate-300">
                Official Credential Viewer
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="btn btn-sm bg-white/10 hover:bg-white/20 text-white border-0 flex items-center gap-1.5"
                >
                  <Printer size={14} /> Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCert(null)}
                  className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Printable Certificate Canvas */}
            <div className="p-8 sm:p-12 bg-gradient-to-b from-amber-50/40 via-white to-amber-50/30 border-8 border-double border-amber-900/20 m-4 rounded-xl text-center space-y-6 relative">
              <div className="text-xs uppercase tracking-widest font-serif font-bold text-amber-800">
                Catchy Finote-hig • Legal Education Academy
              </div>

              <div className="space-y-2">
                <div className="w-16 h-16 mx-auto rounded-full bg-amber-100/80 border-2 border-amber-400 flex items-center justify-center text-amber-600 shadow-inner">
                  <Award size={34} />
                </div>
                <h2 className="text-2xl sm:text-3xl font-serif font-bold text-navy-950 tracking-wide">
                  Certificate of Completion
                </h2>
                <p className="text-xs text-ink-500 uppercase tracking-widest font-semibold">
                  This is proudly presented to
                </p>
              </div>

              {/* Recipient Name */}
              <div className="py-2 border-b-2 border-amber-300/60 max-w-md mx-auto">
                <span className="text-2xl sm:text-3xl font-serif font-bold text-navy-900">
                  {currentUser?.full_name || 'Enrolled Scholar'}
                </span>
              </div>

              {/* Achievement Text */}
              <p className="text-xs sm:text-sm text-ink-700 max-w-lg mx-auto leading-relaxed">
                for successfully fulfilling all coursework, assessments, and continuing requirements for
              </p>

              <h3 className="text-lg sm:text-xl font-bold text-navy-950 max-w-xl mx-auto">
                {selectedCert.course_title || 'Legal Practice & Law Course'}
              </h3>

              {selectedCert.cle_credit_hours > 0 && (
                <div className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                  Accredited for {selectedCert.cle_credit_hours} Continuing Legal Education (CLE) Hours
                </div>
              )}

              {/* Bottom Verification & Signatures */}
              <div className="pt-8 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-6 text-left">
                {/* QR Code Verification */}
                <div className="flex items-center gap-3">
                  <div className="p-1.5 bg-white rounded-lg border border-slate-300 shadow-xs">
                    <QRCodeSVG
                      value={`${window.location.origin}/courses/certificates/verify/${selectedCert.verification_code}`}
                      size={64}
                    />
                  </div>
                  <div className="text-xs space-y-0.5">
                    <div className="font-bold text-navy-900 flex items-center gap-1">
                      <ShieldCheck size={14} className="text-emerald-600" /> Tamper-Proof
                    </div>
                    <div className="font-mono text-[11px] text-ink-600">
                      Code: {selectedCert.verification_code}
                    </div>
                    <Link
                      to={`/courses/verify/${selectedCert.verification_code}`}
                      target="_blank"
                      className="text-brand-700 hover:underline flex items-center gap-0.5 text-[11px]"
                    >
                      Verify Online <ExternalLink size={10} />
                    </Link>
                  </div>
                </div>

                {/* Date and Issuer */}
                <div className="text-right text-xs text-ink-600 space-y-1">
                  <div>
                    <strong>Date:</strong>{' '}
                    {selectedCert.issued_at
                      ? new Date(selectedCert.issued_at).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        })
                      : 'Verified'}
                  </div>
                  <div className="text-[11px] text-ink-500">Finote-hig Academic Board</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
