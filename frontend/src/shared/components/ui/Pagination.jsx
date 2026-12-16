import { useTranslation } from 'react-i18next';

export function Pagination({ page = 1, totalPages = 1, onChange }) {
  const { t } = useTranslation();
  console.log('[Pagination] render', { page, totalPages });

  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-center gap-2">
      <button
        disabled={page <= 1}
        aria-label={t('common.previous_page')}
        title={t('common.previous_page')}
        onClick={() => {
          console.log('[Pagination] prev clicked →', page - 1);
          onChange(page - 1);
        }}
        className="btn btn-ghost btn-sm disabled:opacity-40"
      >
        ← {t('common.back')}
      </button>
      <span className="text-sm text-ink-600">
        {t('common.page_of', { page, total: totalPages })}
      </span>
      <button
        disabled={page >= totalPages}
        aria-label={t('common.next_page')}
        title={t('common.next_page')}
        onClick={() => {
          console.log('[Pagination] next clicked →', page + 1);
          onChange(page + 1);
        }}
        className="btn btn-ghost btn-sm disabled:opacity-40"
      >
        {t('common.next')} →
      </button>
    </div>
  );
}
