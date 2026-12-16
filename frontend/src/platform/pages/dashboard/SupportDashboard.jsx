import { Link } from 'react-router-dom';
import { IdCard, Star, Bell, ShieldCheck, ArrowRight, Headphones } from 'lucide-react';
import { useAuthStore } from '../../../store/authStore';

const LINKS = [
  {
    to: '/app/support/kyc',
    icon: IdCard,
    title: 'KYC Verification Queue',
    description: 'Review advocate practicing licenses, EFAA memberships, and Fayda ID documents.',
    tone: 'bg-navy-50 text-navy-600',
  },
  {
    to: '/app/ratings/reports',
    icon: Star,
    title: 'Flagged Rating Reports',
    description: 'Investigate reported client reviews and ensure community trust guidelines.',
    tone: 'bg-brand-50 text-brand-800',
  },
  {
    to: '/app/support/notifications',
    icon: Bell,
    title: 'Support Notifications',
    description: 'Monitor system alerts, client escalations, and ticket announcements.',
    tone: 'bg-accent-50 text-accent-700',
  },
];

export default function SupportDashboard() {
  const user = useAuthStore((s) => s.user);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 flex items-center gap-2">
            <Headphones size={24} className="text-brand-700" />
            Support Operations Dashboard
          </h1>
          <p className="text-sm text-ink-500 mt-1">
            Welcome, {user?.full_name || 'Support Specialist'}. Manage client escalations, KYC queues, and trust verification.
          </p>
        </div>
        <Link to="/app/settings/security" className="btn btn-outline btn-sm inline-flex items-center gap-1.5">
          <ShieldCheck size={16} /> Two-Factor Auth (MFA)
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {LINKS.map((l) => (
          <Link key={l.to} to={l.to} className="card card-body hover:shadow-popover transition-all flex flex-col justify-between">
            <div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${l.tone}`}>
                <l.icon size={20} />
              </div>
              <div className="mt-3 font-semibold text-navy-900 flex items-center justify-between">
                {l.title}
                <ArrowRight size={16} className="text-ink-500" />
              </div>
              <p className="text-xs text-ink-500 mt-1 leading-relaxed">{l.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
