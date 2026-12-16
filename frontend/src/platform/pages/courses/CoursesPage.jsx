import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  GraduationCap, Plus, Search, Award, BookOpen, ShieldCheck, Layers,
  Sparkles, TrendingUp, Users, Star, SlidersHorizontal, X, ChevronRight,
} from 'lucide-react';
import { useCourses } from '../../../hooks/queries/useCoursesQuery';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { EmptyState } from '../../../shared/components/ui/EmptyState';
import { CourseCard } from './components/CourseCard';
import { useAuthStore } from '../../../store/authStore';
import { useHasRole } from '../../../hooks/usePermission';

const CATEGORIES = [
  { key: 'all', label: 'All Courses', icon: BookOpen },
  { key: 'labor', label: 'Labor Law', icon: BookOpen },
  { key: 'commercial', label: 'Commercial Law', icon: BookOpen },
  { key: 'family', label: 'Family Law', icon: BookOpen },
  { key: 'criminal', label: 'Criminal Law', icon: BookOpen },
  { key: 'property', label: 'Property Law', icon: BookOpen },
  { key: 'human_rights', label: 'Human Rights', icon: ShieldCheck },
];

export default function CoursesPage() {
  const currentUser = useAuthStore((s) => s.user);
  const hasRole = useHasRole();
  const isLawyer = hasRole('lawyer');
  const isAdmin = hasRole('admin');
  const isAuthorOrAdmin = isLawyer || isAdmin;

  const [search, setSearch] = useState('');
  const [audienceFilter, setAudienceFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [cleOnly, setCleOnly] = useState(false);
  const [viewTab, setViewTab] = useState('catalog');
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const queryParams = useMemo(() => ({
    search: search.trim() || undefined,
    audience: audienceFilter !== 'all' ? audienceFilter : undefined,
    difficulty: difficultyFilter !== 'all' ? difficultyFilter : undefined,
    cle: cleOnly ? 'true' : undefined,
    mine: viewTab === 'authored' ? true : undefined,
  }), [search, audienceFilter, difficultyFilter, cleOnly, viewTab]);

  const { data, isLoading } = useCourses(queryParams);
  const items = Array.isArray(data) ? data : data?.items ?? [];

  const activeFilterCount =
    (audienceFilter !== 'all' ? 1 : 0) +
    (difficultyFilter !== 'all' ? 1 : 0) +
    (cleOnly ? 1 : 0);

  const clearFilters = () => {
    setAudienceFilter('all');
    setDifficultyFilter('all');
    setCleOnly(false);
  };

  return (
    <div className="space-y-6">
      {/* ══════════════════════════════════════════════════════
          HERO HEADER
          ══════════════════════════════════════════════════════ */}
      <div className="bg-gradient-to-br from-navy-950 via-navy-900 to-brand-900 text-white rounded-2xl p-6 sm:p-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 rounded-full bg-brand-500/10 -translate-y-24 translate-x-24 pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded bg-white/10 border border-white/20">
                {isAdmin ? 'Administrator' : isLawyer ? 'Attorney Portal' : 'Public Learner'}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded bg-amber-400/20 text-amber-200 border border-amber-400/30 flex items-center gap-1">
                <Sparkles size={11} /> {items.length} courses available
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold leading-tight">
              {isLawyer ? 'Continuing Legal Education' : isAdmin ? 'Academic Course Governance' : 'Legal Literacy Academy'}
            </h1>
            <p className="text-sm text-slate-300 max-w-xl">
              {isLawyer
                ? 'Fulfill your annual CLE requirements, stay current on legal updates, and connect with peers.'
                : isAdmin
                ? 'Oversee published curriculum, review drafts, and manage official platform education.'
                : 'Build real Ethiopian legal knowledge with accredited courses, verifiable certificates, and expert instructors.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/app/courses/enrollments/me" className="btn btn-sm bg-white/10 hover:bg-white/20 text-white border-white/20 flex items-center gap-1.5 backdrop-blur">
              <BookOpen size={14} /> My Learning
            </Link>
            <Link to="/app/courses/certificates/me" className="btn btn-sm bg-white/10 hover:bg-white/20 text-white border-white/20 flex items-center gap-1.5 backdrop-blur">
              <ShieldCheck size={14} /> Certificates
            </Link>
            {isAuthorOrAdmin && (
              <Link to="/app/courses/new" className="btn btn-sm bg-white text-navy-950 hover:bg-slate-100 font-bold flex items-center gap-1.5 shadow-lg">
                <Plus size={14} /> {isAdmin ? 'Create Course' : 'Author Course'}
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════
          SEARCH + TABS + FILTER BAR
          ══════════════════════════════════════════════════════ */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-4">
        {/* Search */}
        <div className="relative">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-500" />
          <input
            type="text"
            placeholder={isLawyer
              ? 'Search by legal topic, proclamation, statute, or CLE hours...'
              : 'Search courses by topic, law, or keyword...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:border-brand-500 focus:outline-none transition-colors"
          />
        </div>

        {/* Tabs + filters */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          {isAuthorOrAdmin ? (
            <div className="flex items-center gap-1">
              <button
                onClick={() => setViewTab('catalog')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                  viewTab === 'catalog' ? 'bg-brand-600 text-white' : 'text-ink-600 hover:bg-slate-100'
                }`}
              >
                <BookOpen size={13} /> Explore Catalog
              </button>
              <button
                onClick={() => setViewTab('authored')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                  viewTab === 'authored' ? 'bg-brand-600 text-white' : 'text-ink-600 hover:bg-slate-100'
                }`}
              >
                <Layers size={13} /> {isAdmin ? 'All Authored' : 'My Authored'}
              </button>
            </div>
          ) : (
            <div className="text-xs text-ink-500">
              <span className="font-semibold text-navy-900">{items.length}</span> courses found
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowMobileFilters(!showMobileFilters)}
              className="md:hidden btn btn-sm btn-secondary flex items-center gap-1.5 relative"
            >
              <SlidersHorizontal size={13} /> Filters
              {activeFilterCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-brand-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {/* Desktop filters */}
            <div className="hidden md:flex items-center gap-2">
              <select
                value={audienceFilter}
                onChange={(e) => setAudienceFilter(e.target.value)}
                className="input input-sm text-xs rounded-lg"
              >
                <option value="all">All Audiences</option>
                <option value="customer">Citizens & Businesses</option>
                <option value="lawyer">Attorneys (CLE)</option>
                <option value="both">Open to All</option>
              </select>
              <select
                value={difficultyFilter}
                onChange={(e) => setDifficultyFilter(e.target.value)}
                className="input input-sm text-xs rounded-lg capitalize"
              >
                <option value="all">All Levels</option>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
              <button
                onClick={() => setCleOnly(!cleOnly)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                  cleOnly
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-300'
                    : 'bg-slate-50 text-ink-600 border border-slate-200 hover:border-slate-300'
                }`}
              >
                <Award size={13} className={cleOnly ? 'text-emerald-600' : 'text-ink-500'} />
                CLE Only
              </button>
              {activeFilterCount > 0 && (
                <button
                  onClick={clearFilters}
                  className="text-xs text-ink-500 hover:text-rose-600 flex items-center gap-1"
                >
                  <X size={12} /> Clear
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Mobile filters */}
        {showMobileFilters && (
          <div className="md:hidden space-y-2 pt-3 border-t border-slate-100">
            <select
              value={audienceFilter}
              onChange={(e) => setAudienceFilter(e.target.value)}
              className="input input-sm w-full text-xs"
            >
              <option value="all">All Audiences</option>
              <option value="customer">Citizens & Businesses</option>
              <option value="lawyer">Attorneys (CLE)</option>
              <option value="both">Open to All</option>
            </select>
            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="input input-sm w-full text-xs capitalize"
            >
              <option value="all">All Levels</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
            <button
              onClick={() => setCleOnly(!cleOnly)}
              className={`w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
                cleOnly ? 'bg-emerald-50 text-emerald-700 border border-emerald-300' : 'bg-slate-50 text-ink-600 border border-slate-200'
              }`}
            >
              <Award size={13} /> {cleOnly ? 'Showing CLE Only' : 'CLE Courses Only'}
            </button>
            {activeFilterCount > 0 && (
              <button onClick={clearFilters} className="w-full text-xs text-rose-600 py-1">
                Clear all filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* ══════════════════════════════════════════════════════
          COURSE GRID
          ══════════════════════════════════════════════════════ */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-80 rounded-xl" />)}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={viewTab === 'authored' ? 'No authored courses yet' : 'No matching courses found'}
          description={
            viewTab === 'authored'
              ? 'You have not created any courses yet. Share your legal knowledge by publishing your first curriculum.'
              : 'Try clearing your search or adjusting filters to explore more courses.'
          }
          action={
            isAuthorOrAdmin && viewTab === 'authored' ? (
              <Link to="/app/courses/new" className="btn btn-primary mt-2">
                <Plus size={15} className="mr-1" /> Create Your First Course
              </Link>
            ) : activeFilterCount > 0 ? (
              <button onClick={clearFilters} className="btn btn-secondary mt-2">
                Clear filters
              </button>
            ) : null
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {items.map((course) => (
            <CourseCard key={course.id || course._id} course={course} />
          ))}
        </div>
      )}

      {/* Stats strip */}
      {!isLoading && items.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-6 border-t border-slate-200">
          <div className="text-center p-3">
            <div className="text-2xl font-extrabold text-navy-900">{items.length}</div>
            <div className="text-xs text-ink-500 mt-0.5">Available Courses</div>
          </div>
          <div className="text-center p-3">
            <div className="text-2xl font-extrabold text-emerald-600">
              {items.filter((c) => c.is_cle_accredited).length}
            </div>
            <div className="text-xs text-ink-500 mt-0.5">CLE Accredited</div>
          </div>
          <div className="text-center p-3">
            <div className="text-2xl font-extrabold text-brand-700">
              {items.filter((c) => c.is_free || c.price_minor === 0).length}
            </div>
            <div className="text-xs text-ink-500 mt-0.5">Free Courses</div>
          </div>
          <div className="text-center p-3">
            <div className="text-2xl font-extrabold text-amber-600 flex items-center justify-center gap-1">
              <Star size={20} className="fill-amber-500 text-amber-500" /> 4.8
            </div>
            <div className="text-xs text-ink-500 mt-0.5">Avg Rating</div>
          </div>
        </div>
      )}
    </div>
  );
}