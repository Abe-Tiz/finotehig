import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Clock, Tag, User, ShieldCheck, Star, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../shared/components/ui/Button';
import { AmountDisplay } from '../../shared/components/money/AmountDisplay';
import { usePaymentToggle } from '../../hooks/queries/useSettingsQuery'; 
import { useAuthStore } from '../../store/authStore';
import { GuestBookingPrompt } from '../pages/discovery/GuestBookingPrompt';

export function ServiceOfferingCard({ offering, onRequest }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  
  // ✅ Fetch global toggle state
  const { data: toggleData, isLoading: isLoadingToggle } = usePaymentToggle();
  const isPilotMode = toggleData?.pilot_mode === true || toggleData?.global === false;

  const accessToken = useAuthStore((s) => s.accessToken);

  const [promptOpen, setPromptOpen] = useState(false);
  const [promptNext, setPromptNext] = useState('/app/dashboard');

  // Determine price based on live pilot mode state
  const price = isPilotMode ? null : (offering.price_minor ?? 0);
  
  const lawyerId = offering.lawyer_id; 
  const lawyerName = offering.lawyer_name || t('services.legal_professional');
  const lawyerInitials = lawyerName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  const lawyerRating = offering.lawyer_rating || null;
  const reviewCount = offering.lawyer_review_count || 0;

  const handleClick = () => {
    if (onRequest) return onRequest(offering);

    const next = `/app/service-offerings?lawyer_id=${lawyerId}&request=${offering._id}`;

    if (!accessToken) {
      setPromptNext(next);
      setPromptOpen(true);
      return;
    }
    navigate(next);
  };

  return (
    <>
      <div className="card flex flex-col group hover:shadow-lg transition-all duration-300 border-ink-200 overflow-hidden h-full">
        
        {/* LAWYER INFO HEADER */}
        <div className="px-5 pt-5 pb-4 border-b border-ink-100 bg-ink-50/30 flex items-center justify-between">
          {lawyerId ? (
            <Link 
              to={`/lawyers/${lawyerId}`} 
              className="flex items-center gap-3 group/lawyer"
              onClick={(e) => e.stopPropagation()} 
            >
              <div className="w-10 h-10 rounded-full bg-navy-100 text-navy-700 flex items-center justify-center font-bold text-sm shadow-sm group-hover/lawyer:ring-2 group-hover/lawyer:ring-brand-500 transition-all shrink-0">
                {lawyerInitials}
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className="font-semibold text-navy-900 text-sm group-hover/lawyer:text-brand-700 transition-colors line-clamp-1">
                    {lawyerName}
                  </h4>
                  <ShieldCheck size={14} className="text-brand-700 fill-brand-50" />
                </div>
                
                {lawyerRating ? (
                  <div className="flex items-center gap-1 text-xs text-ink-500 mt-0.5">
                    <Star size={12} className="fill-warning-500 text-warning-500" />
                    <span className="font-medium text-navy-900">{Number(lawyerRating).toFixed(1)}</span>
                    <span>{t('services.review_count', { count: reviewCount })}</span>
                  </div>
                ) : (
                  <span className="text-xs text-ink-500 mt-0.5 flex items-center gap-1">
                    <User size={12} /> {t('services.legal_professional')}
                  </span>
                )}
              </div>
            </Link>
          ) : (
            <span className="text-xs text-ink-500">{t('services.lawyer_unavailable')}</span>
          )}
        </div>

        {/* Service Body */}
        <div className="p-5 flex flex-col flex-1">
          <h3 className="font-bold text-navy-900 text-lg leading-tight line-clamp-2 group-hover:text-brand-700 transition-colors mb-2">
            {offering.title}
          </h3>
          
          <p className="text-sm text-ink-500 line-clamp-2 flex-1 mb-4 leading-relaxed">
            {offering.description}
          </p>

          {/* Metadata Chips */}
          <div className="flex flex-wrap items-center gap-2 mb-5">
            {offering.lead_time_days != null && (
              <span className="chip bg-ink-100 text-ink-700 border-ink-200 text-[11px]">
                <Clock size={12} className="mr-1" /> 
                {t('services.days', { n: offering.lead_time_days })}
              </span>
            )}
            {offering.pricing_type && (
              <span className="chip bg-ink-100 text-ink-700 border-ink-200 text-[11px] capitalize">
                <Tag size={12} className="mr-1" /> 
                {t(`services.pricing_types.${offering.pricing_type}`, { defaultValue: offering.pricing_type })}
              </span>
            )}
          </div>

          {/* Price & CTA Footer */}
          <div className="mt-auto pt-4 border-t border-ink-100 flex items-end justify-between">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-ink-500 mb-1">
                {t('services.total_price')}
              </div>
              
              {/* ✅ Dynamic Price/Pilot Badge */}
              {isLoadingToggle ? (
                <div className="h-7 w-20 bg-slate-200 animate-pulse rounded-md"></div>
              ) : price == null ? (
                <span className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-700 px-2.5 py-1 rounded-md border border-amber-200 font-bold text-sm uppercase tracking-wide">
                  <Sparkles size={14} className="text-amber-500" />
                  {t('services.free_pilot')}
                </span>
              ) : (
                <AmountDisplay
                  amountMinor={price}
                  currency={offering.currency}
                  className="font-extrabold text-navy-900 text-xl"
                />
              )}
            </div>
            
            {/* ✅ Dynamic Button (Amber for Pilot Mode) */}
            <Button 
              size="md" 
              variant={isPilotMode ? "primary" : "secondary"}
              onClick={handleClick}
              className={`shadow-sm font-bold text-sm px-5 ${
                isPilotMode ? 'bg-amber-500 hover:bg-amber-600 text-white' : ''
              }`}
            >
              {isPilotMode ? t('services.request_free') : t('services.request')}
            </Button>
          </div>
        </div>
      </div>

      <GuestBookingPrompt
        open={promptOpen}
        onClose={() => setPromptOpen(false)}
        nextPath={promptNext}
      />
    </>
  );
}
