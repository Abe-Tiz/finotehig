import { useTranslation } from 'react-i18next';

export function AiDisclaimerBlock() {
  const { t } = useTranslation();
  return (
    <div className="banner-info">
      <div>
        <strong>{t('trust.ai_disclaimer_title')}</strong> {t('trust.ai_disclaimer_text')}
      </div>
    </div>
  );
}