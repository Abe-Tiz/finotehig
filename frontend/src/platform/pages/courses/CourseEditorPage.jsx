import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  GraduationCap,
  Save,
  Plus,
  Trash2,
  Video,
  FileText,
  HelpCircle,
  Award,
  ArrowLeft,
  Eye,
  CheckCircle,
  Archive,
  Upload,
  Layers,
  Settings,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  // ── FIX: use the authenticated edit hook, not the public one ──
  useCourseForEdit as useCourse,
  useCreateCourse,
  useUpdateCourse,
  usePublishCourse,
  useArchiveCourse,
  useAddModule,
  useDeleteModule,
  useAddLesson,
  useDeleteLesson,
} from '../../../hooks/queries/useCoursesQuery';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import toast from 'react-hot-toast';

export default function CourseEditorPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();

  const { data: detailData, isLoading, refetch } = useCourse(isNew ? undefined : id);

  const createCourseMutation = useCreateCourse();
  const updateCourseMutation = useUpdateCourse();
  const publishCourseMutation = usePublishCourse();
  const archiveCourseMutation = useArchiveCourse();
  const addModuleMutation = useAddModule();
  const deleteModuleMutation = useDeleteModule();
  const addLessonMutation = useAddLesson();
  const deleteLessonMutation = useDeleteLesson();

  const [activeTab, setActiveTab] = useState(isNew ? 'metadata' : 'curriculum');

  /* ── Course metadata form ───────────────────────────────── */
  const [form, setForm] = useState({
    title: '',
    title_am: '',
    summary_am: '',
    summary: '',
    description: '',
    target_audience: 'both',
    is_cle_accredited: false,
    cle_credit_hours: 1.0,
    is_free: true,
    price_minor: 0,
    difficulty: 'beginner',
    language: 'en',
    cover_image_url: '',
  });

  /* ── Add-module modal ───────────────────────────────────── */
  const [showAddModuleModal, setShowAddModuleModal] = useState(false);
  const [moduleTitle, setModuleTitle] = useState('');
  const [moduleTitleAm, setModuleTitleAm] = useState('');
  const [moduleDesc, setModuleDesc] = useState('');

  /* ── Add-lesson modal ──────────────────────────────────── */
  const [activeModuleForLesson, setActiveModuleForLesson] = useState(null);
  const [lessonForm, setLessonForm] = useState({
    title: '',
    title_am: '',
    lesson_type: 'video',   // 'video' | 'text' | 'pdf' — matches LessonPlayer
    content_url: '',
    content: '',            // markdown notes / article body
    duration_minutes: 15,
  });

  useEffect(() => {
    if (detailData?.course) {
      const c = detailData.course;
      setForm({
        title: c.title || '',
        title_am: c.title_am || '',
        summary: c.summary || '',
        summary_am: c.summary_am || '',
        description: c.description || '',
        target_audience: c.target_audience || 'both',
        is_cle_accredited: Boolean(c.is_cle_accredited),
        cle_credit_hours: c.cle_credit_hours ?? 1.0,
        is_free: c.is_free ?? (c.price_minor === 0),
        price_minor: c.price_minor || 0,
        difficulty: c.difficulty_level || c.difficulty || 'beginner',
        language: c.language || 'en',
        cover_image_url: c.cover_image_url || '',
      });
    }
  }, [detailData]);

  const handleSaveCourse = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error('Course title is required.');
      return;
    }

    const payload = {
      title: form.title.trim(),
      title_am: form.title_am?.trim() || null,
      summary: form.summary?.trim() || null,
      summary_am: form.summary_am?.trim() || null,
      description: form.description?.trim() || null,
      target_audience: form.target_audience || 'both',
      is_cle_accredited: Boolean(form.is_cle_accredited),
      cle_credit_hours: form.is_cle_accredited
        ? Number(form.cle_credit_hours) || 0
        : null,
      is_free: Boolean(form.is_free),
      price_minor: form.is_free ? 0 : Math.round(Number(form.price_minor) || 0),
      difficulty: form.difficulty || 'beginner',
      language: form.language || 'en',
      cover_image_url: form.cover_image_url?.trim() || null,
    };

    try {
      if (isNew) {
        const res = await createCourseMutation.mutateAsync(payload);
        const newId =
          res?.data?.data?.id || res?.data?.data?._id || res?.data?.id || res?.data?._id;
        toast.success('Course created! Now you can design the curriculum.');
        if (newId) {
          navigate(`/app/courses/${newId}/edit`);
        } else {
          navigate('/app/courses');
        }
      } else {
        await updateCourseMutation.mutateAsync({ id, body: payload });
        toast.success('Course updated successfully!');
        refetch();
      }
    } catch (err) {
      const fieldErrors = err?.response?.data?.error?.details?.fields;
      if (fieldErrors && typeof fieldErrors === 'object') {
        const firstField = Object.keys(fieldErrors)[0];
        const msg = fieldErrors[firstField]?.[0] || 'Validation error';
        toast.error(`${firstField}: ${msg}`);
      } else {
        toast.error(
          err?.response?.data?.error?.message ||
          err?.response?.data?.message ||
          err?.message ||
          'Failed to save course.'
        );
      }
    }
  };

  const handlePublish = async () => {
    if (!id) return;
    try {
      await publishCourseMutation.mutateAsync(id);
      toast.success('Course published! It is now live in the catalog.');
      refetch();
    } catch (err) {
      toast.error(err?.message || 'Failed to publish course.');
    }
  };

  const handleArchive = async () => {
    if (!id) return;
    if (!window.confirm('Are you sure you want to archive this course?')) return;
    try {
      await archiveCourseMutation.mutateAsync(id);
      toast.success('Course archived.');
      refetch();
    } catch (err) {
      toast.error(err?.message || 'Failed to archive course.');
    }
  };

  const handleAddModuleSubmit = async (e) => {
    e.preventDefault();
    if (!moduleTitle.trim()) {
      toast.error('Module title is required.');
      return;
    }
    const currentModules = detailData?.modules || [];
    try {
      await addModuleMutation.mutateAsync({
        courseId: id,
        body: {
          title: moduleTitle.trim(),
          title_am: moduleTitleAm.trim() || undefined,
          description: moduleDesc.trim() || undefined,
          order_index: currentModules.length,
        },
      });
      toast.success('Module added!');
      setModuleTitle('');
      setModuleTitleAm('');
      setModuleDesc('');
      setShowAddModuleModal(false);
      refetch();
    } catch (err) {
      toast.error(err?.message || 'Failed to add module.');
    }
  };

  const handleDeleteModule = async (moduleId) => {
    if (!window.confirm('Delete this module and all its lessons?')) return;
    try {
      await deleteModuleMutation.mutateAsync(moduleId);
      toast.success('Module deleted.');
      refetch();
    } catch (err) {
      toast.error(err?.message || 'Failed to delete module.');
    }
  };

  const handleAddLessonSubmit = async (e) => {
    e.preventDefault();
    if (!activeModuleForLesson) return;
    if (!lessonForm.title.trim()) {
      toast.error('Lesson title is required.');
      return;
    }

    // ── FIX: send the field names the LessonPlayer / ModuleAccordion read
    const payload = {
      title: lessonForm.title.trim(),
      title_am: lessonForm.title_am.trim() || undefined,
      lesson_type: lessonForm.lesson_type, // 'video' | 'text' | 'pdf'
      content: lessonForm.content.trim() || undefined,
      duration_seconds: (Number(lessonForm.duration_minutes) || 10) * 60,
      order_index: 0,
    };
    if (lessonForm.lesson_type === 'video' && lessonForm.content_url.trim()) {
      payload.video_url = lessonForm.content_url.trim();
    }
    if (lessonForm.lesson_type === 'pdf' && lessonForm.content_url.trim()) {
      payload.pdf_url = lessonForm.content_url.trim();
    }

    try {
      await addLessonMutation.mutateAsync({
        moduleId: activeModuleForLesson,
        body: payload,
      });
      toast.success('Lesson created!');
      setActiveModuleForLesson(null);
      setLessonForm({
        title: '',
        title_am: '',
        lesson_type: 'video',
        content_url: '',
        content: '',
        duration_minutes: 15,
      });
      refetch();
    } catch (err) {
      toast.error(err?.message || 'Failed to add lesson.');
    }
  };

  const handleDeleteLesson = async (lessonId) => {
    if (!window.confirm('Delete this lesson?')) return;
    try {
      await deleteLessonMutation.mutateAsync(lessonId);
      toast.success('Lesson removed.');
      refetch();
    } catch (err) {
      toast.error(err?.message || 'Failed to remove lesson.');
    }
  };

  if (!isNew && isLoading) {
    return (
      <div className="max-w-5xl mx-auto space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  const course = detailData?.course;
  const modules = detailData?.modules || [];
  const isSaving = createCourseMutation.isPending || updateCourseMutation.isPending;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-16">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <Link
            to="/app/courses"
            className="text-xs text-brand-700 hover:underline flex items-center gap-1 mb-1"
          >
            <ArrowLeft size={14} /> Back to Courses
          </Link>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-navy-900">
              {isNew ? 'Create Legal Course' : 'Course Curriculum Studio'}
            </h1>
            {course?.status && (
              <span
                className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                  course.status === 'published'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {course.status}
              </span>
            )}
          </div>
        </div>

        {!isNew && (
          <div className="flex items-center gap-2">
            <Link
              to={`/app/courses/${id}`}
              className="btn btn-sm btn-secondary flex items-center gap-1.5"
            >
              <Eye size={15} /> Student View
            </Link>

            {course?.status !== 'published' ? (
              <button
                type="button"
                onClick={handlePublish}
                disabled={publishCourseMutation.isPending}
                className="btn btn-sm bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5"
              >
                <CheckCircle size={15} /> Publish
              </button>
            ) : (
              <button
                type="button"
                onClick={handleArchive}
                disabled={archiveCourseMutation.isPending}
                className="btn btn-sm btn-secondary text-ink-600 flex items-center gap-1.5"
              >
                <Archive size={15} /> Archive
              </button>
            )}
          </div>
        )}
      </div>

      {/* Tabs */}
      {!isNew && (
        <div className="flex border-b border-slate-200 gap-6 text-sm">
          <button
            type="button"
            onClick={() => setActiveTab('curriculum')}
            className={`pb-3 font-semibold transition-colors border-b-2 -mb-px flex items-center gap-2 ${
              activeTab === 'curriculum'
                ? 'border-brand-600 text-brand-700'
                : 'border-transparent text-ink-500 hover:text-navy-900'
            }`}
          >
            <Layers size={16} />
            <span>Curriculum Builder ({modules.length} modules)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('metadata')}
            className={`pb-3 font-semibold transition-colors border-b-2 -mb-px flex items-center gap-2 ${
              activeTab === 'metadata'
                ? 'border-brand-600 text-brand-700'
                : 'border-transparent text-ink-500 hover:text-navy-900'
            }`}
          >
            <Settings size={16} />
            <span>Course Settings & Pricing</span>
          </button>
        </div>
      )}

      {/* TAB 1: CURRICULUM STUDIO */}
      {activeTab === 'curriculum' && !isNew && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-navy-900">Modules & Content Structure</h2>
              <p className="text-xs text-ink-500">
                Organize your course into sequential learning modules, lessons, and assessment quizzes.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAddModuleModal(true)}
              className="btn btn-primary btn-sm flex items-center gap-1.5"
            >
              <Plus size={16} /> Add Module
            </button>
          </div>

          {modules.length === 0 ? (
            <div className="card p-12 text-center border-2 border-dashed border-slate-300 rounded-2xl space-y-3 bg-white">
              <Layers size={40} className="text-slate-300 mx-auto" />
              <h3 className="font-bold text-navy-900 text-base">No modules added yet</h3>
              <p className="text-xs text-ink-500 max-w-sm mx-auto">
                Begin by adding your first curriculum module (e.g., "Module 1: Legal Fundamentals").
              </p>
              <button
                type="button"
                onClick={() => setShowAddModuleModal(true)}
                className="btn btn-primary btn-sm mt-2"
              >
                <Plus size={15} /> Add First Module
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {modules.map((m, mIdx) => {
                const moduleId = m.id || m._id;
                const lessons = m.lessons || [];

                return (
                  <div
                    key={moduleId}
                    className="card border border-slate-200 bg-white rounded-xl overflow-hidden shadow-sm"
                  >
                    <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-full bg-navy-900 text-white flex items-center justify-center text-xs font-bold">
                          {mIdx + 1}
                        </span>
                        <div>
                          <h3 className="font-bold text-navy-900 text-sm">{m.title}</h3>
                          {m.title_am && <p className="text-xs text-ink-500">{m.title_am}</p>}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveModuleForLesson(moduleId)}
                          className="btn btn-sm btn-secondary flex items-center gap-1 text-xs"
                        >
                          <Plus size={13} /> Add Lesson
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteModule(moduleId)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded transition-colors"
                          title="Delete module"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>

                    <div className="p-4 space-y-2">
                      {lessons.length === 0 ? (
                        <p className="text-xs text-ink-500 italic py-2">
                          No lessons added to this module yet.
                        </p>
                      ) : (
                        lessons.map((l, lIdx) => {
                          const lessonId = l.id || l._id;
                          return (
                            <div
                              key={lessonId}
                              className="flex items-center justify-between p-3 rounded-lg border border-slate-100 hover:border-slate-200 bg-slate-50/40 text-sm"
                            >
                              <div className="flex items-center gap-3">
                                {l.lesson_type === 'video' ? (
                                  <Video size={16} className="text-brand-700" />
                                ) : (
                                  <FileText size={16} className="text-indigo-600" />
                                )}
                                <div>
                                  <div className="font-medium text-navy-900 text-xs sm:text-sm">
                                    {l.title}
                                  </div>
                                  <div className="text-[11px] text-ink-500 capitalize">
                                    {l.lesson_type || 'article'} •{' '}
                                    {Math.round((l.duration_seconds || 600) / 60)} mins
                                  </div>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleDeleteLesson(lessonId)}
                                className="text-slate-400 hover:text-rose-600 p-1 rounded"
                                title="Delete lesson"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          );
                        })
                      )}

                      <div className="pt-2">
                        {m.quiz ? (
                          <div className="flex items-center justify-between p-3 rounded-xl border border-emerald-200 bg-emerald-50/40 text-xs">
                            <div className="flex items-center gap-2 text-emerald-900 font-semibold">
                              <Award size={16} className="text-emerald-600" />
                              <span>{m.quiz.title || 'Assessment Quiz'}</span>
                              <span className="font-normal opacity-70">
                                ({m.quiz.question_count} questions • Passing: {m.quiz.passing_score}%)
                              </span>
                            </div>
                            <Link
                              to={`/app/courses/${id}/modules/${moduleId}/quiz/edit`}
                              className="btn btn-sm btn-secondary text-xs"
                            >
                              Edit Quiz
                            </Link>
                          </div>
                        ) : (
                          <Link
                            to={`/app/courses/${id}/modules/${moduleId}/quiz/edit`}
                            className="w-full flex items-center justify-center gap-1.5 p-2.5 rounded-xl border border-dashed border-brand-300 hover:bg-brand-50/50 text-brand-700 text-xs font-semibold transition-colors"
                          >
                            <HelpCircle size={14} />
                            <span>Add Assessment Quiz to Module {mIdx + 1}</span>
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: COURSE DETAILS & SETTINGS */}
      {(activeTab === 'metadata' || isNew) && (
        <form onSubmit={handleSaveCourse} className="space-y-6">
          <div className="card p-6 sm:p-8 border border-slate-200 bg-white space-y-6">
            <h3 className="font-bold text-navy-900 text-base border-b border-slate-100 pb-3">
              Course Information & Curriculum Scope
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Course Title (English) *</label>
                <input
                  type="text"
                  placeholder="e.g. Ethiopian Commercial Code: Company Formation"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                  className="input w-full"
                />
              </div>

              <div>
                <label className="label">Course Title (Amharic)</label>
                <input
                  type="text"
                  placeholder="e.g. የኢትዮጵያ የንግድ ሕግ ማጠቃለያ"
                  value={form.title_am}
                  onChange={(e) => setForm({ ...form, title_am: e.target.value })}
                  className="input w-full"
                />
              </div>
            </div>

            <div>
              <label className="label">Catalog Summary *</label>
              <input
                type="text"
                placeholder="Short 1-2 sentence hook shown on course discovery cards..."
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
                className="input w-full text-sm"
              />
            </div>

            <div>
              <label className="label">Full Course Description (Markdown)</label>
              <textarea
                rows={5}
                placeholder="Comprehensive overview of syllabus, prerequisites, and learning objectives..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="input w-full text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
              <div>
                <label className="label">Target Audience</label>
                <select
                  value={form.target_audience}
                  onChange={(e) => setForm({ ...form, target_audience: e.target.value })}
                  className="input w-full text-sm"
                >
                  <option value="both">Both (Attorneys & Public)</option>
                  <option value="lawyer">Licensed Attorneys (CLE)</option>
                  <option value="customer">Citizens & Businesses</option>
                </select>
              </div>

              <div>
                <label className="label">Difficulty Level</label>
                <select
                  value={form.difficulty}
                  onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
                  className="input w-full text-sm capitalize"
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>

              <div>
                <label className="label">Primary Language</label>
                <select
                  value={form.language}
                  onChange={(e) => setForm({ ...form, language: e.target.value })}
                  className="input w-full text-sm"
                >
                  <option value="en">English</option>
                  <option value="am">Amharic (አማርኛ)</option>
                </select>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_cle_accredited}
                  onChange={(e) => setForm({ ...form, is_cle_accredited: e.target.checked })}
                  className="rounded text-brand-700 focus:ring-brand-500 w-4 h-4"
                />
                <span className="text-sm font-bold text-navy-900">
                  Accredited Continuing Legal Education (CLE) Course
                </span>
              </label>

              {form.is_cle_accredited && (
                <div className="pl-7 pt-1">
                  <label className="label text-xs">CLE Credit Hours</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="40"
                    value={form.cle_credit_hours}
                    onChange={(e) => setForm({ ...form, cle_credit_hours: Number(e.target.value) })}
                    className="input input-sm w-36"
                  />
                  <p className="text-[11px] text-ink-500 mt-1">
                    Certified hours awarded upon course graduation.
                  </p>
                </div>
              )}
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_free}
                  onChange={(e) => setForm({ ...form, is_free: e.target.checked })}
                  className="rounded text-brand-700 focus:ring-brand-500 w-4 h-4"
                />
                <span className="text-sm font-bold text-navy-900">Free Legal Literacy Course</span>
              </label>

              {!form.is_free && (
                <div className="pl-7 pt-1">
                  <label className="label text-xs">Tuition Fee (in ETB Santim / Minor Units)</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      min="0"
                      step="100"
                      placeholder="e.g. 50000 = 500 ETB"
                      value={form.price_minor}
                      onChange={(e) => setForm({ ...form, price_minor: Number(e.target.value) })}
                      className="input input-sm w-48"
                    />
                    <span className="text-xs font-bold text-navy-900">
                      = {(form.price_minor / 100).toLocaleString()} ETB
                    </span>
                  </div>
                  <p className="text-[11px] text-ink-500 mt-1">
                    Payouts flow through AddisPay with automated commission split to your wallet.
                  </p>
                </div>
              )}
            </div>

            <div>
              <label className="label">Cover Banner Image URL</label>
              <input
                type="url"
                placeholder="https://example.com/course-cover.jpg"
                value={form.cover_image_url}
                onChange={(e) => setForm({ ...form, cover_image_url: e.target.value })}
                className="input w-full text-sm"
              />
            </div>
          </div>

          <div className="card p-4 bg-slate-50 border border-slate-200 flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigate('/app/courses')}
              className="btn btn-secondary btn-sm"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="btn btn-primary flex items-center gap-2"
            >
              <Save size={16} />
              <span>{isSaving ? 'Saving...' : isNew ? 'Create Course & Continue' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      )}

      {/* ── MODAL: ADD MODULE ── */}
      {showAddModuleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl p-6 space-y-4 border border-slate-200">
            <h3 className="text-lg font-bold text-navy-900">Add Curriculum Module</h3>

            <form onSubmit={handleAddModuleSubmit} className="space-y-4">
              <div>
                <label className="label">Module Title (English) *</label>
                <input
                  type="text"
                  placeholder="e.g. Module 1: Dispute Resolution Procedures"
                  value={moduleTitle}
                  onChange={(e) => setModuleTitle(e.target.value)}
                  required
                  className="input w-full text-sm"
                />
              </div>

              <div>
                <label className="label">Module Title (Amharic)</label>
                <input
                  type="text"
                  placeholder="e.g. ምዕራፍ 1: የክርክር አፈታት ሥነ ሥርዓት"
                  value={moduleTitleAm}
                  onChange={(e) => setModuleTitleAm(e.target.value)}
                  className="input w-full text-sm"
                />
              </div>

              <div>
                <label className="label">Short Description</label>
                <textarea
                  rows={2}
                  placeholder="Brief overview of topics covered in this module..."
                  value={moduleDesc}
                  onChange={(e) => setModuleDesc(e.target.value)}
                  className="input w-full text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModuleModal(false)}
                  className="btn btn-secondary btn-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addModuleMutation.isPending}
                  className="btn btn-primary btn-sm"
                >
                  {addModuleMutation.isPending ? 'Adding...' : 'Add Module'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: ADD LESSON ── */}
      {activeModuleForLesson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl p-6 space-y-4 border border-slate-200 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-navy-900">Add New Lesson</h3>

            <form onSubmit={handleAddLessonSubmit} className="space-y-4">
              <div>
                <label className="label">Lesson Title *</label>
                <input
                  type="text"
                  placeholder="e.g. Analysis of Article 1723 - Form of Contracts"
                  value={lessonForm.title}
                  onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })}
                  required
                  className="input w-full text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Lesson Type</label>
                  <select
                    value={lessonForm.lesson_type}
                    onChange={(e) =>
                      setLessonForm({
                        ...lessonForm,
                        lesson_type: e.target.value,
                        content_url: '',
                      })
                    }
                    className="input w-full text-sm"
                  >
                    <option value="video">Video Stream</option>
                    <option value="text">Article / Text</option>
                    <option value="pdf">PDF / Proclamation Document</option>
                  </select>
                </div>

                <div>
                  <label className="label">Duration (Minutes)</label>
                  <input
                    type="number"
                    min="1"
                    value={lessonForm.duration_minutes}
                    onChange={(e) =>
                      setLessonForm({ ...lessonForm, duration_minutes: Number(e.target.value) })
                    }
                    className="input w-full text-sm"
                  />
                </div>
              </div>

              {lessonForm.lesson_type !== 'text' && (
                <div>
                  <label className="label">
                    {lessonForm.lesson_type === 'video'
                      ? 'Video Stream URL (YouTube, Vimeo, MP4)'
                      : 'PDF Resource URL'}
                  </label>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={lessonForm.content_url}
                    onChange={(e) =>
                      setLessonForm({ ...lessonForm, content_url: e.target.value })
                    }
                    className="input w-full text-sm"
                  />
                </div>
              )}

              <div>
                <label className="label">Lesson Guide / Notes (Markdown)</label>
                <textarea
                  rows={4}
                  placeholder="Detailed notes, legal definitions, statutory references..."
                  value={lessonForm.content}
                  onChange={(e) =>
                    setLessonForm({ ...lessonForm, content: e.target.value })
                  }
                  className="input w-full text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setActiveModuleForLesson(null)}
                  className="btn btn-secondary btn-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addLessonMutation.isPending}
                  className="btn btn-primary btn-sm"
                >
                  {addLessonMutation.isPending ? 'Saving Lesson...' : 'Save Lesson'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}