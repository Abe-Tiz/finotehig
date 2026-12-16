import { GraduationCap, BookOpen, Award } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function LawyerCredentialsList({ credentials = [], publications = [], badges = [] }) {
  const { t } = useTranslation();
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-ink-200 p-6 sm:p-8">
      <h2 className="text-xl font-bold text-navy-900 mb-6">{t('publicLawyer.credentials_title')}</h2>
      
      {credentials.length === 0 && publications.length === 0 && badges.length === 0 ? (
        <p className="text-sm text-ink-500 italic">{t('publicLawyer.no_credentials')}</p>
      ) : (
        <div className="space-y-6">
          {credentials.map((cred, idx) => (
            <div key={idx} className="flex gap-4">
              <div className="w-12 h-12 rounded-lg bg-brand-50 flex items-center justify-center shrink-0">
                <GraduationCap size={24} className="text-brand-700" />
              </div>
              <div>
                <h3 className="font-semibold text-navy-900">{cred.title || cred.degree || t('publicLawyer.degree_certificate')}</h3>
                <p className="text-sm text-ink-600">{cred.institution || cred.issuing_body || t('publicLawyer.institution')}</p>
                <p className="text-xs text-ink-500 mt-1">{cred.year_obtained || cred.date_issued || t('publicLawyer.date_unspecified')}</p>
              </div>
            </div>
          ))}

          {publications.length > 0 && (
            <div className="pt-6 border-t border-ink-100">
              <h3 className="text-sm font-bold text-ink-500 uppercase tracking-wider mb-4">{t('publicLawyer.publications')}</h3>
              {publications.map((pub, idx) => (
                <div key={idx} className="flex gap-4 mb-4">
                  <div className="w-10 h-10 rounded-lg bg-ink-50 flex items-center justify-center shrink-0">
                    <BookOpen size={20} className="text-ink-600" />
                  </div>
                  <div>
                    <h4 className="font-medium text-navy-900 text-sm">{pub.title}</h4>
                    <p className="text-xs text-ink-500">{pub.publisher} {pub.year ? `· ${pub.year}` : ''}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
