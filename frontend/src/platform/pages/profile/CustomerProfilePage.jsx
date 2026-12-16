// src/platform/pages/profile/CustomerProfilePage.jsx
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck, UserCircle2, AlertTriangle, ChevronRight,
  CheckCircle2, MapPin, Briefcase, Calendar, MessageSquare,
  Building2, Globe, Mail,
} from 'lucide-react';
import { useAuthStore } from '../../../store/authStore';
import {
  useMyCustomerProfile,
  useUpdateCustomerProfile,
} from '../../../hooks/queries/useCustomerProfileQuery';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { Textarea } from '../../../shared/components/ui/Textarea';
import { ProgressRing } from '../../../shared/components/ui/ProgressRing';
import { Skeleton } from '../../../shared/components/ui/Skeleton';

const EMPTY_FORM = {
  full_name: '',
  email: '',
  phone: '',
  bio: '',
  client_type: 'individual',
  company_name: '',
  preferred_contact_method: 'in_app',
  preferred_language: 'en',
  location: { city: '', region: '', subcity: '' },
};

export default function CustomerProfilePage() {
  const user = useAuthStore((s) => s.user);
  const { data: profile, isLoading } = useMyCustomerProfile();
  const updateProfile = useUpdateCustomerProfile();

  const [edits, setEdits] = useState({});

  const form = useMemo(() => {
    const base = {
      ...EMPTY_FORM,
      full_name: profile?.full_name ?? user?.full_name ?? '',
      email: profile?.email ?? user?.email ?? '',
      phone: profile?.phone ?? user?.phone ?? '',
      bio: profile?.bio ?? '',
      client_type: profile?.client_type || 'individual',
      company_name: profile?.company_name || '',
      preferred_contact_method: profile?.preferred_contact_method || 'in_app',
      preferred_language: profile?.preferred_language || 'en',
      location: {
        city: profile?.location?.city || '',
        region: profile?.location?.region || '',
        subcity: profile?.location?.subcity || '',
      },
    };
    return {
      ...base,
      ...edits,
      location: {
        ...base.location,
        ...(edits.location || {}),
      },
    };
  }, [profile, user, edits]);

  const setForm = (updater) => {
    setEdits((prev) => {
      const next = typeof updater === 'function' ? updater(form) : updater;
      return { ...prev, ...next };
    });
  };

  const kycStatus = profile?.kyc_status || user?.kyc_status || 'none';
  const stats = profile?.stats || {
    cases_count: 0,
    appointments_count: 0,
    consultations_count: 0,
    total_interactions: 0,
  };

  const localPercent = useMemo(() => {
    const items = [
      Boolean(form.full_name.trim()),
      Boolean(form.phone.trim()),
      Boolean(form.bio.trim()),
      Boolean(form.location.city.trim()),
      Boolean(form.location.region.trim()),
    ];
    return Math.round((items.filter(Boolean).length / items.length) * 100);
  }, [form]);

  const onSubmit = async (e) => {
    e.preventDefault();
    await updateProfile.mutateAsync({
      full_name: form.full_name.trim(),
      phone: form.phone.trim(),
      bio: form.bio.trim(),
      client_type: form.client_type,
      company_name: form.client_type === 'business' ? form.company_name.trim() : '',
      preferred_contact_method: form.preferred_contact_method,
      preferred_language: form.preferred_language,
      location: {
        city: form.location.city.trim(),
        region: form.location.region.trim(),
        subcity: form.location.subcity.trim(),
      },
    });
    setEdits({});
  };

  if (isLoading && !profile) {
    return (
      <div className="space-y-6 max-w-4xl">
        <Skeleton className="h-16 w-72 rounded-xl" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
        </div>
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <header className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Client Profile</h1>
          <p className="text-sm text-ink-500">
            Keep your contact details, location, and legal preferences up to date so lawyers can assist you effectively.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1 rounded-full ${
            kycStatus === 'approved'
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-brand-50 text-brand-700'
          }`}
        >
          <CheckCircle2 size={14} />
          {kycStatus === 'approved' ? 'Verified Client' : 'Client Account'}
        </span>
      </header>

      {/* Stats & Completeness Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card card-body flex items-center gap-5">
          <ProgressRing percent={localPercent} size={84} stroke={8} label="Complete" />
          <div className="flex-1 min-w-0">
            <div className="text-sm font-semibold text-navy-900">
              {localPercent === 100 ? 'Profile complete' : 'Finish your profile'}
            </div>
            <p className="text-xs text-ink-500 mt-1">
              {localPercent === 100
                ? 'Lawyers have everything needed to understand your context.'
                : `${100 - localPercent}% remaining — complete your details to build trust.`}
            </p>
            <div className="mt-3 h-2 bg-ink-100 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${
                  localPercent === 100 ? 'bg-emerald-500'
                  : localPercent >= 60 ? 'bg-brand-500'
                  : 'bg-amber-500'
                }`}
                style={{ width: `${localPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Real Platform Activity Summary */}
        <div className="card card-body flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold text-navy-900">Platform Activity</div>
            <span className="text-xs font-semibold text-brand-700 bg-brand-50 px-2.5 py-0.5 rounded-full">
              {stats.total_interactions} total interactions
            </span>
          </div>
          <div className="grid grid-cols-3 gap-3 mt-4">
            <div className="rounded-xl bg-blue-50/70 p-3 text-center">
              <Briefcase size={16} className="mx-auto text-blue-600 mb-1" />
              <div className="text-lg font-bold text-navy-900 tabular-nums">{stats.cases_count}</div>
              <div className="text-[11px] text-ink-500">Cases</div>
            </div>
            <div className="rounded-xl bg-emerald-50/70 p-3 text-center">
              <Calendar size={16} className="mx-auto text-emerald-600 mb-1" />
              <div className="text-lg font-bold text-navy-900 tabular-nums">{stats.appointments_count}</div>
              <div className="text-[11px] text-ink-500">Appts</div>
            </div>
            <div className="rounded-xl bg-violet-50/70 p-3 text-center">
              <MessageSquare size={16} className="mx-auto text-violet-600 mb-1" />
              <div className="text-lg font-bold text-navy-900 tabular-nums">{stats.consultations_count}</div>
              <div className="text-[11px] text-ink-500">Consults</div>
            </div>
          </div>
        </div>
      </div>

      {/* Three Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatusCard
          icon={ShieldCheck}
          title="Identity (KYC)"
          state={kycStatus}
          href="/app/kyc"
          actionLabel={kycStatus === 'approved' ? 'View' : 'Verify now'}
        />
        <StatusCard
          icon={UserCircle2}
          title="Contact Info"
          state={form.phone.trim() ? 'approved' : 'none'}
          extra={form.phone.trim() ? 'Provided' : 'Missing'}
          href="#profile-form"
          actionLabel="Edit"
        />
        <StatusCard
          icon={MapPin}
          title="Location"
          state={form.location.city.trim() ? 'approved' : 'none'}
          extra={form.location.city.trim() || 'Not set'}
          href="#profile-form"
          actionLabel="Edit"
        />
      </div>

      {/* Missing fields hint */}
      {localPercent < 100 && (
        <div className="card card-body border border-amber-200 bg-amber-50 text-amber-900">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle size={16} /> Missing profile details
          </div>
          <p className="text-sm mt-1">
            Completing your phone, city, region, and legal needs helps lawyers prepare before your first session.
          </p>
        </div>
      )}

      {/* Profile Form */}
      <form id="profile-form" onSubmit={onSubmit} className="space-y-6">
        {/* Personal Details */}
        <section className="card">
          <header className="card-header font-semibold text-navy-900 flex items-center gap-2">
            <UserCircle2 size={18} className="text-brand-700" /> Personal Details
          </header>
          <div className="card-body grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Full Name">
              <Input
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder="Your full name"
                required
              />
            </Field>

            <Field label="Email Address">
              <div className="relative">
                <Input
                  value={form.email}
                  disabled
                  className="bg-ink-50 text-ink-500 cursor-not-allowed pr-9"
                />
                <Mail size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-500" />
              </div>
            </Field>

            <Field label="Phone Number">
              <Input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+251 9..."
                required
              />
            </Field>

            <Field label="Account Type">
              <select
                className="input w-full"
                value={form.client_type}
                onChange={(e) => setForm({ ...form, client_type: e.target.value })}
              >
                <option value="individual">Individual Client</option>
                <option value="business">Business / Organization</option>
              </select>
            </Field>

            {form.client_type === 'business' && (
              <Field label="Organization / Company Name" full>
                <div className="relative">
                  <Input
                    value={form.company_name}
                    onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                    placeholder="Company or organization name"
                    className="pl-9"
                  />
                  <Building2 size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
                </div>
              </Field>
            )}
          </div>
        </section>

        {/* Location & Preferences */}
        <section className="card">
          <header className="card-header font-semibold text-navy-900 flex items-center gap-2">
            <MapPin size={18} className="text-emerald-500" /> Location & Preferences
          </header>
          <div className="card-body grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="City">
              <Input
                value={form.location.city}
                onChange={(e) =>
                  setForm({ ...form, location: { ...form.location, city: e.target.value } })
                }
                placeholder="Addis Ababa"
                required
              />
            </Field>
            <Field label="Region / State">
              <Input
                value={form.location.region}
                onChange={(e) =>
                  setForm({ ...form, location: { ...form.location, region: e.target.value } })
                }
                placeholder="Addis Ababa"
                required
              />
            </Field>
            <Field label="Sub-city / District">
              <Input
                value={form.location.subcity}
                onChange={(e) =>
                  setForm({ ...form, location: { ...form.location, subcity: e.target.value } })
                }
                placeholder="Bole"
              />
            </Field>

            <Field label="Preferred Contact Method">
              <select
                className="input w-full"
                value={form.preferred_contact_method}
                onChange={(e) => setForm({ ...form, preferred_contact_method: e.target.value })}
              >
                <option value="in_app">In-App Chat</option>
                <option value="video">Video Call</option>
                <option value="phone">Phone Call</option>
                <option value="email">Email</option>
              </select>
            </Field>

            <Field label="Preferred Language">
              <div className="relative">
                <select
                  className="input w-full pl-9"
                  value={form.preferred_language}
                  onChange={(e) => setForm({ ...form, preferred_language: e.target.value })}
                >
                  <option value="en">English</option>
                  <option value="am">Amharic (አማርኛ)</option>
                  <option value="om">Afaan Oromoo</option>
                  <option value="ti">Tigrigna</option>
                </select>
                <Globe size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
              </div>
            </Field>
          </div>
        </section>

        {/* Legal Needs */}
        <section className="card">
          <header className="card-header font-semibold text-navy-900">
            Legal Needs & Background
          </header>
          <div className="card-body">
            <Field label="What kind of legal help are you looking for?" full>
              <Textarea
                rows={4}
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
                placeholder="Briefly describe your legal needs or background so lawyers can assist you better."
                required
              />
            </Field>
          </div>
        </section>

        <div className="flex justify-end">
          <Button type="submit" disabled={updateProfile.isPending}>
            {updateProfile.isPending ? 'Saving…' : 'Save Profile'}
          </Button>
        </div>
      </form>
    </div>
  );
}

/* ─── Sub-components ─── */

function Field({ label, full, children }) {
  return (
    <div className={full ? 'sm:col-span-2' : ''}>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}

function StatusCard({ icon: Icon, title, state, extra, href, actionLabel }) {
  const meta = {
    approved: { tone: 'text-emerald-700 bg-emerald-50', label: 'Verified' },
    pending:  { tone: 'text-amber-700 bg-amber-50',    label: 'Pending' },
    rejected: { tone: 'text-danger-700 bg-danger-50',  label: 'Rejected' },
    none:     { tone: 'text-ink-500 bg-ink-50',        label: 'Not started' },
  }[state || 'none'] || { tone: 'text-ink-500 bg-ink-50', label: state };

  return (
    <div className="card card-body">
      <div className="flex items-center gap-3">
        <div className={`w-9 h-9 rounded-md flex items-center justify-center ${meta.tone}`}>
          <Icon size={16} />
        </div>
        <div className="min-w-0">
          <div className="font-medium text-navy-900">{title}</div>
          <div className="text-xs text-ink-500 truncate">
            {meta.label}{extra ? ` · ${extra}` : ''}
          </div>
        </div>
      </div>
      {href && (
        href.startsWith('#') ? (
          <a href={href} className="mt-3 inline-flex items-center gap-1 text-sm text-brand-700 hover:underline">
            {actionLabel || 'View'} <ChevronRight size={14} />
          </a>
        ) : (
          <Link to={href} className="mt-3 inline-flex items-center gap-1 text-sm text-brand-700 hover:underline">
            {actionLabel || 'View'} <ChevronRight size={14} />
          </Link>
        )
      )}
    </div>
  );
}
