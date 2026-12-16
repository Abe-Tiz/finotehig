import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  useMediaItem, useAddBookmark, useRemoveBookmark, useMyBookmarks 
} from '../../../hooks/queries/useMediaQuery';
import { Spinner } from '../../../shared/components/ui/Spinner';
import { Button } from '../../../shared/components/ui/Button';
import { 
  ArrowLeft, Bookmark, Eye, Play, FileText, Clock, 
  Share2, Headphones, Calendar, CheckCircle
} from 'lucide-react';
import toast from 'react-hot-toast';

function getYouTubeEmbedUrl(url) {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  if (match && match[2].length === 11) {
    return `https://www.youtube.com/embed/${match[2]}?rel=0&modestbranding=1&autoplay=1&showinfo=0`;
  }
  return null;
}

export default function MediaDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: rawMedia, isLoading } = useMediaItem(id);
  
  const { data: bookmarks } = useMyBookmarks();
  const addBookmark = useAddBookmark();
  const removeBookmark = useRemoveBookmark();
  
  const [isPlaying, setIsPlaying] = useState(false);

  const media = rawMedia?.media || rawMedia; 

  if (isLoading || !media) return <div className="flex justify-center py-20"><Spinner size={48} /></div>;

  // ✅ FIX: Check for 'media_content'
  const isSaved = bookmarks?.some(b => String(b.media_id) === String(media._id) && b.media_type === 'media_content');

  const handleToggleBookmark = () => {
    // ✅ FIX: Send 'media_content'
    const payload = { media_type: 'media_content', media_id: String(media._id) };

    if (isSaved) {
      removeBookmark.mutate(payload, {
        onSuccess: () => toast.success('Removed from saved'),
        onError: () => toast.error('Failed to remove')
      });
    } else {
      addBookmark.mutate(payload, {
        onSuccess: () => toast.success('Saved to bookmarks!'),
        onError: () => toast.error('Failed to save')
      });
    }
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    toast.success('Link copied to clipboard!');
  };

  const wordCount = (media.description || '').split(/\s+/).length;
  const readTime = Math.ceil(wordCount / 200) || 1;

  return (
    <div className="max-w-7xl mx-auto pb-20">
      {/* Top Navigation */}
      <div className="flex justify-between items-center mb-6">
        <Button variant="ghost" onClick={() => navigate('/app/media')} className="text-slate-600 hover:text-navy-900">
          <ArrowLeft size={16} className="mr-2" /> Back to Media
        </Button>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={handleShare} className="rounded-full">
            <Share2 size={16} className="mr-2"/> Share
          </Button>
          
          <Button 
            variant={isSaved ? "primary" : "secondary"} 
            size="sm" 
            onClick={handleToggleBookmark} 
            disabled={addBookmark.isPending || removeBookmark.isPending}
            className={`rounded-full ${isSaved ? 'bg-emerald-500 hover:bg-emerald-600 border-none text-white' : 'bg-brand-500 hover:bg-brand-600 text-white'}`}
          >
            {isSaved ? <CheckCircle size={16} className="mr-2"/> : <Bookmark size={16} className="mr-2"/>}
            {isSaved ? 'Saved' : 'Save'}
          </Button>
        </div>
      </div>

      {/* VIDEO LAYOUT */}
      {media.content_type === 'video' && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="w-full aspect-video bg-black rounded-3xl overflow-hidden shadow-2xl relative group">
            {!isPlaying ? (
              <div 
                className="absolute inset-0 flex flex-col items-center justify-center cursor-pointer bg-slate-900 z-20"
                onClick={() => setIsPlaying(true)}
              >
                {media.thumbnail_url && (
                  <img src={media.thumbnail_url} alt="Thumbnail" className="absolute inset-0 w-full h-full object-cover opacity-40 blur-sm" />
                )}
                <div className="relative z-10 w-24 h-24 bg-brand-500 rounded-full flex items-center justify-center hover:scale-110 transition-transform shadow-[0_0_40px_rgba(249,115,22,0.6)]">
                  <Play size={40} className="text-white ml-2" fill="currentColor" />
                </div>
                <h2 className="relative z-10 mt-6 text-2xl font-bold text-white max-w-2xl text-center px-4">{media.title}</h2>
              </div>
            ) : (
              <div className="relative w-full h-full">
                {getYouTubeEmbedUrl(media.url) ? (
                  <>
                    <iframe
                      src={getYouTubeEmbedUrl(media.url)}
                      title={media.title}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                    <div className="absolute bottom-4 right-4 w-48 h-16 bg-black/80 cursor-default z-10" />
                  </>
                ) : (
                  <video controls autoPlay className="w-full h-full object-contain">
                    <source src={media.url} type="video/mp4" />
                  </video>
                )}
              </div>
            )}
          </div>

          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
            <h1 className="text-3xl font-extrabold text-navy-900 mb-4">{media.title}</h1>
            <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500 font-medium mb-6">
              <span className="flex items-center gap-1.5"><Eye size={18} /> {media.view_count || 0} views</span>
              <span className="flex items-center gap-1.5"><Calendar size={18} /> {new Date(media.created_at).toLocaleDateString()}</span>
              <span className="px-3 py-1 bg-brand-50 text-brand-700 text-xs font-bold rounded-full uppercase tracking-wider">Video Guide</span>
            </div>
            <div className="prose prose-slate max-w-none text-slate-700 leading-relaxed whitespace-pre-wrap">
              {media.description || 'No description provided.'}
            </div>
          </div>
        </div>
      )}

      {/* AUDIO LAYOUT */}
      {media.content_type === 'audio' && (
        <div className="relative rounded-3xl overflow-hidden shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="absolute inset-0">
            {media.thumbnail_url && (
              <img src={media.thumbnail_url} alt="bg" className="w-full h-full object-cover blur-3xl opacity-30 scale-110" />
            )}
            <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-xl" />
          </div>

          <div className="relative z-10 p-8 md:p-16 flex flex-col md:flex-row items-center gap-12">
            <div className="w-64 h-64 md:w-80 md:h-80 shrink-0 rounded-2xl overflow-hidden shadow-2xl border border-white/10 flex items-center justify-center bg-brand-900">
              {media.thumbnail_url ? (
                <img src={media.thumbnail_url} alt={media.title} className="w-full h-full object-cover" />
              ) : (
                <Headphones size={80} className="text-white/20" />
              )}
            </div>

            <div className="flex-1 text-center md:text-left text-white">
              <span className="text-xs font-bold uppercase tracking-widest text-brand-400 mb-2 block">Audio Recording</span>
              <h1 className="text-4xl md:text-5xl font-extrabold mb-6 leading-tight drop-shadow-lg">{media.title}</h1>
              
              <div className="flex items-center justify-center md:justify-start gap-4 text-sm font-medium text-slate-300 mb-8">
                <span className="flex items-center gap-1.5"><Eye size={16} /> {media.view_count || 0} listens</span>
                <span>•</span>
                <span>{new Date(media.created_at).toLocaleDateString()}</span>
              </div>

              <div className="bg-white/10 p-4 rounded-2xl backdrop-blur-md border border-white/20 shadow-lg">
                <audio controls src={media.url} className="w-full" />
              </div>

              <div className="mt-8 text-left bg-black/30 p-6 rounded-2xl backdrop-blur-sm border border-white/5">
                <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wider mb-2">Description</h3>
                <p className="text-slate-300 leading-relaxed text-sm whitespace-pre-wrap">
                  {media.description || 'No description provided.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ARTICLE LAYOUT */}
      {media.content_type === 'article' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
          {media.thumbnail_url && (
            <div className="w-full h-64 md:h-96 relative">
              <img src={media.thumbnail_url} alt={media.title} className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-white via-transparent to-transparent" />
            </div>
          )}

          <div className="max-w-3xl mx-auto px-6 py-12 md:py-16">
            <div className="text-center mb-12">
              <span className="text-xs font-bold uppercase tracking-widest text-brand-700 bg-brand-50 px-3 py-1 rounded-full mb-6 inline-block">
                Legal Article
              </span>
              <h1 className="text-4xl md:text-5xl font-extrabold text-navy-900 leading-tight mb-6">
                {media.title}
              </h1>
              
              <div className="flex items-center justify-center gap-4 text-sm text-slate-500 font-medium">
                <span className="flex items-center gap-1.5"><Clock size={16} /> {readTime} min read</span>
                <span className="flex items-center gap-1.5"><Eye size={16} /> {media.view_count || 0} views</span>
                <span className="flex items-center gap-1.5"><Calendar size={16} /> {new Date(media.created_at).toLocaleDateString()}</span>
              </div>
            </div>

            <div className="prose prose-lg prose-slate max-w-none prose-headings:font-bold prose-headings:text-navy-900 prose-a:text-brand-700">
              {media.description ? (
                media.description.split('\n').map((paragraph, idx) => (
                  <p key={idx} className="mb-6 leading-relaxed text-slate-700 text-[1.1rem]">
                    {paragraph}
                  </p>
                ))
              ) : (
                <p className="text-slate-400 italic">No content provided for this article.</p>
              )}
            </div>
            
            <div className="mt-16 pt-8 border-t border-slate-100 flex justify-between items-center text-sm text-slate-500">
               <p>Published on Catchy Finote-hig</p>
               <Button 
                 variant={isSaved ? "primary" : "secondary"} 
                 onClick={handleToggleBookmark}
                 disabled={addBookmark.isPending || removeBookmark.isPending}
                 className={isSaved ? 'bg-emerald-500 hover:bg-emerald-600 text-white border-none' : ''}
               >
                 {isSaved ? <CheckCircle size={16} className="mr-2" /> : <Bookmark size={16} className="mr-2" />}
                 {isSaved ? 'Saved' : 'Save Article'}
               </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}