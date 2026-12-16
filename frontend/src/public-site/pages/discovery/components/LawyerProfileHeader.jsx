import { BadgeCheck, MapPin, Globe, Briefcase, Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TierBadge } from '../../../../shared/components/ui/TierBadge';

export function LawyerProfileHeader({ profile }) {
  const { t } = useTranslation();
  if (!profile) return null;

  const name = profile.display_name || profile.full_name || t('publicLawyer.lawyer');
  const initials = name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'L';
  const isVerified = profile.is_verified || profile.verification_status === 'verified';

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
      
      {/* 1. Cover Banner */}
      <div className="h-32 sm:h-56 w-full bg-gradient-to-r from-slate-900 via-slate-800 to-orange-600 relative">
        <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white via-transparent to-transparent bg-[length:20px_20px]"></div>
      </div>

      {/* 2. Profile Info Area */}
      <div className="px-6 sm:px-8 pb-8">
        
        {/* Flex container aligns avatar and text */}
        <div className="flex flex-col sm:flex-row gap-6 items-start">
          
          {/* Avatar (Pulls up into banner) */}
          <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-full border-4 border-white bg-orange-100 text-orange-600 flex items-center justify-center text-4xl sm:text-5xl font-extrabold shadow-lg shrink-0 -mt-16 sm:-mt-20 relative z-10">
            {initials}
          </div>

          {/* Name & Badges (Sits below banner) */}
          <div className="flex-1 sm:pt-4 w-full">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              
              <div className="flex flex-col gap-1.5">
                {/* Name Row */}
                <div className="flex items-center gap-3 flex-wrap">
                  <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                    {name}
                  </h1>
                  
                  {profile.loyalty_tier && (
                    <TierBadge tier={profile.loyalty_tier} className="scale-110 mt-1" />
                  )}
                </div>

                {/* Headline / Specialties */}
                <p className="text-lg sm:text-xl font-medium text-slate-600">
                  {profile.specialties?.join(' · ') || t('publicLawyer.legal_professional')}
                </p>
              </div>

              {/* Verified Badge */}
              {isVerified && (
                <div className="flex items-center gap-2 bg-blue-50 text-blue-700 border border-blue-200 px-3.5 py-1.5 rounded-full w-fit shadow-sm shrink-0">
                  <BadgeCheck size={20} className="fill-blue-600 text-white" />
                  <span className="text-xs sm:text-sm font-bold uppercase tracking-wide">{t('publicLawyer.verified_professional')}</span>
                </div>
              )}
            </div>

            {/* Stats Row */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 mt-5 text-sm text-slate-600">
              {profile.practice_address?.city && (
                <span className="flex items-center gap-2">
                  <MapPin size={18} className="text-slate-400" /> 
                  {profile.practice_address.city}, {profile.practice_address.region || t('publicLawyer.ethiopia')}
                </span>
              )}
              
              <span className="flex items-center gap-2">
                <Briefcase size={18} className="text-slate-400" /> 
                {t('publicLawyer.years_experience', { count: profile.years_of_experience || 0 })}
              </span>
              
              <span className="flex items-center gap-2">
                <Globe size={18} className="text-slate-400" /> 
                {profile.languages?.join(', ') || t('publicLawyer.english')}
              </span>

              <span className="flex items-center gap-1.5 text-amber-600 font-bold bg-amber-50 px-2.5 py-1 rounded-md border border-amber-200">
                <Star size={16} className="fill-amber-500" />
                {profile.rating_avg || '0'} ({t('publicLawyer.review_count', { count: profile.rating_count || 0 })})
              </span>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
