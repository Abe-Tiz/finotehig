import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  GraduationCap, BookOpen, Award, CheckCircle, Clock, Sparkles,
  ShieldCheck, Send, X, Settings, BarChart2, CheckCircle2,
  Archive, Star, Users, Globe, Calendar, PlayCircle, Smartphone,
  Infinity as InfinityIcon, FileText, Trophy, Share2, Bookmark, ChevronRight,
  Video, TrendingUp
} from 'lucide-react';
import {
  useCourse, useEnrollCourse, useCompleteLesson,
  usePublishCourse, useArchiveCourse,
} from '../../../hooks/queries/useCoursesQuery';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { CleBadge } from './components/CleBadge';
import { CourseProgressBar } from './components/CourseProgressBar';
import { ModuleAccordion } from './components/ModuleAccordion';
import { LessonPlayer } from './components/LessonPlayer';
import { InstructorCard } from './components/InstructorCard';
import { CourseReviews } from './components/CourseReviews';
import { useAuthStore } from '../../../store/authStore';
import { useHasRole } from '../../../hooks/usePermission';
import * as aiApi from '../../../api/endpoints/ai';
import toast from 'react-hot-toast';

function Stars({ rating = 0, size = 14 }) {
  const full = Math.floor(rating);
  const hasHalf = rating - full >= 0.5;
  return (
    <div className="flex items-center gap-0.5">
      {[0, 1, 2, 3, 4].map((i) => (
        <Star
          key={i}
          size={size}
          className={
            i < full
              ? 'fill-amber-500 text-amber-500'
              : i === full && hasHalf
              ? 'fill-amber-500 text-amber-500 opacity-60'
              : 'text-[#CBD5E1]'
          }
        />
      ))}
    </div>
  );
}

/* ---------- LinkedIn-style primitives ---------- */
const Card = ({ children, className = '' }) => (
  <div className={`bg-white rounded-lg border border-[#E2E8F0] ${className}`}>{children}</div>
);

const SectionTitle = ({ children, sub }) => (
  <div className="mb-4">
    <h2 className="text-xl font-semibold text-[#0F172A]">{children}</h2>
    {sub && <p className="text-sm text-[#64748B] mt-1">{sub}</p>}
  </div>
);

