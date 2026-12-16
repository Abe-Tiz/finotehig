import { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useGlobalPaymentSetting } from '../../../hooks/queries/useSettingsQuery';
import { usePaymentToggle } from '../../../store/paymentToggleStore';

export function PilotModeBanner({ variant = 'public' }) {
  const { t } = useTranslation();

  // Fetch the global scope payment setting directly from the settings API
  const { data: settingData } = useGlobalPaymentSetting();

  const storePilotMode = usePaymentToggle((s) => s.pilot_mode);
  const setStoreState = usePaymentToggle((s) => s.setState);

  // Sync the fetched global setting with the payment toggle store
  useEffect(() => {
    if (settingData) {
      const globalEnabled =
        typeof settingData.value === 'boolean'
          ? settingData.value
          : typeof settingData.global === 'boolean'
          ? settingData.global
          : false;

      const isPilot =
        typeof settingData.pilot_mode === 'boolean'
          ? settingData.pilot_mode
          : !globalEnabled;

      setStoreState({
        global: globalEnabled,
        pilot_mode: isPilot,
      });
    }
  }, [settingData, setStoreState]);

  // Determine pilot mode from the fetched global setting (falling back to store)
  const isPilotMode = (() => {
    if (settingData) {
      if (typeof settingData.pilot_mode === 'boolean') return settingData.pilot_mode;
      if (typeof settingData.value === 'boolean') return !settingData.value;
      if (typeof settingData.global === 'boolean') return !settingData.global;
    }
    return storePilotMode ?? false;
  })();

  if (!isPilotMode) return null;

  return (
    <div className="bg-brand-50 border-b border-brand-200 text-brand-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex items-center gap-2 text-sm">
        <AlertTriangle size={16} />
        <span>
          <strong>{t('pilot.banner_title')}</strong>{' '}
          {variant === 'public' ? t('pilot.banner_public') : t('pilot.banner_platform')}
        </span>
      </div>
    </div>
  );
}
