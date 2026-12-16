import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAddEpisode, usePublishPodcast, usePodcast } from '../../../hooks/queries/useMediaQuery';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { Textarea } from '../../../shared/components/ui/Textarea';
import { Spinner } from '../../../shared/components/ui/Spinner';
import { 
  ArrowLeft, Plus, CheckCircle, Mic2, 
  Clock, Music, PlayCircle 
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function PodcastManagePage() {
  const { id } = useParams(); 
  const navigate = useNavigate();

  const { data: existingData, isLoading: isLoadingExisting } = usePodcast(id);
  const addEpisode = useAddEpisode();
  const publishPodcast = usePublishPodcast();

  const [epForm, setEpForm] = useState({ title: '', audio_url: '', description: '', duration_seconds: 1800 });
  const [episodesList, setEpisodesList] = useState([]);
  const [podcast, setPodcast] = useState(null);
  const [isPublished, setIsPublished] = useState(false);

  useEffect(() => {
    if (existingData) {
      const p = existingData.podcast || existingData;
      setPodcast(p);
      setIsPublished(p.status === 'published');
      setEpisodesList(existingData.episodes || []);
    }
  }, [existingData]);

  const handleAddEpisode = (e) => {
    e.preventDefault();
    addEpisode.mutate({ id, body: epForm }, { 
      onSuccess: (newEp) => { 
        toast.success('Episode added successfully!'); 
        setEpisodesList(prev => [...prev, newEp]);
        setEpForm({ title: '', audio_url: '', description: '', duration_seconds: 1800 }); 
      } 
    });
  };

  const handlePublish = () => {
    publishPodcast.mutate(id, { 
      onSuccess: () => { 
        toast.success('Podcast Published!'); 
        setIsPublished(true);
      } 
    });
  };

  if (isLoadingExisting || !podcast) return <div className="flex justify-center py-20"><Spinner size={48} /></div>;

  return (
    <div className="max-w-6xl mx-auto pb-20 space-y-8">
      
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <Button variant="ghost" onClick={() => navigate('/app/media/studio')} className="text-slate-500 hover:text-navy-900">
          <ArrowLeft size={16} className="mr-2" /> Back to Studio
        </Button>
        
        {!isPublished ? (
          <Button 
            onClick={handlePublish} 
            disabled={publishPodcast.isPending || episodesList.length === 0} 
            className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-md w-full sm:w-auto"
          >
            <CheckCircle size={16} className="mr-2" /> Publish Podcast Now
          </Button>
        ) : (
          <div className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 font-bold text-sm">
            <CheckCircle size={16} /> Published & Live
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* LEFT COLUMN: Read-only Podcast Details */}
        <div className="lg:col-span-1">
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm sticky top-24">
            <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4">Podcast Profile</h2>
            
            <div className="w-full aspect-square rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 shadow-inner mb-6">
              {podcast.cover_image_url ? (
                <img src={podcast.cover_image_url} alt="Cover" className="w-full h-full object-cover" />
              ) : (
                <div className="flex flex-col items-center justify-center w-full h-full text-slate-400">
                  <Mic2 size={48} className="mb-2 opacity-50" />
                  <span className="text-xs font-medium uppercase tracking-wider">No Cover Image</span>
                </div>
              )}
            </div>
            
            <h3 className="font-extrabold text-2xl text-navy-900 leading-tight">{podcast.title}</h3>
            <div className="flex items-center gap-2 mt-3 mb-4">
              <span className="px-2.5 py-1 bg-brand-50 text-brand-700 text-[10px] font-bold rounded-full uppercase tracking-wider">
                {podcast.language === 'en' ? 'English' : 'Amharic'}
              </span>
              <span className="px-2.5 py-1 bg-slate-100 text-slate-600 text-[10px] font-bold rounded-full uppercase tracking-wider">
                {episodesList.length} Episodes
              </span>
            </div>
            <p className="text-sm text-slate-500 leading-relaxed whitespace-pre-wrap">{podcast.description}</p>
          </div>
        </div>

        {/* RIGHT COLUMN: Episode Management */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* ADD EPISODE FORM */}
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm relative overflow-hidden">
            <div className="absolute top-0 left-0 w-1.5 h-full bg-brand-500" />
            <h2 className="text-lg font-bold text-navy-900 mb-5 flex items-center gap-2">
              <Plus size={20} className="text-brand-700" /> Add New Episode
            </h2>
            
            <form onSubmit={handleAddEpisode} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="label text-xs font-bold text-slate-500 uppercase">Episode Title</label>
                  <Input value={epForm.title} onChange={e => setEpForm({...epForm, title: e.target.value})} required placeholder="e.g. Episode 1: Understanding Contracts" className="bg-slate-50 focus:bg-white" />
                </div>
                
                <div className="md:col-span-2">
                  <label className="label text-xs font-bold text-slate-500 uppercase">Audio URL (Direct MP3 Link)</label>
                  <div className="relative">
                    <Music className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <Input className="pl-9 bg-slate-50 focus:bg-white" value={epForm.audio_url} onChange={e => setEpForm({...epForm, audio_url: e.target.value})} required placeholder="https://.../ep1.mp3" />
                  </div>
                </div>

                <div>
                  <label className="label text-xs font-bold text-slate-500 uppercase">Duration (seconds)</label>
                  <div className="relative">
                    <Clock className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <Input type="number" className="pl-9 bg-slate-50 focus:bg-white" value={epForm.duration_seconds} onChange={e => setEpForm({...epForm, duration_seconds: Number(e.target.value)})} required />
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="label text-xs font-bold text-slate-500 uppercase">Short Description</label>
                  <Input className="bg-slate-50 focus:bg-white" value={epForm.description} onChange={e => setEpForm({...epForm, description: e.target.value})} required placeholder="Brief summary of the episode..." />
                </div>
              </div>
              
              <div className="pt-3 flex justify-end">
                <Button type="submit" variant="secondary" disabled={addEpisode.isPending} className="px-8 shadow-sm">
                  {addEpisode.isPending ? 'Saving...' : 'Save Episode'}
                </Button>
              </div>
            </form>
          </div>

          {/* EPISODE LIST */}
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-navy-900">Episode Library</h2>
              <span className="bg-slate-100 text-slate-600 text-xs font-bold px-2.5 py-1 rounded-md">{episodesList.length} Episodes</span>
            </div>

            <div className="space-y-3">
              {episodesList.length > 0 ? episodesList.map((ep, idx) => (
                <div key={ep._id || idx} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 hover:border-brand-300 transition-colors group">
                  
                  <div className="flex items-center gap-4 flex-1">
                    <div className="w-10 h-10 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-bold text-sm shrink-0 group-hover:bg-brand-500 group-hover:text-white transition-colors">
                      {ep.episode_number || (idx + 1)}
                    </div>
                    <div>
                      <h4 className="font-bold text-navy-900 text-sm line-clamp-1">{ep.title}</h4>
                      <p className="text-xs text-slate-500 mt-1 flex items-center gap-2">
                        <span className="flex items-center gap-1"><Clock size={12}/> {Math.floor((ep.duration_seconds || 0) / 60)} min</span>
                        <span>•</span>
                        <span className="line-clamp-1">{ep.description}</span>
                      </p>
                    </div>
                  </div>

                  <div className="w-full sm:w-64 shrink-0">
                    <audio controls src={ep.audio_url} className="w-full h-8" />
                  </div>
                </div>
              )) : (
                <div className="text-center py-10 text-slate-400 text-sm flex flex-col items-center">
                  <PlayCircle size={32} className="mb-2 text-slate-300" />
                  No episodes added yet. Use the form above to add your first episode.
                </div>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}