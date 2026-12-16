import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as settingsApi from '../../../../api/endpoints/settings';
import { unwrap } from '../../../../api/types';
import { qk } from '../../../../api/queryKeys';
import { Skeleton } from '../../../../shared/components/ui/Skeleton';
import { EmptyState } from '../../../../shared/components/ui/EmptyState';
import { SettingRowEditor } from './SettingRowEditor';
import { Card } from '../../../../shared/components/ui/Card';
import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';
import { AlertCircle, Building2, CalendarClock, FileText, Globe2, Bell, Search, Settings2, SlidersHorizontal, RefreshCw, CreditCard } from 'lucide-react';

const CATEGORY_META = {
  branding: { label: 'Branding & contact', description: 'Public identity and contact information.', icon: Building2 },
  notification: { label: 'Notifications', description: 'Reminder timing and delivery preferences.', icon: Bell },
  appointment: { label: 'Appointments', description: 'Booking notice and cancellation rules.', icon: CalendarClock },
  document: { label: 'Documents', description: 'Upload limits and accepted file types.', icon: FileText },
  tax: { label: 'Tax & currency', description: 'Default currency and tax configuration.', icon: CreditCard },
  general: { label: 'System behavior', description: 'Search, consultation, and platform defaults.', icon: SlidersHorizontal },
};
const CATEGORY_ORDER = ['branding', 'notification', 'appointment', 'document', 'tax', 'general'];

export default function AdminSettingsPage() {
  const queryClient = useQueryClient();
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const { data = [], isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: qk.settings('all'),
    queryFn: async () => {
      const items = unwrap(await settingsApi.listSettings());
      return Array.isArray(items) ? items : items?.items || [];
    },
  });

  const grouped = useMemo(() => data.reduce((groups, setting) => {
    if (setting.category === 'payment' || setting.key?.startsWith('payment_toggle:')) return groups;
    const key = setting.category || 'general';
    (groups[key] ||= []).push(setting);
    return groups;
  }, {}), [data]);
  const categories = useMemo(() => {
    const present = Object.keys(grouped);
    return [...CATEGORY_ORDER.filter((item) => present.includes(item)), ...present.filter((item) => !CATEGORY_ORDER.includes(item)).sort()];
  }, [grouped]);
  const visibleCategories = category === 'all' ? categories : categories.filter((item) => item === category);
  const filteredSettings = (items) => items.filter((setting) =>
    !search || `${setting.key} ${setting.description || ''}`.toLowerCase().includes(search.trim().toLowerCase())
  );
  const visibleCount = Object.values(grouped).flat().length;

  const refreshSettings = () => {
    refetch();
    queryClient.invalidateQueries({ queryKey: qk.publicConfig() });
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="rounded-2xl bg-brand-50 p-3 text-brand-700"><Settings2 size={25} /></div>
          <div><h1 className="text-2xl font-bold text-navy-900">Platform settings</h1><p className="mt-1 max-w-2xl text-sm text-ink-500">Configure the defaults and policies used across the platform. Changes are validated, audited, and applied to connected features.</p></div>
        </div>
        <Button variant="secondary" onClick={refreshSettings} disabled={isFetching}><RefreshCw size={14} className={`mr-2 ${isFetching ? 'animate-spin' : ''}`} />Refresh settings</Button>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4"><p className="text-xs font-medium uppercase tracking-wide text-ink-500">Managed settings</p><p className="mt-1 text-2xl font-semibold text-navy-900">{isLoading ? '…' : visibleCount}</p></Card>
        <Card className="p-4"><p className="text-xs font-medium uppercase tracking-wide text-ink-500">Configuration areas</p><p className="mt-1 text-2xl font-semibold text-navy-900">{isLoading ? '…' : categories.length}</p></Card>
        <Link to="/app/admin/payment-toggle" className="rounded-xl border border-amber-200 bg-amber-50 p-4 transition hover:border-amber-300"><div className="flex items-center justify-between"><div><p className="text-xs font-medium uppercase tracking-wide text-amber-800">Payment operations</p><p className="mt-1 text-sm font-semibold text-amber-950">Manage payment mode and history</p></div><CreditCard size={20} className="text-amber-700" /></div><p className="mt-2 text-xs text-amber-800">Open the dedicated controls for live mode, wallet operations, and scheduled changes.</p></Link>
      </div>

      <div className="grid gap-5 lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <Card className="p-3">
            <p className="px-3 pb-2 pt-1 text-xs font-semibold uppercase tracking-wide text-ink-500">Configuration</p>
            <nav aria-label="Settings categories" className="space-y-1">
              <button type="button" onClick={() => setCategory('all')} className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm ${category === 'all' ? 'bg-navy-900 font-medium text-white' : 'text-ink-600 hover:bg-ink-50'}`}><span className="flex items-center gap-2"><Globe2 size={15} />All settings</span><span>{visibleCount}</span></button>
              {categories.map((item) => {
                const Icon = CATEGORY_META[item]?.icon || Settings2;
                return <button type="button" key={item} onClick={() => setCategory(item)} className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm ${category === item ? 'bg-navy-900 font-medium text-white' : 'text-ink-600 hover:bg-ink-50'}`}><span className="flex items-center gap-2"><Icon size={15} />{CATEGORY_META[item]?.label || item}</span><span>{grouped[item]?.length || 0}</span></button>;
              })}
            </nav>
          </Card>
          <Card className="p-4"><h2 className="text-sm font-semibold text-navy-900">Safe changes</h2><p className="mt-2 text-xs leading-5 text-ink-500">Each saved value is type checked. Public branding and contact changes refresh across the public site. High impact payment controls have their own audited workflow.</p></Card>
        </aside>

        <main className="min-w-0 space-y-4">
          <Card className="p-4">
            <div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" /><Input className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a setting by name or description" aria-label="Find a setting" /></div>
          </Card>
          {isError && <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"><AlertCircle size={17} className="mt-0.5 shrink-0" />Could not load platform settings: {error?.response?.data?.error?.message || error?.message || 'Unknown error'}</div>}
          {isLoading ? <div className="space-y-4"><Skeleton className="h-44" /><Skeleton className="h-44" /></div> : visibleCategories.length === 0 ? <EmptyState title="No settings found" description="No configurable settings are currently available." /> : visibleCategories.map((item) => {
            const settings = filteredSettings(grouped[item] || []);
            if (!settings.length) return null;
            const meta = CATEGORY_META[item] || { label: item, description: 'Platform configuration.', icon: Settings2 };
            const Icon = meta.icon;
            return <Card key={item} className="overflow-hidden">
              <div className="flex items-start gap-3 border-b border-ink-100 bg-ink-50/50 p-5"><div className="rounded-lg bg-white p-2 text-brand-700 shadow-sm"><Icon size={18} /></div><div><h2 className="font-semibold text-navy-900">{meta.label}</h2><p className="mt-1 text-xs text-ink-500">{meta.description}</p></div><span className="ml-auto chip chip-archived">{settings.length} settings</span></div>
              <div className="divide-y divide-ink-100 px-5">{settings.map((setting) => <SettingRowEditor key={setting.key} setting={setting} onSaved={() => { queryClient.invalidateQueries({ queryKey: qk.settings('all') }); queryClient.invalidateQueries({ queryKey: qk.publicConfig() }); }} />)}</div>
            </Card>;
          })}
        </main>
      </div>
    </div>
  );
}
