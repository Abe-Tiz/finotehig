import { useMyBookmarks, useRemoveBookmark } from '../../../hooks/queries/useMediaQuery';
import { Spinner } from '../../../shared/components/ui/Spinner';
import { Bookmark, Video, Mic2, FileText, Trash2, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';

export default function MyBookmarksPage() {
  const { data: bookmarks, isLoading } = useMyBookmarks();
  const removeBookmark = useRemoveBookmark();

  const handleRemove = (e, item) => {
    e.preventDefault(); 
    removeBookmark.mutate(
      { media_type: item.media_type, media_id: item.media_id },
      { onSuccess: () => toast.success('Removed from saved items') }
    );
  };

  const getLink = (item) => {
    if (item.media_type === 'podcast_episode') return `/app/media/podcasts`;
    return `/app/media/${item.media_id}`;
  };

  const getIcon = (item) => {
    if (item.media_type === 'podcast_episode') return <Mic2 size={24} className="text-brand-700" />;
    if (item.content_type === 'article') return <FileText size={24} className="text-amber-600" />;
    if (item.content_type === 'audio') return <Mic2 size={24} className="text-purple-600" />;
    return <Video size={24} className="text-blue-600" />;
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <header className="flex items-center gap-3 border-b border-slate-200 pb-4">
        <div className="w-12 h-12 rounded-2xl bg-brand-50 flex items-center justify-center">
          <Bookmark className="text-brand-700" size={24} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Saved Items</h1>
          <p className="text-sm text-ink-500">Your bookmarked videos, podcasts, and articles.</p>
        </div>
      </header>

      {isLoading ? (
        <div className="flex justify-center py-20"><Spinner size={48} /></div>
      ) : bookmarks?.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-in fade-in slide-in-from-bottom-4">
          {bookmarks.map((b) => (
            <Link 
              key={b._id} 
              to={getLink(b)} 
              className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all flex items-start gap-4 group relative"
            >
              <div className="w-16 h-16 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 overflow-hidden border border-slate-200">
                {b.thumbnail_url ? (
                  <img src={b.thumbnail_url} alt="Thumb" className="w-full h-full object-cover" />
                ) : (
                  getIcon(b)
                )}
              </div>

              <div className="flex-1 pr-8">
                {/* ✅ Print the raw media_type to verify it's 'media_content' */}
                <span className="text-[10px] font-bold uppercase tracking-wider text-brand-700 mb-1 block">
                  {b.media_type.replace('_', ' ')}
                </span>
                <h3 className="font-bold text-navy-900 leading-tight line-clamp-2 group-hover:text-brand-700 transition-colors">
                  {b.title || 'Saved Item'}
                </h3>
                <p className="text-xs text-slate-500 mt-2 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  View Content <ArrowRight size={12} />
                </p>
              </div>

              <button 
                onClick={(e) => handleRemove(e, b)}
                disabled={removeBookmark.isPending}
                className="absolute top-4 right-4 p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                title="Remove Bookmark"
              >
                <Trash2 size={18} />
              </button>
            </Link>
          ))}
        </div>
      ) : (
        <div className="text-center py-24 bg-slate-50 rounded-3xl border border-dashed border-slate-200">
          <Bookmark className="mx-auto text-slate-300 mb-4" size={48} />
          <h3 className="text-lg font-bold text-slate-700">No saved items yet</h3>
          <p className="text-slate-500 mt-1 max-w-md mx-auto">
            Click the "Save" button on any media or podcast episode to find it here.
          </p>
          <Link to="/app/media" className="inline-block mt-6 text-brand-700 font-bold hover:underline">
            Go to Media Hub →
          </Link>
        </div>
      )}
    </div>
  );
}