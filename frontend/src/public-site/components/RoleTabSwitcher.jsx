import { useTranslation } from 'react-i18next';

export function RoleTabSwitcher({ role, onChange }) {
  const { t } = useTranslation();
  return (
    <div className="inline-flex bg-ink-100 rounded-lg p-1">
      {[['citizens','tab_citizens'],['lawyers','tab_lawyers']].map(([r, key]) => (
        <button key={r} onClick={() => onChange(r)}
          className={`px-4 py-2 text-sm rounded-md transition-colors ${
            role === r ? 'bg-white text-navy-900 shadow-card font-medium' : 'text-ink-500 hover:text-navy-900'
          }`}>
          {t(`howItWorks.${key}`)}
        </button>
      ))}
    </div>
  );
}