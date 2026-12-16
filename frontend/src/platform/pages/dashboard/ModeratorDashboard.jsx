import { Link } from 'react-router-dom';
import {
  Star, PlayCircle, GraduationCap, ShieldAlert,
  ArrowRight, BookOpen, CheckCircle2, Flag
} from 'lucide-react';
import { useAuthStore } from '../../../store/authStore';

export default function ModeratorDashboard() {
  const user = useAuthStore((s) => s.user);

  const queues = [
    {
      title: 'Reported Ratings & Reviews',
      description: 'Review flagged client feedback and advocate responses for community policy compliance.',
      to: '/app/ratings/reports',
      icon: Flag,
      tone: 'bg-navy-50 text-navy-700',
    },
    {
      title: 'Legal Media & Articles',
      description: 'Moderate published legal articles, jurisdiction guides, and podcasts.',
      to: '/app/media',
      icon: PlayCircle,
      tone: 'bg-navy-50 text-navy-600',
    },
    {
      title: 'CPD Courses & Curricula',
      description: 'Audit legal education modules and verify compliance with Ethiopian law.',
      to: '/app/courses',
      icon: GraduationCap,
      tone: 'bg-accent-50 text-accent-700',
    },
    {
      title: 'Legal Library Corpus',
      description: 'Ensure proclamations, directives, and cassation summaries are properly categorized.',
      to: '/app/legal-library',
      icon: BookOpen,
      tone: 'bg-brand-50 text-brand-800',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Content & Compliance Moderation</h1>
        <p className="text-sm text-ink-500 mt-1">
          Welcome back, {user?.full_name || 'Moderator'}. Maintain integrity across public legal content, ratings, and educational resources.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {queues.map((q) => (
          <Link
            key={q.to}
            to={q.to}
            className="card card-body hover:shadow-popover transition-all flex items-start gap-4"
          >
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${q.tone}`}>
              <q.icon size={22} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-navy-900 flex items-center justify-between">
                {q.title}
                <ArrowRight size={16} className="text-ink-500" />
              </div>
              <p className="text-xs text-ink-500 mt-1 leading-relaxed">{q.description}</p>
            </div>
          </Link>
        ))}
      </div>

      <div className="card card-body bg-ink-50 border-ink-200 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <CheckCircle2 size={20} className="text-accent-700" />
          <div className="text-sm text-navy-900">
            <span className="font-semibold">Account Security:</span> Ensure Two-Factor Authentication is active for moderation privileges.
          </div>
        </div>
        <Link to="/app/settings/security" className="btn btn-outline btn-sm">
          Security & MFA Settings
        </Link>
      </div>
    </div>
  );
}
