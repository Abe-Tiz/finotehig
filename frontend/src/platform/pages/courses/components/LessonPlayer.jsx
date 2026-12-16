import { useState } from 'react';
import {
  CheckCircle,
  FileText,
  Video,
  Download,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  ExternalLink,
  MessageSquare,
  AlertCircle
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';

export function LessonPlayer({
  lesson,
  courseId,
  isCompleted = false,
  onMarkComplete,
  isCompleting = false,
  onPrevious,
  onNext,
  hasPrevious = false,
  hasNext = false,
  onAskAI
}) {
  if (!lesson) {
    return (
      <div className="card card-body flex flex-col items-center justify-center p-12 text-center text-ink-500">
        <FileText size={48} className="text-slate-300 mb-3" />
        <h3 className="font-semibold text-navy-900">Select a lesson to begin</h3>
        <p className="text-sm mt-1">Choose a topic from the curriculum sidebar on the right.</p>
      </div>
    );
  }

  const renderContent = () => {
    switch (lesson.lesson_type) {
      case 'video':
        return (
          <div className="space-y-4">
            {lesson.video_url ? (
              <div className="aspect-video w-full rounded-xl overflow-hidden bg-black shadow-lg">
                {lesson.video_url.includes('youtube.com') || lesson.video_url.includes('youtu.be') ? (
                  <iframe
                    src={lesson.video_url.replace('watch?v=', 'embed/')}
                    title={lesson.title}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <video
                    src={lesson.video_url}
                    controls
                    className="w-full h-full object-contain"
                  >
                    Your browser does not support HTML5 video.
                  </video>
                )}
              </div>
            ) : (
              <div className="p-8 rounded-xl bg-slate-100 flex flex-col items-center justify-center text-center text-ink-500">
                <Video size={36} className="text-slate-400 mb-2" />
                <p className="text-sm">No video stream attached to this lesson.</p>
              </div>
            )}

            {lesson.content && (
              <div className="prose max-w-none text-ink-800 text-sm leading-relaxed p-4 bg-slate-50 rounded-lg border border-slate-200">
                <ReactMarkdown>{lesson.content}</ReactMarkdown>
              </div>
            )}
          </div>
        );

      case 'pdf':
        return (
          <div className="space-y-4">
            <div className="p-8 rounded-xl bg-slate-50 border border-slate-200 flex flex-col items-center text-center">
              <FileText size={48} className="text-brand-700 mb-3" />
              <h4 className="font-bold text-navy-900 text-base">{lesson.title}</h4>
              <p className="text-xs text-ink-500 mt-1 max-w-md">
                This lesson consists of a downloadable legal resource, proclamation excerpt, or reference PDF.
              </p>
              {lesson.pdf_url && (
                <a
                  href={lesson.pdf_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary mt-4 flex items-center gap-2"
                >
                  <Download size={16} /> Download / Open PDF
                </a>
              )}
            </div>
            {lesson.content && (
              <div className="prose max-w-none text-ink-800 text-sm leading-relaxed p-4 bg-white rounded-lg border border-slate-200">
                <ReactMarkdown>{lesson.content}</ReactMarkdown>
              </div>
            )}
          </div>
        );

      case 'text':
      default:
        return (
          <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm space-y-4">
            <div className="prose max-w-none text-ink-800 leading-relaxed">
              <ReactMarkdown>{lesson.content || 'No text content available for this lesson.'}</ReactMarkdown>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Lesson Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 text-xs text-ink-500 uppercase tracking-wider font-semibold">
            <span className="capitalize">{lesson.lesson_type || 'Article'}</span>
            {lesson.duration_minutes && <span>• {lesson.duration_minutes} mins</span>}
          </div>
          <h2 className="text-xl font-bold text-navy-900 mt-1">{lesson.title}</h2>
          {lesson.title_am && <p className="text-xs text-ink-500 mt-0.5">{lesson.title_am}</p>}
        </div>

        <div className="flex items-center gap-2">
          {onAskAI && (
            <button
              type="button"
              onClick={onAskAI}
              className="btn btn-sm btn-secondary flex items-center gap-1.5 text-brand-700 bg-brand-50 hover:bg-brand-100 border-brand-200"
              title="Ask AI questions about this lesson"
            >
              <Sparkles size={14} className="text-brand-700" />
              <span>Ask AI Tutor</span>
            </button>
          )}

          <button
            type="button"
            onClick={onMarkComplete}
            disabled={isCompleting || isCompleted}
            className={`btn btn-sm flex items-center gap-1.5 transition-all ${
              isCompleted
                ? 'bg-emerald-50 text-emerald-700 border-emerald-300 cursor-default'
                : 'btn-primary'
            }`}
          >
            <CheckCircle size={15} className={isCompleted ? 'text-emerald-600' : 'text-white'} />
            <span>{isCompleted ? 'Completed ✓' : isCompleting ? 'Saving...' : 'Mark as Complete'}</span>
          </button>
        </div>
      </div>

      {/* Main Body */}
      {renderContent()}

      {/* Lesson Footer Navigation */}
      <div className="flex items-center justify-between pt-6 border-t border-slate-200">
        <button
          type="button"
          onClick={onPrevious}
          disabled={!hasPrevious}
          className="btn btn-secondary btn-sm flex items-center gap-1 disabled:opacity-40"
        >
          <ChevronLeft size={16} /> Previous Lesson
        </button>

        <button
          type="button"
          onClick={onNext}
          disabled={!hasNext}
          className="btn btn-secondary btn-sm flex items-center gap-1 disabled:opacity-40"
        >
          Next Lesson <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
