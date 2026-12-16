import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import utc from 'dayjs/plugin/utc';
import localizedFormat from 'dayjs/plugin/localizedFormat';

dayjs.extend(relativeTime);
dayjs.extend(utc);
dayjs.extend(localizedFormat);

export const fmtDate     = (iso) => (iso ? dayjs(iso).format('MMM D, YYYY') : '—');
export const formatDate  = fmtDate;
export const fmtDateTime = (iso) => (iso ? dayjs(iso).format('MMM D, YYYY HH:mm') : '—');
export const fmtDateTimeLocalized = (iso, language = 'en') => {
  if (!iso) return '—';
  const locale = language === 'am' ? 'am-ET' : 'en-ET';
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
};
export const fmtTime     = (iso) => (iso ? dayjs(iso).format('HH:mm') : '—');
export const fromNow     = (iso) => (iso ? dayjs(iso).fromNow() : '—');
export const toIso       = (v) => (v ? dayjs(v).toISOString() : null);
export { dayjs };
