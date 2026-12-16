import { useParams, useNavigate } from 'react-router-dom';
import { 
  usePodcast, useAddBookmark, useRemoveBookmark, useMyBookmarks 
} from '../../../hooks/queries/useMediaQuery';
import { Spinner } from '../../../shared/components/ui/Spinner';
import { Button } from '../../../shared/components/ui/Button';
import { ArrowLeft, Clock, Headphones, Share2, Bookmark, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';

export default function PodcastDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: rawData, isLoading } = usePodcast(id);
  
  const { data: bookmarks } = useMyBookmarks();
  const addBookmark = useAddBookmark();
  const removeBookmark = useRemoveBookmark();

  if (isLoading || !rawData) return <div className="flex justify-center py-20"><Spinner size={48} /></div>;
  
  const podcast = rawData?.podcast || rawData;
  const episodes = rawData?.episodes || [];

  const isEpisodeSaved = (epId) => bookmarks?.some(b => String(b.media_id) === String(epId) && b.media_type === 'podcast_episode');

  const handleToggleEpisodeBookmark = (epId) => {
    const payload = { media_type: 'podcast_episode', media_id: String(epId) };

    if (isEpisodeSaved(epId)) {
      removeBookmark.mutate(payload, {
        onSuccess: () => toast.success('Episode removed from saved'),
        onError: () => toast.error('Failed to remove')
      });
    } else {
      addBookmark.mutate(payload, {
        onSuccess: () => toast.success('Episode saved!'),
        onError: () => toast.error('Failed to save')
      });
    }
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    toast.success('Podcast link copied!');
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-20">
      <Button variant="ghost" onClick={() => navigate('/app/media/podcasts')} className="mb-2 text-slate-500 hover:text-navy-900">
        <ArrowLeft size={16} className="mr-2"/> Back to Podcasts
      </Button>

      <div className="relative rounded-3xl overflow-hidden shadow-2xl bg-slate-900">
        <div className="absolute inset-0 opacity-30">
          {podcast.cover_image_url && (
            <img src={podcast.cover_image_url} className="w-full h-full object-cover blur-3xl scale-110" alt="bg" />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-slate-900 via-slate-900/80 to-transparent" />
        </div>

        <div className="relative z-10 p-8 md:p-12 flex flex-col md:flex-row gap-8 items-center md:items-end">
          <div className="w-48 h-48 md:w-64 md:h-64 rounded-2xl shadow-2xl overflow-hidden shrink-0 border border-white/10">
            {podcast.cover_image_url ? (
              <img src={podcast.cover_image_url} className="w-full h-full object-cover" alt="Cover" />
            ) : (
              <div className="w-full h-full bg-brand-500 flex items-center justify-center"><Headphones size={64} className="text-white/40" /></div>
            )}
          </div>

          <div className="flex-1 text-center md:text-left text-white">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-400 mb-2 block">Podcast Series</span>
            <h1 className="text-3xl md:text-5xl font-extrabold mb-4 leading-tight">{podcast.title}</h1>
            <p className="text-slate-300 max-w-2xl text-sm md:text-base mb-6 line-clamp-3">{podcast.description}</p>
            
            <div className="flex items-center justify-center md:justify-start gap-4">
              <span className="text-sm font-medium text-slate-400">{episodes.length} Episodes</span>
              <span className="text-slate-600">•</span>
              <Button variant="secondary" size="sm" onClick={handleShare} className="bg-white/10 hover:bg-white/20 border-none text-white">
                <Share2 size={16} className="mr-2" /> Share
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-4 max-w-4xl mx-auto mt-12">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <h2 className="text-2xl font-bold text-navy-900">All Episodes</h2>
        </div>

        {episodes.length > 0 ? episodes.map((ep, idx) => (
          <div key={ep?._id || idx} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow flex flex-col md:flex-row justify-between items-start md:items-center gap-6 group">
            
            <div className="flex gap-4 items-start flex-1">
              <div className="text-2xl font-black text-slate-300 w-8 mt-1 group-hover:text-brand-700 transition-colors">
                {ep.episode_number || (idx + 1)}
              </div>
              <div>
                <h3 className="font-bold text-navy-900 text-lg mb-1">{ep.title}</h3>
                <p className="text-sm text-slate-500 mb-3">{ep.description}</p>
                <div className="flex items-center gap-3 text-xs font-bold text-slate-400">
                  <span className="flex items-center gap-1"><Clock size={14}/> {Math.floor((ep.duration_seconds || 0) / 60)} min</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4 w-full md:w-auto">
              <div className="bg-slate-50 p-2 rounded-xl border border-slate-200 flex-1 md:flex-none">
                {ep.audio_url ? (
                  <audio controls src={ep.audio_url} className="w-full md:w-64 h-10" />
                ) : (
                  <div className="text-xs text-center py-2 text-slate-400 px-4">Audio unavailable</div>
                )}
              </div>

              <Button 
                variant={isEpisodeSaved(ep._id) ? "primary" : "secondary"}
                className={`w-full sm:w-auto ${isEpisodeSaved(ep._id) ? 'bg-emerald-500 hover:bg-emerald-600 text-white border-none' : ''}`}
                onClick={() => handleToggleEpisodeBookmark(ep._id)}
                disabled={addBookmark.isPending || removeBookmark.isPending}
              >
                {isEpisodeSaved(ep._id) ? <CheckCircle size={18} /> : <Bookmark size={18} />}
                <span className="ml-2 hidden sm:inline">{isEpisodeSaved(ep._id) ? 'Saved' : 'Save'}</span>
              </Button>
            </div>
          </div>
        )) : (
          <div className="text-center py-16 text-slate-500 bg-slate-50 rounded-2xl border border-dashed">
            No episodes uploaded yet.
          </div>
        )}
      </div>
    </div>
  );
}