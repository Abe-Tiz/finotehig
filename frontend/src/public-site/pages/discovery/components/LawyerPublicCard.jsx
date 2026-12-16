import { Link } from 'react-router-dom';
import { 
  MapPin, Languages, Star, BadgeCheck, ArrowRight, Sparkles,
  ShieldCheck, Clock, Navigation
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AmountDisplay } from '../../../../shared/components/money/AmountDisplay';
import { Button } from '../../../../shared/components/ui/Button';
import { TierBadge } from '../../../../shared/components/ui/TierBadge';

export function LawyerPublicCard({ lawyer }) {
  const { t } = useTranslation();
  
  const isPilotMode = lawyer.is_free_pilot === true;
  const price = lawyer.hourly_rate_minor;
  
  const isVerified = 
    lawyer.is_verified === true || 
    lawyer.verification_status === 'verified' || 
    lawyer.kyc_status === 'approved';

  const initials = (lawyer.full_name || t('publicLawyer.lawyer')).split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div className="group relative bg-white rounded-[1.5rem] border border-slate-200/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_20px_40px_rgb(0,0,0,0.08)] hover:-translate-y-1 transition-all duration-300 flex flex-col overflow-hidden h-full">
      
      {/* Decorative Top Mesh Gradient */}
      <div className="absolute top-0 left-0 w-full h-32 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-brand-50 via-white to-transparent opacity-80 pointer-events-none" />

      <div className="p-6 flex flex-col h-full relative z-10">
        
        {/* Header: Avatar, Name, Badges */}
        <div className="flex items-start gap-4">
          
          {/* Avatar */}
          <div className="relative shrink-0">
            <div className="absolute inset-0 bg-gradient-to-tr from-brand-500 to-indigo-500 rounded-full blur-[2px] opacity-20 group-hover:opacity-40 transition-opacity duration-300"></div>
            <div className="w-16 h-16 rounded-full bg-white p-0.5 relative z-10">
              <div className="w-full h-full rounded-full bg-navy-900 text-white flex items-center justify-center font-bold text-xl shadow-inner">
                {initials}
              </div>
            </div>
          </div>
          
          <div className="flex-1 min-w-0 pt-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-extrabold text-slate-900 text-lg group-hover:text-brand-700 transition-colors truncate">
                {lawyer.full_name || t('publicLawyer.lawyer')}
              </h3>

              {lawyer.loyalty_tier && (
                <div className="shrink-0 scale-90 origin-left">
                  <TierBadge tier={lawyer.loyalty_tier} />
                </div>
              )}
              
              {isVerified && (
                <div className="group/verified relative flex items-center justify-center shrink-0 cursor-help" title={t('publicLawyer.verified_profile')} aria-label={t('publicLawyer.verified_profile')}>
                  <BadgeCheck size={20} className="text-blue-500 fill-blue-100" />
                  <div className="absolute bottom-full mb-2 hidden group-hover/verified:block w-max bg-navy-900 text-white text-[11px] font-medium py-1.5 px-3 rounded-lg shadow-xl z-20">
                    {t('publicLawyer.verified_profile')}
                    <div className="absolute top-full left-1/2 -translate-x-1/2 border-[5px] border-transparent border-t-navy-900"></div>
                  </div>
                </div>
              )}
            </div>
            
            {/* Specialties */}
            <div className="flex flex-wrap gap-1.5 mt-2.5">
              {(lawyer.specialties || []).slice(0, 2).map((spec, idx) => (
                <span key={idx} className="bg-slate-100/80 border border-slate-200/60 text-slate-600 text-[11px] font-bold px-2.5 py-1 rounded-md">
                  {spec}
                </span>
              ))}
            </div>
          </div>
        </div>
        
        {/* Meta Info */}
        <div className="flex flex-wrap items-center gap-3 mt-6">
          {lawyer.practice_address?.city && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
              <MapPin size={13} className="text-brand-700" /> 
              {lawyer.practice_address.city}
            </span>
          )}
          {lawyer.languages?.length > 0 && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
              <Languages size={13} className="text-brand-700" />
              {lawyer.languages.join(', ').toUpperCase()}
            </span>
          )}
        </div>

        {/* Rating */}
        <div className="mt-5 flex items-center gap-2">
          <div className="flex items-center gap-0.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star 
                key={star} 
                size={14} 
                className={star <= Math.round(lawyer.rating_avg || 0) ? "text-amber-400 fill-amber-400" : "text-slate-200 fill-slate-200"} 
              />
            ))}
          </div>
          <span className="text-sm font-bold text-slate-900 ml-1">
            {Number(lawyer.rating_avg || 0).toFixed(1)}
          </span>
          <span className="text-xs text-slate-400 font-medium">
            {t('publicLawyer.review_count', { count: lawyer.rating_count || 0 })}
          </span>
        </div>

        {/* ✅ DISTANCE BADGE (FIXED) */}
        {lawyer.distance_km != null && (
          <div className="flex items-center gap-1.5 text-xs font-bold text-orange-600 bg-orange-50 border border-orange-100 w-fit px-2.5 py-1 rounded-md mt-3">
            <Navigation size={12} className="text-orange-500" /> 
            {t('findLawyer.distance_away', { distance: lawyer.distance_km })}
          </div>
        )}

        {/* CLEAR PAYMENT SECTION */}
        <div className="mt-auto pt-6">
          <div className="bg-slate-50/80 rounded-xl p-4 border border-slate-100 mb-4">
            <div className="flex items-end justify-between">
              
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 flex items-center gap-1">
                  {isPilotMode ? t('publicLawyer.pilot_price') : t('publicLawyer.hourly_rate')}
                </span>
                
                {isPilotMode ? (
                  <div className="flex flex-col">
                    <span className="inline-flex items-center gap-1.5 text-amber-600 font-extrabold text-xl tracking-tight">
                      <Sparkles size={18} className="text-amber-500" />
                      {t('services.free_pilot')}
                    </span>
                  </div>
                ) : price != null && Number(price) > 0 ? (
                  <div className="flex items-baseline gap-1">
                    <AmountDisplay 
                      amountMinor={price} 
                      currency={lawyer.currency || "ETB"} 
                      className="font-extrabold text-navy-900 text-2xl tracking-tight" 
                    />
                    <span className="text-xs font-bold text-slate-400 flex items-center gap-1">
                      <Clock size={12} /> {t('publicLawyer.hourly_suffix')}
                    </span>
                  </div>
                ) : (
                  <span className="text-sm font-semibold text-slate-500">{t('publicLawyer.pricing_on_request')}</span>
                )}
              </div>

            </div>
          </div>
          
          <div className="flex items-center justify-between">
            <Link to={`/lawyers/${lawyer.id || lawyer._id}`} className="w-full">
              <Button 
                size="md" 
                className="w-full bg-navy-900 hover:bg-navy-800 text-white shadow-md font-bold rounded-xl group/btn transition-all duration-300 h-11"
              >
                {t('findLawyer.view_profile')}
                <ArrowRight size={16} className="ml-2 w-0 -translate-x-2 opacity-0 group-hover/btn:w-4 group-hover/btn:translate-x-0 group-hover/btn:opacity-100 transition-all duration-300" />
              </Button>
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
}
