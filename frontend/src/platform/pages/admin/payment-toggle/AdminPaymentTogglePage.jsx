import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { ToggleLeft, ShieldCheck, ShieldAlert, Power } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as sApi from '../../../../api/endpoints/settings';
import { unwrap } from '../../../../api/types';
import { Skeleton } from '../../../../shared/components/ui/Skeleton';
import { ScheduleToggleDialog } from './ScheduleToggleDialog';
import { ToggleLogsTable } from './ToggleLogsTable';
import { debug } from '../../../../lib/debug';

const log = debug('toggle');

export default function AdminPaymentTogglePage() {
  const { t } = useTranslation();
  const qc = useQueryClient();

  useEffect(() => { log.info('mounted'); }, []);

  const { data, isLoading } = useQuery({
    queryKey: ['payment-toggle'],
    queryFn: async () => {
      log.info('fetching toggle state');
      const res = await sApi.getPaymentToggle();
      return unwrap(res);
    },
  });

  const flip = useMutation({
    mutationFn: async (payload) => {
      log.info('flip →', payload);
      return sApi.updatePaymentToggle(payload);
    },
    onSuccess: (_, variables) => {
      const label = variables.scope === 'wallet' ? t('paymentToggle.wallet_title') : t('paymentToggle.global_switch');
      toast.success(t(variables.enabled ? 'paymentToggle.turned_on' : 'paymentToggle.turned_off', { name: label }));
      qc.invalidateQueries({ queryKey: ['payment-toggle'] });
      qc.invalidateQueries({ queryKey: ['payment-toggle-logs'] });
    },
    onError: (e) => {
      log.err('flip failed', e);
      toast.error(e?.response?.data?.error?.message || e?.message || 'Failed to flip toggle');
    },
  });

  const onFlip = (scope, enabled) => {
    const label = scope === 'wallet' ? t('paymentToggle.wallet_title') : t('paymentToggle.global_switch');
    const reason = window.prompt(t(enabled ? 'paymentToggle.reason_enable' : 'paymentToggle.reason_disable', { name: label }));
    
    if (!reason || reason.trim().length < 3) {
      toast.error(t('paymentToggle.reason_required'));
      return;
    }
    
    flip.mutate({ scope, enabled, reason: reason.trim() });
  };

  const isEnabled = data?.global !== false; // Default to true if undefined
  const walletEnabled = data?.wallet_enabled !== false; // New switch defaults ON for existing wallets.

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-12 animate-in fade-in duration-500">
      
      {/* Header */}
      <div className="flex items-center gap-4 border-b border-slate-200 pb-6">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center shadow-lg shadow-brand-500/20">
          <ToggleLeft size={24} className="text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900 tracking-tight">{t('paymentToggle.title')}</h1>
          <p className="text-sm text-slate-500 mt-1">{t('paymentToggle.subtitle')}</p>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-6">
           <Skeleton className="h-32 w-full" />
           <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <>
          {/* Master Switch Card */}
          <div className={`
            relative overflow-hidden rounded-3xl border transition-all duration-500 shadow-sm
            ${!isEnabled ? 'bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200' : 'bg-gradient-to-br from-emerald-50 to-teal-50 border-emerald-200'}
          `}>
            <div className={`absolute -right-12 -bottom-12 opacity-[0.03] pointer-events-none transition-colors duration-500 ${!isEnabled ? 'text-amber-900' : 'text-emerald-900'}`}>
              <Power size={260} />
            </div>

            <div className="relative p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-8 z-10">
              <div className="space-y-3 max-w-xl">
                <h2 className="text-2xl font-bold text-navy-900 flex items-center gap-2">
                  {!isEnabled ? <ShieldAlert size={28} className="text-amber-600" /> : <ShieldCheck size={28} className="text-emerald-600" />}
                  {t('paymentToggle.global_switch')}
                </h2>
                <p className="text-slate-700 leading-relaxed">
                  {t('paymentToggle.pilot_explanation')}
                </p>
                
                <div className="pt-2">
                  {!isEnabled ? (
                    <span className="inline-flex items-center gap-2 px-4 py-2 bg-amber-100 text-amber-800 rounded-xl text-sm font-bold shadow-sm ring-1 ring-amber-200">
                      {t('paymentToggle.pilot_active')}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-100 text-emerald-800 rounded-xl text-sm font-bold shadow-sm ring-1 ring-emerald-200">
                      {t('paymentToggle.payments_live')}
                    </span>
                  )}
                </div>
              </div>

              {/* Huge Master Toggle */}
              <button
                onClick={() => onFlip('global', !isEnabled)}
                disabled={flip.isPending}
                aria-label={t('paymentToggle.global_switch')}
                title={t('paymentToggle.global_switch')}
                className={`
                  relative inline-flex h-14 w-28 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors duration-300 ease-in-out focus:outline-none focus:ring-4 focus:ring-offset-2
                  ${isEnabled ? 'bg-emerald-500 focus:ring-emerald-500/30' : 'bg-slate-300 focus:ring-slate-300/50'}
                  ${flip.isPending ? 'opacity-70 cursor-not-allowed' : 'hover:shadow-lg'}
                `}
              >
                <span className="sr-only">Toggle Payments</span>
                <span
                  className={`
                    pointer-events-none flex items-center justify-center h-11 w-11 transform rounded-full bg-white shadow-md ring-0 transition duration-300 ease-in-out
                    ${isEnabled ? 'translate-x-7' : '-translate-x-7'}
                  `}
                >
                  {flip.isPending ? (
                    <span className="animate-spin text-slate-400">◌</span>
                  ) : (
                    <Power size={20} className={isEnabled ? 'text-emerald-500' : 'text-slate-400'} />
                  )}
                </span>
              </button>
            </div>
          </div>

          {/* Wallet Operations Switch */}
          <div className={`rounded-3xl border shadow-sm transition-colors ${walletEnabled ? 'bg-gradient-to-br from-sky-50 to-cyan-50 border-sky-200' : 'bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200'}`}>
            <div className="p-7 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <h2 className="text-xl font-bold text-navy-900 flex items-center gap-2">
                  {walletEnabled ? <ShieldCheck size={24} className="text-sky-600" /> : <ShieldAlert size={24} className="text-amber-600" />}
                  {t('paymentToggle.wallet_title')}
                </h2>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {walletEnabled ? t('paymentToggle.wallet_enabled') : t('paymentToggle.wallet_disabled')}{' '}
                  {t('paymentToggle.wallet_exceptions')}
                </p>
                <span className={`inline-flex px-3 py-1.5 rounded-lg text-xs font-bold ${walletEnabled ? 'bg-sky-100 text-sky-800' : 'bg-amber-100 text-amber-800'}`}>
                  {t(walletEnabled ? 'paymentToggle.wallet_on' : 'paymentToggle.wallet_off')}
                </span>
              </div>
              <button
                onClick={() => onFlip('wallet', !walletEnabled)}
                disabled={flip.isPending}
                aria-label={t('paymentToggle.wallet_title')}
                title={t('paymentToggle.wallet_title')}
                className={`relative inline-flex h-12 w-24 shrink-0 items-center justify-center rounded-full transition-colors focus:outline-none focus:ring-4 focus:ring-offset-2 ${walletEnabled ? 'bg-sky-500 focus:ring-sky-500/30' : 'bg-slate-300 focus:ring-slate-300/50'} ${flip.isPending ? 'opacity-70 cursor-not-allowed' : 'hover:shadow-lg'}`}
              >
                <span className="sr-only">Toggle Wallet Operations</span>
                <span className={`pointer-events-none flex items-center justify-center h-9 w-9 transform rounded-full bg-white shadow-md transition duration-300 ${walletEnabled ? 'translate-x-6' : '-translate-x-6'}`}>
                  <Power size={18} className={walletEnabled ? 'text-sky-500' : 'text-slate-400'} />
                </span>
              </button>
            </div>
          </div>

          {/* Schedule & Logs */}
          <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
            <div className="card h-fit">
              <div className="card-header flex items-center justify-between border-b border-slate-100">
                <h2 className="font-semibold text-navy-900">{t('paymentToggle.automation')}</h2>
                <ScheduleToggleDialog />
              </div>
              <div className="card-body text-sm text-slate-500 leading-relaxed">
                {t('paymentToggle.schedule_help')}
              </div>
            </div>

            <div className="card">
              <div className="card-header border-b border-slate-100">
                <h2 className="font-semibold text-navy-900">{t('paymentToggle.audit_history')}</h2>
              </div>
              <div className="card-body p-0">
                <ToggleLogsTable />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
