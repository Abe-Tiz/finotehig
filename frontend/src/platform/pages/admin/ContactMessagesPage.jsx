import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Clock3, Eye, Inbox, Mail, MessageSquareText, RefreshCw, Search, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../../api/client';
import { Button } from '../../../shared/components/ui/Button';
import { Textarea } from '../../../shared/components/ui/Textarea';
import { Modal } from '../../../shared/components/ui/Modal';

const STATUSES = ['new', 'in_progress', 'replied', 'closed'];
const STATUS_STYLES = {
  new: 'bg-blue-50 text-blue-700 ring-blue-200',
  in_progress: 'bg-amber-50 text-amber-700 ring-amber-200',
  replied: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  closed: 'bg-slate-100 text-slate-600 ring-slate-200',
};

function formatDate(value, language) {
  if (!value) return '';
  const date = new Date(value);
  const locale = language?.startsWith('am') ? 'am-ET' : 'en-GB';
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
}

export default function ContactMessagesPage() {
  const { t, i18n } = useTranslation();
  const [items, setItems] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [drafts, setDrafts] = useState({});
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const response = await api.get('/admin/contact-messages');
      setItems(response.data?.data || []);
    } catch (error) {
      toast.error(error?.message || t('adminContact.load_failed'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => items.reduce((result, item) => {
    result.all += 1;
    result[item.status] = (result[item.status] || 0) + 1;
    return result;
  }, { all: 0, new: 0, in_progress: 0, replied: 0, closed: 0 }), [items]);

  const visibleItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
      const matchesSearch = !query || [item.name, item.email, item.subject, item.message].some((value) => value?.toLowerCase().includes(query));
      return matchesStatus && matchesSearch;
    });
  }, [items, search, statusFilter]);
  const selectedItem = items.find((item) => item.id === selectedId);

  const updateStatus = async (item, status) => {
    setBusyId(item.id);
    try {
      await api.patch(`/admin/contact-messages/${item.id}`, { status });
      setItems((current) => current.map((message) => message.id === item.id ? { ...message, status } : message));
      toast.success(t('adminContact.status_updated'));
    } catch (error) {
      toast.error(error?.message || t('adminContact.status_update_failed'));
    } finally {
      setBusyId(null);
    }
  };

  const sendReply = async (item) => {
    const message = (drafts[item.id] || '').trim();
    if (!message) return toast.error(t('adminContact.write_reply_first'));
    setBusyId(item.id);
    try {
      const response = await api.post(`/admin/contact-messages/${item.id}/reply`, { message });
      setDrafts((current) => ({ ...current, [item.id]: '' }));
      const reply = response.data?.data?.reply;
      setItems((current) => current.map((entry) => entry.id === item.id ? {
        ...entry,
        status: response.data?.data?.status || 'replied',
        replies: reply ? [...(entry.replies || []), reply] : entry.replies,
      } : entry));
      toast.success(t('adminContact.reply_sent'));
      await load(false);
    } catch (error) {
      toast.error(error?.message || t('adminContact.reply_failed'));
    } finally {
      setBusyId(null);
    }
  };

  const filters = [
    { value: 'all', label: t('adminContact.all_messages'), count: counts.all },
    ...STATUSES.map((status) => ({ value: status, label: t(`adminContact.status.${status}`), count: counts[status] })),
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">{t('adminContact.eyebrow')}</p>
          <h1 className="mt-1 text-2xl font-bold text-ink-900">{t('adminContact.title')}</h1>
          <p className="mt-1 text-sm text-ink-500">{t('adminContact.subtitle')}</p>
        </div>
        <Button variant="secondary" onClick={() => load()} disabled={loading}>
          <RefreshCw size={16} className={`mr-2 ${loading ? 'animate-spin' : ''}`} />{t('adminContact.refresh')}
        </Button>
      </header>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label={t('adminContact.summary')}>
        <div className="card card-body flex items-center gap-3"><span className="rounded-xl bg-blue-50 p-2 text-blue-700"><Inbox size={18} /></span><div><p className="text-xl font-bold text-ink-900">{counts.new}</p><p className="text-xs text-ink-500">{t('adminContact.new')}</p></div></div>
        <div className="card card-body flex items-center gap-3"><span className="rounded-xl bg-amber-50 p-2 text-amber-700"><Clock3 size={18} /></span><div><p className="text-xl font-bold text-ink-900">{counts.in_progress}</p><p className="text-xs text-ink-500">{t('adminContact.in_progress')}</p></div></div>
        <div className="card card-body flex items-center gap-3"><span className="rounded-xl bg-emerald-50 p-2 text-emerald-700"><Check size={18} /></span><div><p className="text-xl font-bold text-ink-900">{counts.replied}</p><p className="text-xs text-ink-500">{t('adminContact.replied')}</p></div></div>
        <div className="card card-body flex items-center gap-3"><span className="rounded-xl bg-slate-100 p-2 text-slate-600"><MessageSquareText size={18} /></span><div><p className="text-xl font-bold text-ink-900">{counts.all}</p><p className="text-xs text-ink-500">{t('adminContact.total_messages')}</p></div></div>
      </section>

      <section className="card overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-ink-100 p-4 sm:p-5">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label={t('adminContact.status_label')}>
            {filters.map((filter) => (
              <button key={filter.value} type="button" role="tab" aria-selected={statusFilter === filter.value} aria-label={`${filter.label}: ${filter.count}`}
                onClick={() => setStatusFilter(filter.value)}
                className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${statusFilter === filter.value ? 'bg-brand-700 text-white' : 'bg-slate-100 text-ink-600 hover:bg-slate-200'}`}>
                {filter.label}<span className={`ml-2 text-xs ${statusFilter === filter.value ? 'text-white/75' : 'text-ink-500'}`}>{filter.count}</span>
              </button>
            ))}
          </div>
          <label className="relative block sm:max-w-sm">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
            <input className="input pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('adminContact.search_placeholder')} aria-label={t('adminContact.search_placeholder')} />
          </label>
        </div>

        {loading ? <div className="p-10 text-center text-sm text-ink-500">{t('adminContact.loading')}</div> : null}
        {!loading && visibleItems.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-ink-500"><Inbox size={22} /></span>
            <h2 className="mt-4 font-semibold text-ink-900">{items.length ? t('adminContact.no_matches') : t('adminContact.clear_inbox')}</h2>
            <p className="mt-1 text-sm text-ink-500">{items.length ? t('adminContact.try_another_filter') : t('adminContact.empty_hint')}</p>
          </div>
        ) : null}

        {!loading && visibleItems.length > 0 && <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-ink-500">
              <tr>
                <th className="px-5 py-3">{t('adminContact.sender')}</th>
                <th className="px-5 py-3">{t('adminContact.subject')}</th>
                <th className="px-5 py-3">{t('adminContact.received')}</th>
                <th className="px-5 py-3">{t('adminContact.status_label')}</th>
                <th className="px-5 py-3 text-right">{t('adminContact.details')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {visibleItems.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-5 py-4">
                      <div className="max-w-[210px] truncate text-sm font-semibold text-ink-900">{item.name}</div>
                      <a className="mt-1 inline-flex max-w-[210px] items-center gap-1.5 truncate text-xs text-brand-700 hover:underline" href={`mailto:${item.email}`}><Mail size={13} className="shrink-0" />{item.email}</a>
                    </td>
                    <td className="px-5 py-4">
                      <div className="max-w-sm truncate text-sm font-medium text-ink-800">{item.subject || t('adminContact.no_subject')}</div>
                      <p className="mt-1 max-w-sm truncate text-xs text-ink-500">{item.message}</p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-sm text-ink-600"><time dateTime={item.created_at}>{formatDate(item.created_at, i18n.language)}</time></td>
                    <td className="px-5 py-4"><span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${STATUS_STYLES[item.status] || STATUS_STYLES.new}`}>{t(`adminContact.status.${item.status}`, { defaultValue: item.status })}</span></td>
                    <td className="px-5 py-4 text-right">
                      <button type="button" onClick={() => setSelectedId(item.id)} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-brand-700 hover:bg-brand-50 focus:outline-none focus:ring-2 focus:ring-brand-500">
                        {t('adminContact.view_message')}<Eye size={15} />
                      </button>
                    </td>
                  </tr>
              ))}
            </tbody>
          </table>
        </div>}
      </section>

      <Modal open={!!selectedItem} onClose={() => setSelectedId(null)} title={selectedItem?.subject || t('adminContact.title')} size="xl">
        {selectedItem && <div className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="font-semibold text-ink-900">{selectedItem.name}</p>
              <a className="mt-1 inline-flex items-center gap-1.5 text-sm text-brand-700 hover:underline" href={`mailto:${selectedItem.email}`}><Mail size={14} />{selectedItem.email}</a>
              <time className="mt-1 block text-xs text-ink-500" dateTime={selectedItem.created_at}>{formatDate(selectedItem.created_at, i18n.language)}</time>
            </div>
            <label className="text-xs font-medium text-ink-500 sm:w-44">
              {t('adminContact.status_label')}
              <select className="input mt-1.5 text-sm" aria-label={`${t('adminContact.status_label')}: ${selectedItem.subject}`} value={selectedItem.status} disabled={busyId === selectedItem.id} onChange={(event) => updateStatus(selectedItem, event.target.value)}>
                {STATUSES.map((status) => <option key={status} value={status}>{t(`adminContact.status.${status}`)}</option>)}
              </select>
            </label>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 sm:p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">{t('adminContact.message')}</p>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-ink-700">{selectedItem.message}</p>
          </div>
          {selectedItem.replies?.length > 0 && <div className="space-y-3 border-l-2 border-brand-200 pl-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">{t('adminContact.reply_history')}</p>
            {selectedItem.replies.map((reply, index) => <div key={`${reply.sent_at}-${index}`} className="rounded-xl bg-brand-50 p-3">
              <p className="whitespace-pre-wrap text-sm leading-6 text-ink-700">{reply.message}</p>
              <time className="mt-1.5 block text-xs text-ink-500" dateTime={reply.sent_at}>{formatDate(reply.sent_at, i18n.language)}</time>
            </div>)}
          </div>}
          <div className="border-t border-ink-100 pt-4">
            <label className="label" htmlFor={`reply-${selectedItem.id}`}>{t('adminContact.reply_to', { name: selectedItem.name })}</label>
            <Textarea id={`reply-${selectedItem.id}`} rows={4} value={drafts[selectedItem.id] || ''} onChange={(event) => setDrafts((current) => ({ ...current, [selectedItem.id]: event.target.value }))} placeholder={t('adminContact.reply_placeholder')} />
            <div className="mt-3 flex justify-end">
              <Button onClick={() => sendReply(selectedItem)} disabled={busyId === selectedItem.id || !(drafts[selectedItem.id] || '').trim()}><Send size={15} className="mr-2" />{t('adminContact.send_reply')}</Button>
            </div>
          </div>
        </div>}
      </Modal>
    </div>
  );
}