export default function CourseDetailPage() {
  const { id: courseId } = useParams();
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.user);
  const hasRole = useHasRole();

  const isLawyer = hasRole('lawyer');
  const isAdmin = hasRole('admin');

  const { data: detailData, isLoading, refetch } = useCourse(courseId);
  const enrollMutation = useEnrollCourse();
  const completeMutation = useCompleteLesson();
  const publishMutation = usePublishCourse();
  const archiveMutation = useArchiveCourse();

  const [activeLesson, setActiveLesson] = useState(null);
  const [showAiDrawer, setShowAiDrawer] = useState(false);
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiMessages, setAiMessages] = useState([]);
  const [isAiThinking, setIsAiThinking] = useState(false);

  const course = detailData?.course;
  const modules = detailData?.modules || [];
  const enrollment = detailData?.enrollment;
  const instructor = detailData?.instructor;
  const ratingSummary = detailData?.rating_summary;
  const recentRatings = detailData?.recent_ratings || [];
  const canRate = Boolean(detailData?.can_rate);
  const userRating = detailData?.user_rating || null;
  const rateBlockReason = detailData?.rate_block_reason;

  const isAuthor = currentUser && String(currentUser.id) === String(course?.instructor_id);
  const canManage = isAuthor || isAdmin;

  const isEnrolled = Boolean(enrollment && enrollment.status !== 'dropped');
  const isCompleted = Boolean(
    enrollment && ((enrollment.progress_percent ?? 0) >= 100 || enrollment.status === 'completed')
  );
  const completedLessonIds = enrollment?.completed_lesson_ids || [];

  const allLessons = modules.flatMap((m) => m.lessons || []);
  const totalDurationMinutes = allLessons.reduce(
    (sum, l) => sum + Math.round((l.duration_seconds || 0) / 60), 0
  );

  useEffect(() => {
    if (allLessons.length > 0 && !activeLesson) {
      const incomplete = allLessons.find(
        (l) => !completedLessonIds.includes(String(l.id || l._id))
      );
      setActiveLesson(incomplete || allLessons[0]);
    }
  }, [modules, completedLessonIds]);

  const currentLessonIndex = allLessons.findIndex(
    (l) => String(l.id || l._id) === String(activeLesson?.id || activeLesson?._id)
  );

  const handlePreviousLesson = () => {
    if (currentLessonIndex > 0) {
      setActiveLesson(allLessons[currentLessonIndex - 1]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleNextLesson = () => {
    if (currentLessonIndex < allLessons.length - 1) {
      setActiveLesson(allLessons[currentLessonIndex + 1]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleMarkComplete = () => {
    if (!activeLesson || !courseId) return;
    const lessonId = String(activeLesson.id || activeLesson._id);
    completeMutation.mutate(
      { id: courseId, lessonId },
      {
        onSuccess: (res) => {
          toast.success('Lesson marked complete!');
          refetch();
          if (res.progress_percent >= 100) {
            toast.success('🎉 Congratulations! You have completed the course!');
          } else if (currentLessonIndex < allLessons.length - 1) {
            setActiveLesson(allLessons[currentLessonIndex + 1]);
          }
        },
        onError: (err) => toast.error(err?.message || 'Failed to update progress.'),
      }
    );
  };

  const handleEnroll = () => {
    if (!courseId) return;
    if (!currentUser) {
      navigate(`/login?next=/app/courses/${courseId}`);
      return;
    }
    enrollMutation.mutate(
      { id: courseId, body: {} },
      {
        onSuccess: () => { toast.success('Successfully enrolled!'); refetch(); },
        onError: (err) => toast.error(err?.message || 'Enrollment failed.'),
      }
    );
  };

  const handlePublish = async () => {
    try {
      await publishMutation.mutateAsync(courseId);
      toast.success('Course published!');
      refetch();
    } catch (err) { toast.error(err?.message || 'Failed to publish.'); }
  };

  const handleArchive = async () => {
    if (!window.confirm('Archive this course?')) return;
    try {
      await archiveMutation.mutateAsync(courseId);
      toast.success('Course archived.');
      refetch();
    } catch (err) { toast.error(err?.message || 'Failed to archive.'); }
  };

  const handleAskAi = async (e) => {
    e.preventDefault();
    if (!aiQuestion.trim() || isAiThinking) return;
    const userPrompt = aiQuestion.trim();
    setAiQuestion('');
    const newHistory = [...aiMessages, { role: 'user', content: userPrompt }];
    setAiMessages(newHistory);
    setIsAiThinking(true);
    try {
      const contextualQuestion = `In the legal context of the lesson "${activeLesson?.title || course?.title}": ${userPrompt}`;
      const res = await aiApi.ask({ question: contextualQuestion });
      const answer = res.data?.data?.answer || res.data?.answer || 'No answer available.';
      setAiMessages([...newHistory, { role: 'assistant', content: answer }]);
    } catch {
      setAiMessages([...newHistory, { role: 'assistant', content: 'Unable to reach the legal AI tutor right now.' }]);
    } finally {
      setIsAiThinking(false);
    }
  };

  if (isLoading) {
    return (
      <div className="bg-[#F1F5F9] min-h-screen">
        <Skeleton className="h-64 w-full" />
        <div className="max-w-6xl mx-auto px-4 -mt-12 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
            <Skeleton className="h-96 rounded-lg" />
            <Skeleton className="h-96 rounded-lg" />
          </div>
        </div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="bg-[#F1F5F9] min-h-screen flex items-center justify-center px-4">
        <Card className="text-center p-12 max-w-lg space-y-4">
          <BookOpen size={48} className="text-[#CBD5E1] mx-auto" />
          <h2 className="text-xl font-semibold text-[#0F172A]">Course not found</h2>
          <p className="text-sm text-[#64748B]">This course doesn't exist or has been archived.</p>
          <Link to="/app/courses" className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#BF4A00] hover:bg-[#993B00] text-white font-semibold text-sm">
            Browse courses
          </Link>
        </Card>
      </div>
    );
  }

  const priceLabel =
    course.price_minor > 0
      ? `${(course.price_minor / 100).toLocaleString()} ${course.currency || 'ETB'}`
      : 'Free';

  const estDurationHours = (totalDurationMinutes / 60).toFixed(1);
  const learningOutcomes = course.learning_outcomes || [];
  const requirements = course.prerequisites || [];

  /* ================================================================
     ENROLLED VIEW — Learning Interface
  ================================================================ */
  if (isEnrolled) {
    return (
      <div className="bg-[#F1F5F9] min-h-screen pb-16">
        {/* Instructor/Admin toolbar */}
        {canManage && (
          <div className="bg-[#1E293B] text-white">
            <div className="max-w-6xl mx-auto px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-3 flex-wrap">
                <span className={`text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full ${
                  course.status === 'published'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                }`}>{course.status}</span>
                <span className="text-xs text-white/80">
                  <span className="font-semibold text-white">
                    {isAdmin && !isAuthor ? 'Admin oversight' : 'Instructor studio'}
                  </span>
                  {' · '}{allLessons.length} lessons · {course.enrollment_count || 0} enrolled
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <Link to={`/app/courses/${courseId}/edit`} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 transition">
                  <Settings size={13} /> Edit
                </Link>
                <Link to={`/app/courses/${courseId}/analytics`} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 transition">
                  <BarChart2 size={13} /> Analytics
                </Link>
                {course.status !== 'published' ? (
                  <button onClick={handlePublish} disabled={publishMutation.isPending} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 transition">
                    <CheckCircle2 size={13} /> Publish
                  </button>
                ) : (
                  <button onClick={handleArchive} disabled={archiveMutation.isPending} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-rose-600/30 hover:bg-rose-600 transition">
                    <Archive size={13} /> Archive
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Breadcrumb */}
        <div className="max-w-6xl mx-auto px-4 pt-5">
          <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
            <Link to="/app/courses" className="hover:text-[#BF4A00] hover:underline">Courses</Link>
            <ChevronRight size={12} />
            <Link to="/app/courses/enrollments/me" className="hover:text-[#BF4A00] hover:underline">My learning</Link>
            <ChevronRight size={12} />
            <span className="text-[#0F172A] font-semibold truncate max-w-xs">{course.title}</span>
          </div>
        </div>

        {/* Completion banner */}
        {isCompleted && (
          <div className="max-w-6xl mx-auto px-4 mt-4">
            <div className="rounded-lg bg-gradient-to-r from-[#005C66] to-[#BF4A00] text-white px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-full bg-white/20 border border-white/30 flex items-center justify-center shrink-0">
                  <Trophy size={22} />
                </div>
                <div>
                  <h3 className="font-semibold text-base">Course completed 🎉</h3>
                  <p className="text-xs text-white/85">All requirements satisfied — certificate is ready.</p>
                </div>
              </div>
              <Link to="/app/courses/certificates/me" className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-white text-[#BF4A00] hover:bg-white/90 font-semibold text-sm">
                <ShieldCheck size={16} /> View certificate
              </Link>
            </div>
          </div>
        )}

        {/* Main grid */}
        <div className="max-w-6xl mx-auto px-4 py-6">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
            {/* LEFT: video + meta + reviews + instructor */}
            <div className="space-y-5">
              <Card className="overflow-hidden p-0">
                <LessonPlayer
                  lesson={activeLesson}
                  courseId={courseId}
                  isCompleted={completedLessonIds.includes(String(activeLesson?.id || activeLesson?._id))}
                  onMarkComplete={handleMarkComplete}
                  isCompleting={completeMutation.isPending}
                  onPrevious={handlePreviousLesson}
                  onNext={handleNextLesson}
                  hasPrevious={currentLessonIndex > 0}
                  hasNext={currentLessonIndex < allLessons.length - 1}
                  onAskAI={() => setShowAiDrawer(true)}
                />
              </Card>

              {/* Course info header under video */}
              <Card className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h1 className="text-2xl font-semibold text-[#0F172A] leading-tight">{course.title}</h1>
                    {course.title_am && (
                      <p className="text-sm text-[#64748B] mt-1">{course.title_am}</p>
                    )}
                    {instructor?.name && (
                      <p className="text-sm text-[#64748B] mt-2">
                        By <span className="text-[#BF4A00] font-semibold hover:underline cursor-pointer">{instructor.name}</span>
                      </p>
                    )}
                  </div>
                  {course.is_cle_accredited && <CleBadge hours={course.cle_credit_hours} />}
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-4 pt-4 border-t border-[#E2E8F0] text-sm text-[#64748B]">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-[#0F172A]">
                      {course.avg_rating ? course.avg_rating.toFixed(1) : 'New'}
                    </span>
                    {course.rating_count > 0 && <Stars rating={course.avg_rating} size={13} />}
                    <span>({course.rating_count || 0})</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Users size={14} /> {course.enrollment_count || 0} learners
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock size={14} /> {estDurationHours}h total
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Globe size={14} /> {course.language === 'am' ? 'Amharic' : 'English'}
                  </div>
                </div>
              </Card>

              {isCompleted && (
                <Card className="p-6">
                  <CourseReviews
                    courseId={courseId}
                    summary={ratingSummary || {
                      avg_rating: course.avg_rating,
                      rating_count: course.rating_count || 0,
                      distribution: {},
                    }}
                    reviews={recentRatings}
                    canRate={canRate}
                    userRating={userRating}
                    blockReason={rateBlockReason}
                    onSubmitted={refetch}
                  />
                </Card>
              )}

              <Card className="p-6">
                <InstructorCard instructor={instructor} />
              </Card>
            </div>

            {/* RIGHT: progress + curriculum */}
            <aside className="lg:sticky lg:top-4 space-y-4 self-start">
              <Card className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                    Your progress
                  </span>
                  {course.is_cle_accredited && <CleBadge hours={course.cle_credit_hours} />}
                </div>
                <CourseProgressBar
                  percent={enrollment?.progress_percent}
                  completedLessons={completedLessonIds.length}
                  totalLessons={allLessons.length}
                />
              </Card>

              <div>
                <h3 className="text-sm font-semibold text-[#0F172A] px-1 mb-2">Course content</h3>
                <ModuleAccordion
                  courseId={courseId}
                  modules={modules}
                  activeLessonId={activeLesson?.id || activeLesson?._id}
                  onSelectLesson={(lesson) => {
                    setActiveLesson(lesson);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  completedLessonIds={completedLessonIds}
                  isEnrolled={true}
                />
              </div>
            </aside>
          </div>
        </div>

        {/* AI Drawer */}
        {showAiDrawer && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/30 backdrop-blur-sm">
            <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col border-l border-[#E2E8F0]">
              <div className="px-4 py-3 bg-[#1E293B] text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles size={17} className="text-[#007D8A]" />
                  <span className="font-semibold text-sm">AI Legal Tutor</span>
                </div>
                <button onClick={() => setShowAiDrawer(false)} className="p-1 rounded text-white/60 hover:text-white">
                  <X size={18} />
                </button>
              </div>
              <div className="px-4 py-2 bg-[#E6FAFD] text-[11px] text-[#BF4A00] border-b border-[#C0F1F7] flex items-center gap-1.5">
                <BookOpen size={12} className="shrink-0" />
                <span className="truncate font-medium">Active: {activeLesson?.title || 'General legal study'}</span>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-3 text-sm">
                {aiMessages.length === 0 ? (
                  <div className="text-center p-8 text-[#64748B] space-y-2">
                    <Sparkles size={32} className="text-[#007D8A] mx-auto" />
                    <p className="font-semibold text-[#0F172A]">Ask about Ethiopian law</p>
                    <p className="text-xs leading-relaxed">
                      Questions about proclamations, definitions, or concepts from this lesson.
                    </p>
                  </div>
                ) : (
                  aiMessages.map((msg, i) => (
                    <div key={i} className={`p-3 rounded-lg text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[#BF4A00] text-white ml-6 rounded-tr-none'
                        : 'bg-[#F1F5F9] text-[#0F172A] mr-6 rounded-tl-none'
                    }`}>{msg.content}</div>
                  ))
                )}
                {isAiThinking && (
                  <div className="text-xs text-[#64748B] animate-pulse flex items-center gap-1">
                    <Sparkles size={12} /> Legal AI is researching…
                  </div>
                )}
              </div>
              <form onSubmit={handleAskAi} className="p-3 border-t border-[#E2E8F0] flex gap-2 bg-white">
                <input
                  type="text"
                  placeholder="Ask about this legal lesson…"
                  value={aiQuestion}
                  onChange={(e) => setAiQuestion(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-full border border-[#CBD5E1] text-xs focus:outline-none focus:border-[#BF4A00] focus:ring-1 focus:ring-[#BF4A00]/30"
                />
                <button type="submit" disabled={isAiThinking || !aiQuestion.trim()} className="w-9 h-9 rounded-full bg-[#BF4A00] hover:bg-[#993B00] disabled:opacity-40 text-white flex items-center justify-center">
                  <Send size={14} />
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ================================================================
     NON-ENROLLED VIEW — LinkedIn Learning Sales Page
  ================================================================ */
  return (
    <div className="bg-[#F1F5F9] min-h-screen pb-16">
      {/* Instructor/admin toolbar (same as enrolled) */}
      {canManage && (
        <div className="bg-[#1E293B] text-white">
          <div className="max-w-6xl mx-auto px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <span className={`text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full ${
                course.status === 'published'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              }`}>{course.status}</span>
              <span className="text-xs text-white/80">
                <span className="font-semibold text-white">
                  {isAdmin && !isAuthor ? 'Admin oversight' : 'Instructor studio'}
                </span>
                {' · '}{allLessons.length} lessons · {course.enrollment_count || 0} enrolled
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Link to={`/app/courses/${courseId}/edit`} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 transition">
                <Settings size={13} /> Edit
              </Link>
              <Link to={`/app/courses/${courseId}/analytics`} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 transition">
                <BarChart2 size={13} /> Analytics
              </Link>
              {course.status !== 'published' ? (
                <button onClick={handlePublish} disabled={publishMutation.isPending} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 transition">
                  <CheckCircle2 size={13} /> Publish
                </button>
              ) : (
                <button onClick={handleArchive} disabled={archiveMutation.isPending} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-rose-600/30 hover:bg-rose-600 transition">
                  <Archive size={13} /> Archive
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===== HERO ===== */}
      <section className="bg-gradient-to-br from-[#0F2A43] via-[#061B30] to-[#061B30] text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-24">
          {/* Breadcrumb */}
          <div className="flex items-center gap-1.5 text-xs text-white/60 mb-6">
            <Link to="/app/courses" className="hover:text-white">Courses</Link>
            <ChevronRight size={12} />
            <span className="capitalize">{course.target_audience?.replace('_', ' ')}</span>
            <ChevronRight size={12} />
            <span className="text-white/90 font-semibold truncate max-w-xs">{course.title}</span>
          </div>

          <div className="max-w-3xl">
            {/* Badges */}
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/10 text-white/90 border border-white/20">
                {course.difficulty || 'All levels'}
              </span>
              {course.is_cle_accredited && (
                <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 flex items-center gap-1">
                  <Award size={11} /> {course.cle_credit_hours}h CLE accredited
                </span>
              )}
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[40px] font-semibold leading-[1.15] tracking-tight">
              {course.title}
            </h1>
            {course.title_am && (
              <p className="text-lg text-white/70 font-medium mt-2">{course.title_am}</p>
            )}
            {course.summary && (
              <p className="text-base text-white/80 leading-relaxed mt-4 max-w-2xl">
                {course.summary}
              </p>
            )}

            {/* Instructor + stats */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3 mt-6">
              {instructor?.name && (
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#BF4A00] to-[#007D8A] flex items-center justify-center text-white font-bold text-sm">
                    {instructor.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="text-xs">
                    <p className="text-white/60">Instructor</p>
                    <p className="font-semibold text-white">{instructor.name}</p>
                  </div>
                </div>
              )}
              <div className="h-8 w-px bg-white/20 hidden sm:block" />
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/80">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-amber-400">
                    {course.avg_rating ? course.avg_rating.toFixed(1) : 'New'}
                  </span>
                  {course.rating_count > 0 && <Stars rating={course.avg_rating} size={14} />}
                  <span className="text-white/60">({course.rating_count || 0})</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Users size={14} /> {course.enrollment_count || 0} learners
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock size={14} /> {estDurationHours}h
                </div>
                <div className="flex items-center gap-1.5">
                  <Globe size={14} /> {course.language === 'am' ? 'Amharic' : 'English'}
                </div>
              </div>
            </div>

            {/* Hero actions */}
            <div className="flex items-center gap-2 mt-6">
              <button className="inline-flex items-center gap-2 px-5 py-2 rounded-full border border-white/60 text-white hover:bg-white/10 font-semibold text-sm transition">
                <PlayCircle size={16} /> Preview this course
              </button>
              <button className="p-2 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition" title="Save">
                <Bookmark size={18} />
              </button>
              <button className="p-2 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition" title="Share">
                <Share2 size={18} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ===== MAIN CONTENT (video card overlaps hero) ===== */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 -mt-16 items-start">
          {/* LEFT */}
          <div className="space-y-5">
            {/* What you'll learn */}
            {learningOutcomes.length > 0 && (
              <Card className="p-6">
                <SectionTitle>What you'll learn</SectionTitle>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                  {learningOutcomes.map((item, i) => (
                    <div key={i} className="flex items-start gap-2.5">
                      <CheckCircle2 size={18} className="text-[#005C66] shrink-0 mt-0.5" />
                      <span className="text-sm text-[#000000e6] leading-relaxed">{item}</span>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Course content */}
            <Card className="p-6">
              <SectionTitle
                sub={`${modules.length} sections · ${allLessons.length} lessons · ${estDurationHours}h total length`}
              >
                Course content
              </SectionTitle>
              <ModuleAccordion courseId={courseId} modules={modules} isEnrolled={false} />
            </Card>

            {/* Requirements */}
            {requirements.length > 0 && (
              <Card className="p-6">
                <SectionTitle>Requirements</SectionTitle>
                <ul className="space-y-2 text-sm text-[#000000e6]">
                  {requirements.map((req, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#64748B] mt-1.5 shrink-0" />
                      <span className="leading-relaxed">{req}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            {/* Description */}
            <Card className="p-6">
              <SectionTitle>Description</SectionTitle>
              <div className="text-sm text-[#000000e6] leading-relaxed whitespace-pre-line">
                {course.description || course.summary || 'No detailed description provided yet.'}
              </div>
            </Card>

            {/* Instructor */}
            <Card className="p-6">
              <InstructorCard instructor={instructor} />
            </Card>

            {/* Reviews */}
            <Card className="p-6">
              <CourseReviews
                courseId={courseId}
                summary={ratingSummary || {
                  avg_rating: course.avg_rating,
                  rating_count: course.rating_count || 0,
                  distribution: {},
                }}
                reviews={recentRatings}
                canRate={canRate}
                userRating={userRating}
                blockReason={rateBlockReason}
                onSubmitted={refetch}
              />
            </Card>
          </div>

          {/* RIGHT — Sticky CTA / Video Preview */}
          <aside className="lg:sticky lg:top-4 self-start">
            <Card className="overflow-hidden shadow-lg">
              {/* Video preview */}
              <div className="aspect-video bg-gradient-to-br from-[#1E293B] to-[#061B30] relative flex items-center justify-center">
                {course.cover_image_url ? (
                  <img src={course.cover_image_url} alt={course.title} className="w-full h-full object-cover" />
                ) : (
                  <BookOpen size={48} className="text-white/40" />
                )}
                <button className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 hover:opacity-100 transition-opacity group">
                  <PlayCircle size={56} className="text-white drop-shadow-lg group-hover:scale-110 transition-transform" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-[#0F172A]">{priceLabel}</span>
                  {course.is_free && (
                    <span className="ml-auto text-[11px] font-bold text-[#005C66] bg-[#E6FAFD] px-2 py-0.5 rounded-full">
                      100% FREE
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleEnroll}
                  disabled={enrollMutation.isPending}
                  className="w-full py-3 rounded-full bg-[#BF4A00] hover:bg-[#993B00] disabled:opacity-60 text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2"
                >
                  <GraduationCap size={17} />
                  {enrollMutation.isPending
                    ? 'Enrolling…'
                    : course.price_minor > 0
                    ? 'Enroll now'
                    : 'Enroll for free'}
                </button>

                <div className="flex items-center justify-center gap-3 text-xs text-[#64748B]">
                  <button className="hover:text-[#BF4A00] inline-flex items-center gap-1">
                    <Bookmark size={13} /> Save
                  </button>
                  <span className="text-[#CBD5E1]">·</span>
                  <button className="hover:text-[#BF4A00] inline-flex items-center gap-1">
                    <Share2 size={13} /> Share
                  </button>
                </div>

                <div className="pt-4 border-t border-[#E2E8F0]">
                  <p className="text-xs font-semibold text-[#0F172A] mb-3">This course includes</p>
                  <ul className="space-y-2.5 text-xs text-[#000000e6]">
                    <li className="flex items-center gap-2.5">
                      <Video size={14} className="text-[#BF4A00]" />
                      <span>{estDurationHours} hours on-demand video</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <FileText size={14} className="text-[#BF4A00]" />
                      <span>{allLessons.length} lessons across {modules.length} modules</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Smartphone size={14} className="text-[#BF4A00]" />
                      <span>Access on mobile & desktop</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <InfinityIcon size={14} className="text-[#BF4A00]" />
                      <span>Full lifetime access</span>
                    </li>
                    {course.is_cle_accredited && (
                      <li className="flex items-center gap-2.5">
                        <Award size={14} className="text-[#005C66]" />
                        <span className="font-semibold text-[#005C66]">
                          {course.cle_credit_hours}h CLE credit certificate
                        </span>
                      </li>
                    )}
                    <li className="flex items-center gap-2.5">
                      <ShieldCheck size={14} className="text-[#BF4A00]" />
                      <span>Verifiable completion certificate</span>
                    </li>
                  </ul>
                </div>
              </div>
            </Card>
          </aside>
        </div>
      </div>
    </div>
  );
}