import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function AuditFilterBar({ filters, onChange }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative flex-1 min-w-[220px]">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
        <input
          className="input pl-9"
          placeholder={t('auditLogs.filter_module')}
          value={filters.module}
          onChange={(e) => onChange('module', e.target.value)}
        />
      </div>
      <input
        className="input max-w-[220px]"
        placeholder={t('auditLogs.filter_action')}
        value={filters.action}
        onChange={(e) => onChange('action', e.target.value)}
      />
      <input
        className="input max-w-[220px]"
        placeholder={t('auditLogs.filter_actor')}
        value={filters.actor}
        onChange={(e) => onChange('actor', e.target.value)}
      />
    </div>
  );
}
