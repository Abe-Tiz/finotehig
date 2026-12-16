import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';

export function ServiceCategoryFilter({ value, onChange, categories = [] }) {
  const { t } = useTranslation();
  
  return (
    <div className="relative w-full max-w-xs">
      <select 
        aria-labelledby="service-category-label"
        className="w-full appearance-none rounded-xl border border-ink-200 bg-white px-4 py-2.5 pr-10 text-sm font-medium text-navy-900 shadow-sm outline-none transition-colors hover:border-brand-300 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 cursor-pointer"
        value={value} 
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{t('services.all')}</option>
        {categories.map((c) => {
          const key = c.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
          return <option key={c} value={c}>{t(`services.categories.${key}`, c)}</option>;
        })}
      </select>
      <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-500">
        <ChevronDown size={16} />
      </div>
    </div>
  );
}
