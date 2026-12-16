import { useTranslation } from 'react-i18next';
import { Briefcase, MapPin, Video, Banknote } from 'lucide-react';

export function LawyerAboutSection({ profile }) {
  const { t } = useTranslation();
  if (!profile?.bio) return null;

  // Format the hourly rate from the payload (e.g., 150000 -> 1,500 ETB)
  const rate = profile.hourly_rate_minor ? (profile.hourly_rate_minor / 100).toLocaleString() : null;
  const currency = profile.currency || 'ETB';

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-ink-200 p-6 sm:p-8">
      <h2 className="text-xl font-bold text-navy-900 mb-4">{t('lawyerProfile.about')}</h2>
      
      <div className="prose prose-sm sm:prose-base text-ink-600 leading-relaxed whitespace-pre-wrap mb-6">
        {profile.bio}
      </div>

      {/* ★ Dynamic Grid showing all backend data */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6 border-t border-ink-100">
        
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-brand-50 flex items-center justify-center shrink-0 mt-0.5">
            <Briefcase size={16} className="text-brand-700" />
          </div>
          <div>
            <div className="text-xs font-bold text-ink-500 uppercase tracking-wider">{t('publicLawyer.specialties')}</div>
            <div className="text-sm font-medium text-navy-900 mt-0.5">
              {profile.specialties?.join(', ') || t('publicLawyer.general_practice')}
            </div>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-brand-50 flex items-center justify-center shrink-0 mt-0.5">
            <MapPin size={16} className="text-brand-700" />
          </div>
          <div>
            <div className="text-xs font-bold text-ink-500 uppercase tracking-wider">{t('publicLawyer.location')}</div>
            <div className="text-sm font-medium text-navy-900 mt-0.5">
              {profile.practice_address?.line1 ? `${profile.practice_address.line1}, ` : ''}
              {profile.practice_address?.city || t('publicLawyer.not_specified')}
            </div>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-brand-50 flex items-center justify-center shrink-0 mt-0.5">
            <Video size={16} className="text-brand-700" />
          </div>
          <div>
            <div className="text-xs font-bold text-ink-500 uppercase tracking-wider">{t('publicLawyer.service_modes')}</div>
            <div className="text-sm font-medium text-navy-900 mt-0.5 capitalize">
              {profile.service_modes?.map(m => t(`publicLawyer.mode_${m}`, { defaultValue: m.replace('_', ' ') })).join(' · ') || t('publicLawyer.mode_in_person')}
            </div>
          </div>
        </div>

        {rate && (
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center shrink-0 mt-0.5">
              <Banknote size={16} className="text-emerald-600" />
            </div>
            <div>
              <div className="text-xs font-bold text-ink-500 uppercase tracking-wider">{t('publicLawyer.hourly_rate')}</div>
              <div className="text-sm font-bold text-navy-900 mt-0.5">
                {rate} {currency} / {t('publicLawyer.hour')}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
