import { isValidElement } from 'react';
import { useTranslation } from 'react-i18next';

export function EmptyState({ icon, title, description, action, className = '' }) {
  const { t } = useTranslation();
  const displayTitle = title === 'Nothing here yet' ? t('common.nothing_here') : title;
  const displayDescription = description === 'Try adjusting your filters.' ? t('common.adjust_filters') : description;
  const renderIcon = () => {
    if (!icon) return null;
    if (isValidElement(icon)) {
      return icon;
    }
    const IconComp = icon;
    return <IconComp size={22} />;
  };

  return (
    <div className={`card card-body text-center space-y-3 py-10 ${className}`}>
      {icon && (
        <div className="w-12 h-12 rounded-full bg-ink-100 text-ink-500 flex items-center justify-center mx-auto">
          {renderIcon()}
        </div>
      )}
      {displayTitle && <div className="font-medium text-navy-900">{displayTitle}</div>}
      {displayDescription && (
        <div className="text-sm text-ink-500 max-w-md mx-auto">{displayDescription}</div>
      )}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

export default EmptyState;
