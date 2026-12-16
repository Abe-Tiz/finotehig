import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';

export function PilotPricingBanner() {
  const { t } = useTranslation();
  return (
    <div className="banner-pilot items-start">
      <Sparkles size={18} className="mt-0.5 text-brand-700" />
      <div><strong>{t('pricing.pilot_title')}.</strong> {t('pricing.pilot_text')}</div>
    </div>
  );
}