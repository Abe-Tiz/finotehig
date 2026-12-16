import { Briefcase, ArrowRight, Clock, Tag, Sparkles } from 'lucide-react';
import { Button } from '../../../../shared/components/ui/Button';
import { AmountDisplay } from '../../../../shared/components/money/AmountDisplay';
import { useTranslation } from 'react-i18next';

export function LawyerServicesList({ offerings = [], onRequestService }) {
  const { t } = useTranslation();
  return (
    <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-6 sm:p-8">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-slate-900">{t('services.title')}</h2>
        <span className="text-sm font-medium text-slate-500">{t('services.available_count', { count: offerings.length })}</span>
      </div>
      
      {offerings.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed border-slate-100 rounded-2xl bg-slate-50/50">
          <Briefcase size={32} className="mx-auto text-slate-300 mb-3" />
          <p className="text-sm text-slate-600 font-medium">{t('publicLawyer.no_services')}</p>
          <p className="text-xs text-slate-400 mt-1">{t('publicLawyer.no_services_hint')}</p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2">
          {offerings.map((service, idx) => {
            const serviceId = service._id || idx;
            const price = service.price_minor;

            const isPilot = service.is_free_pilot === true;

            return (
              <div key={serviceId} className="group border border-slate-200 rounded-2xl p-6 hover:border-brand-300 hover:shadow-md transition-all duration-300 bg-white flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-brand-50 flex items-center justify-center shrink-0">
                      <Briefcase size={20} className="text-brand-700" />
                    </div>
                    {service.pricing_type && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-slate-100 px-2 py-1 rounded-md flex items-center gap-1">
                        <Tag size={12} /> {t(`services.pricing_types.${service.pricing_type}`, { defaultValue: service.pricing_type })}
                      </span>
                    )}
                  </div>
                  
                  <h3 className="font-bold text-slate-900 leading-snug line-clamp-2 mb-2 group-hover:text-brand-700 transition-colors">
                    {service.title || service.name}
                  </h3>
                  
                  <p className="text-sm text-slate-500 line-clamp-3 mb-5 leading-relaxed">
                    {service.description || t('publicLawyer.service_description_fallback')}
                  </p>

                  <div className="flex items-center gap-4 text-xs font-medium text-slate-500 mb-6">
                    {service.lead_time_days != null && (
                      <span className="flex items-center gap-1.5 bg-slate-50 px-2 py-1 rounded-md">
                        <Clock size={14} /> {t('services.delivery_days', { count: service.lead_time_days })}
                      </span>
                    )}
                  </div>
                </div>
                
                <div className="pt-5 border-t border-slate-100">
                  <div className="flex items-end justify-between mb-4">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">{t('services.total_price')}</div>
                      
                      {/* ✅ Updated Amber Badge to match the rest of the platform */}
                      {isPilot ? (
                        <span className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-700 px-2.5 py-1 rounded-md border border-amber-200 font-bold text-sm uppercase tracking-wide">
                          <Sparkles size={14} className="text-amber-500" />
                          {t('services.free_pilot')}
                        </span>
                      ) : price != null ? (
                        <AmountDisplay
                          amountMinor={price}
                          currency={service.currency || 'ETB'}
                          className="text-2xl font-extrabold text-slate-900"
                        />
                      ) : (
                        <span className="text-sm font-semibold text-slate-500">{t('publicLawyer.pricing_on_request')}</span>
                      )}
                    </div>
                  </div>
                  
                  <Button 
                    variant="primary"
                    onClick={() => onRequestService(service)} 
                    className="w-full bg-slate-900 hover:bg-slate-800 text-white h-10 text-sm font-bold shadow-sm"
                  >
                    {t('services.request')} <ArrowRight size={16} className="ml-2" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
