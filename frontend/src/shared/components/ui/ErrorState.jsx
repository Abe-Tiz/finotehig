import { useTranslation } from 'react-i18next';

export function ErrorState({ title = 'Something went wrong.', description, action }) {
  const { t } = useTranslation();
  const displayTitle = title === 'Something went wrong.' ? t('common.something_went_wrong') : title;
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <h3 className="text-base font-semibold text-danger-700">{displayTitle}</h3>
      {description && <p className="text-sm text-ink-500 mt-1 max-w-md">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
