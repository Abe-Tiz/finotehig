import { useParams, Link } from 'react-router-dom';
import {
  Users,
  Award,
  CheckCircle,
  TrendingUp,
  ArrowLeft,
  Clock,
  Star,
  BookOpen,
} from 'lucide-react';
import { useCourseAnalytics } from '../../../hooks/queries/useCoursesQuery';
import { Skeleton } from '../../../shared/components/ui/Skeleton';

export default function CourseAnalyticsPage() {
  const { id: courseId } = useParams();
  const { data: analytics, isLoading, isError } = useCourseAnalytics(courseId);

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto space-y-6">
        <Skeleton className="h-10 w-48" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
        </div>
      </div>
    );
  }

  if (isError || !analytics) {
    return (
      <div className="card card-body text-center p-12 max-w-lg mx-auto space-y-4">
        <h2 className="text-xl font-bold text-navy-900">Analytics Not Available</h2>
        <p className="text-sm text-ink-500">
          Unable to load analytics for this course. Ensure you are the author or administrator.
        </p>
        <Link to={`/app/courses/${courseId}`} className="btn btn-primary inline-flex items-center gap-1.5 mx-auto">
          <ArrowLeft size={16} /> Back to Course
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <Link
            to={`/app/courses/${courseId}`}
            className="text-xs text-brand-700 hover:underline flex items-center gap-1 mb-1"
          >
            <ArrowLeft size={14} /> Back to Course
          </Link>
          <h1 className="text-2xl font-bold text-navy-900">Course Analytics</h1>
          <p className="text-xs text-ink-500 mt-0.5 font-medium">
            Performance metrics for: <span className="text-navy-900 font-semibold">{analytics.title}</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link to={`/app/courses/${courseId}/edit`} className="btn btn-secondary btn-sm">
            Edit Curriculum
          </Link>
          <Link to={`/app/courses/${courseId}`} className="btn btn-primary btn-sm">
            View Live Course
          </Link>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Enrollments */}
        <div className="card p-5 border border-slate-200 bg-white space-y-2">
          <div className="flex items-center justify-between text-ink-500">
            <span className="text-xs font-bold uppercase tracking-wider">Total Learners</span>
            <Users size={18} className="text-brand-700" />
          </div>
          <div className="text-2xl font-extrabold text-navy-900">
            {analytics.total_enrollments ?? 0}
          </div>
          <div className="text-xs text-ink-500">All registered students</div>
        </div>

        {/* In Progress */}
        <div className="card p-5 border border-slate-200 bg-white space-y-2">
          <div className="flex items-center justify-between text-ink-500">
            <span className="text-xs font-bold uppercase tracking-wider">Active Studying</span>
            <Clock size={18} className="text-amber-500" />
          </div>
          <div className="text-2xl font-extrabold text-navy-900">
            {analytics.in_progress ?? 0}
          </div>
          <div className="text-xs text-ink-500">Currently in progress</div>
        </div>

        {/* Completed / Certified */}
        <div className="card p-5 border border-slate-200 bg-white space-y-2">
          <div className="flex items-center justify-between text-ink-500">
            <span className="text-xs font-bold uppercase tracking-wider">Certificates Issued</span>
            <Award size={18} className="text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-600">
            {analytics.completed ?? 0}
          </div>
          <div className="text-xs text-ink-500">100% completed & passed</div>
        </div>

        {/* Completion Rate */}
        <div className="card p-5 border border-slate-200 bg-white space-y-2">
          <div className="flex items-center justify-between text-ink-500">
            <span className="text-xs font-bold uppercase tracking-wider">Completion Rate</span>
            <TrendingUp size={18} className="text-indigo-600" />
          </div>
          <div className="text-2xl font-extrabold text-indigo-700">
            {analytics.completion_rate ?? 0}%
          </div>
          <div className="text-xs text-ink-500">Learners reaching graduation</div>
        </div>
      </div>

      {/* Progress & Quality Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Engagement Card */}
        <div className="card p-6 border border-slate-200 bg-white space-y-4">
          <h3 className="font-bold text-navy-900 text-sm">Learning Engagement</h3>

          <div className="space-y-3 pt-2">
            <div>
              <div className="flex items-center justify-between text-xs mb-1 font-semibold">
                <span className="text-ink-600">Average Student Progress</span>
                <span className="text-navy-900">{analytics.avg_progress_percent ?? 0}%</span>
              </div>
              <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-brand-600 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(analytics.avg_progress_percent ?? 0, 100)}%` }}
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-ink-500 block">Dropped Out</span>
                <span className="text-sm font-bold text-navy-900">{analytics.dropped ?? 0}</span>
              </div>
              <div>
                <span className="text-ink-500 block">Active Learners</span>
                <span className="text-sm font-bold text-navy-900">{analytics.in_progress ?? 0}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Student Rating & Feedback */}
        <div className="card p-6 border border-slate-200 bg-white space-y-4">
          <h3 className="font-bold text-navy-900 text-sm">Course Feedback & Trust</h3>

          <div className="flex items-center gap-4 pt-2">
            <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col items-center justify-center text-amber-600">
              <Star size={24} className="fill-amber-400 text-amber-400" />
              <span className="text-xs font-bold mt-0.5">{analytics.avg_rating ?? '5.0'}</span>
            </div>

            <div className="space-y-1 text-xs text-ink-600">
              <div className="font-semibold text-navy-900">
                {analytics.rating_count ? `${analytics.rating_count} Student Reviews` : 'Verified Course'}
              </div>
              <p className="text-ink-500 leading-relaxed">
                Learners can submit ratings and reviews upon completing at least 50% of the course curriculum.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
