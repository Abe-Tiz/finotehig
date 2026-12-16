// src/platform/pages/admin/lawyers/AdminLawyerVerificationPage.jsx
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import {
  Users, Search, CheckCircle2, Clock, AlertTriangle,
  Eye, EyeOff, ShieldCheck, BookOpen, UserCircle2,
} from 'lucide-react';
import { Link } from 'react-router-dom';

import { api } from '../../../../api/client';
import { useDebounce } from '../../../../hooks/useDebounce';
import { Skeleton } from '../../../../shared/components/ui/Skeleton';
import { EmptyState } from '../../../../shared/components/ui/EmptyState';
import { Input } from '../../../../shared/components/ui/Input';
import { Badge } from '../../../../shared/components/ui/Badge';
import { ProgressRing } from '../../../../shared/components/ui/ProgressRing';

export default function AdminLawyerVerificationPage() {
  const { t } = useTranslation();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const debounced = useDebounce(q, 250);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'lawyer-verification', { q: debounced, filter }],
    queryFn: async () => {
      const res = await api.get('/admin/lawyer-verification', {
        params: { q: debounced, filter },
      });
      return res.data?.data ?? [];
    },
  });

  const items = data ?? [];

  const counts = useMemo(() => {
    const acc = { all: items.length, verified: 0, pending: 0, incomplete: 0 };
    for (const l of items) {
      if (l.is_verified) acc.verified += 1;
      else if ((l.profile_completeness || 0) < 100) acc.incomplete += 1;
      else acc.pending += 1;
    }
    return acc;
  }, [items]);

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-md bg-brand-50 flex items-center justify-center">
          <Users size={20} className="text-brand-700" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-navy-900">{t('adminLawyerVerification.title')}</h1>
          <p className="text-sm text-ink-500">
            {t('adminLawyerVerification.summary', counts)}
          </p>
        </div>
      </header>

      <div className="card card-body flex flex-col sm:flex-row gap-3 sm:items-center">
        <div className="relative flex-1 min-w-0">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
          <Input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder={t('adminLawyerVerification.search_placeholder')} className="pl-9" />
        </div>
        <select className="input sm:w-48" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">{t('adminLawyerVerification.all_lawyers')}</option>
          <option value="verified">{t('adminLawyerVerification.public_verified')}</option>
          <option value="pending">{t('adminLawyerVerification.awaiting_review')}</option>
          <option value="incomplete">{t('adminLawyerVerification.incomplete_profile')}</option>
        </select>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState icon={Users} title={t('adminLawyerVerification.no_matches')} />
      ) : (
        <div className="space-y-3">
          {items.map((l) => <LawyerRow key={l._id} lawyer={l} t={t} />)}
        </div>
      )}
    </div>
  );
}

function LawyerRow({ lawyer: l, t }) {
  const pct = l.profile_completeness ?? 0;

  return (
    <div className="card card-body flex items-center gap-4">
      <ProgressRing percent={pct} size={56} stroke={6} />

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="font-medium text-navy-900 truncate">{l.full_name || l.email}</div>
          {l.is_publicly_visible ? (
            <Badge tone="success"><Eye size={11} className="mr-1" /> {t('adminLawyerVerification.public')}</Badge>
          ) : (
            <Badge tone="warning"><EyeOff size={11} className="mr-1" /> {t('adminLawyerVerification.hidden')}</Badge>
          )}
        </div>
        <div className="text-xs text-ink-500 truncate mt-1">{l.email}</div>

        <div className="flex items-center gap-2 mt-2 flex-wrap">
          <GatePill icon={ShieldCheck}  label={t('adminLawyerVerification.kyc')} state={l.kyc_status || 'none'} href="/app/admin/kyc" t={t} />
          <GatePill icon={BookOpen}     label={t('adminLawyerVerification.credentials')} state={l.credential_status || 'none'} href="/app/credentials/queue" t={t}
                    extra={l.verified_credential_count ? `${l.verified_credential_count}✓` : null} />
          <GatePill icon={UserCircle2}  label={t('adminLawyerVerification.profile')} state={pct === 100 ? 'approved' : 'pending'} extra={`${pct}%`}
                    href={`/app/admin/users/${l._id}`} t={t} />
        </div>
      </div>
    </div>
  );
}

function GatePill({ icon: Icon, label, state, extra, href, t }) {
  const meta = {
    approved: { tone: 'text-emerald-700 bg-emerald-50', Icon: CheckCircle2 },
    verified: { tone: 'text-emerald-700 bg-emerald-50', Icon: CheckCircle2 },
    pending:  { tone: 'text-amber-700 bg-amber-50',    Icon: Clock },
    rejected: { tone: 'text-danger-700 bg-danger-50',  Icon: AlertTriangle },
    none:     { tone: 'text-ink-500 bg-ink-50',         Icon: Icon },
  }[state] || { tone: 'text-ink-500 bg-ink-50', Icon: Icon };

  const I = meta.Icon;

  return (
    <Link to={href} title={t('adminLawyerVerification.open_gate_details', { label })}
      className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs ${meta.tone} hover:underline`}>
      <I size={12} />
      <span className="font-medium">{label}</span>
      <span className="opacity-70 capitalize">{t(`adminLawyerVerification.state.${state}`, { defaultValue: state.replace(/_/g, ' ') })}</span>
      {extra && <span className="opacity-70">· {extra}</span>}
    </Link>
  );
}
