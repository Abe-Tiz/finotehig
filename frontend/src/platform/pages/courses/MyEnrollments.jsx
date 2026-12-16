import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, GraduationCap, Award, Search, ShieldCheck, CheckCircle2, Clock } from 'lucide-react';
import { useMyEnrollments } from '../../../hooks/queries/useCoursesQuery';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { EmptyState } from '../../../shared/components/ui/EmptyState';
import { CourseCard } from './components/CourseCard';
import { useHasRole } from '../../../hooks/usePermission';

export default function MyEnrollments() {
  const hasRole = useHasRole();
  const isLawyer = hasRole('lawyer');
  const isAdmin = hasRole('admin');

  const { data: enrollments, isLoading } = useMyEnrollments();
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'in_progress' | 'completed'

  const items = enrollments || [];

  const completedItems = items.filter(
    (enr) => (enr.progress_percent ?? 0) >= 100 || enr.status === 'completed'
  );
  const inProgressItems = items.filter(
    (enr) => (enr.progress_percent ?? 0) < 100 && enr.status !== 'completed'
  );

  const filteredItems = items.filter((enr) => {
    if (activeTab === 'in_progress') return (enr.progress_percent ?? 0) < 100 && enr.status !== 'completed';
    if (activeTab === 'completed') return (enr.progress_percent ?? 0) >= 100 || enr.status === 'completed';
    return true;
  });

  // Calculate total CLE hours earned (for attorney role)
  const totalCleHoursEarned = completedItems.reduce((acc, curr) => {
    return acc + (curr.course?.cle_credit_hours || 0);
  }, 0);

  return (
    <div className="space-y-6">
      {/* ── Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-50 flex items-center justify-center text-brand-700">
            <GraduationCap size={22} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-navy-900">
                {isLawyer ? 'My CLE Courses & Studies' : 'My Courses'}
              </h1>
              {isLawyer && (
                <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Attorney Record
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-ink-500">
              {isLawyer
                ? 'Continuing Legal Education progression, accredited CLE hours, and transcripts.'
                : 'Track your legal learning journey, lesson progress, and completion certificates.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link to="/app/courses/certificates/me" className="btn btn-secondary flex items-center gap-1.5">
            <Award size={16} className="text-amber-500" />
            <span>My Certificates</span>
          </Link>
          <Link to="/app/courses" className="btn btn-primary flex items-center gap-1.5">
            <Search size={16} />
            <span>Browse Catalog</span>
          </Link>
        </div>
      </div>

      {/* ── Lawyer Special CLE Summary Banner ── */}
      {isLawyer && items.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card p-4 bg-emerald-50/70 border border-emerald-200 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Award size={20} />
            </div>
            <div>
              <div className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">
                CLE Hours Certified
              </div>
              <div className="text-xl font-bold text-emerald-950">
                {totalCleHoursEarned.toFixed(1)} Hours
              </div>
            </div>
          </div>

          <div className="card p-4 bg-white border border-slate-200 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-navy-900 flex items-center justify-center shrink-0">
              <CheckCircle2 size={20} className="text-emerald-600" />
            </div>
            <div>
              <div className="text-xs font-semibold text-ink-500 uppercase tracking-wider">
                Completed Courses
              </div>
              <div className="text-xl font-bold text-navy-900">{completedItems.length}</div>
            </div>
          </div>

          <div className="card p-4 bg-white border border-slate-200 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-navy-900 flex items-center justify-center shrink-0">
              <Clock size={20} className="text-brand-700" />
            </div>
            <div>
              <div className="text-xs font-semibold text-ink-500 uppercase tracking-wider">
                Active In Progress
              </div>
              <div className="text-xl font-bold text-navy-900">{inProgressItems.length}</div>
            </div>
          </div>
        </div>
      )}

      {/* ── Tabs ── */}
      <div className="flex border-b border-slate-200 gap-6 text-sm">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`pb-3 font-semibold transition-colors border-b-2 -mb-px ${
            activeTab === 'all'
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-ink-500 hover:text-navy-900'
          }`}
        >
          All Enrolled ({items.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('in_progress')}
          className={`pb-3 font-semibold transition-colors border-b-2 -mb-px ${
            activeTab === 'in_progress'
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-ink-500 hover:text-navy-900'
          }`}
        >
          In Progress ({inProgressItems.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('completed')}
          className={`pb-3 font-semibold transition-colors border-b-2 -mb-px ${
            activeTab === 'completed'
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-ink-500 hover:text-navy-900'
          }`}
        >
          Completed ({completedItems.length})
        </button>
      </div>

      {/* ── Content ── */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={
            activeTab === 'completed'
              ? 'No completed courses yet'
              : activeTab === 'in_progress'
              ? 'No courses currently in progress'
              : 'No enrollments found'
          }
          description="Explore the Ethiopian legal course catalog and start your learning journey."
          action={
            <Link to="/app/courses" className="btn btn-primary mt-2">
              Browse Courses
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredItems.map((enrollment) => {
            const course = enrollment.course || {
              id: enrollment.course_id,
              title: `Course #${enrollment.course_id.slice(-6)}`,
            };
            return (
              <CourseCard
                key={enrollment._id || enrollment.id}
                course={course}
                enrollment={enrollment}
                actionLabel={
                  (enrollment.progress_percent ?? 0) >= 100 ? 'Review Course' : 'Continue Learning'
                }
                actionTo={`/app/courses/${enrollment.course_id}`}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
