import { useState, useEffect, useRef } from 'react'; // ✅ Added useRef
import { useNavigate, useParams } from 'react-router-dom';
import { 
  useCreatePodcast, useUpdatePodcast, useAddEpisode, 
  usePublishPodcast, usePodcast 
} from '../../../hooks/queries/useMediaQuery';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { Textarea } from '../../../shared/components/ui/Textarea';
import { Spinner } from '../../../shared/components/ui/Spinner';
import { 
  ArrowLeft, Plus, CheckCircle, Image as ImageIcon, 
  Mic2, Clock, Music, PlayCircle, Save, Upload
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function PodcastEditorPage() {
  const { id } = useParams(); 
  const navigate = useNavigate();
  const isManaging = Boolean(id);

  // API Hooks
  const { data: existingData, isLoading: isLoadingExisting } = usePodcast(id);
  const createPodcast = useCreatePodcast();
  const updatePodcast = useUpdatePodcast();
  const addEpisode = useAddEpisode();
  const publishPodcast = usePublishPodcast();

  // ✅ Create a ref for the hidden file input
  const fileInputRef = useRef(null);

  const [podcastId, setPodcastId] = useState(id || null);
  const [form, setForm] = useState({ title: '', description: '', language: 'en', cover_image_url: '' });
  const [epForm, setEpForm] = useState({ title: '', audio_url: '', description: '', duration_seconds: 1800 });
  const [episodesList, setEpisodesList] = useState([]);
  const [isPublished, setIsPublished] = useState(false);

  // Populate data if editing
  useEffect(() => {
    if (isManaging && existingData) {
      const p = existingData.podcast || existingData;
      setForm({
        title: p.title || '',
        description: p.description || '',
        language: p.language || 'en',
        cover_image_url: p.cover_image_url || ''
      });
      setIsPublished(p.status === 'published');
      setEpisodesList(existingData.episodes || []);
    }
  }, [isManaging, existingData]);

  // ✅ Handle Image File Selection
  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Optional: Validate file type and size (e.g., max 5MB)
    if (!file.type.startsWith('image/')) {
      return toast.error('Please select an image file.');
    }

    /* 
      ========================================================
      🚀 PRODUCTION UPLOAD (Uncomment when you have an endpoint)
      ========================================================
      const formData = new FormData();
      formData.append('file', file);
      
      try {
        const response = await api.post('/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        // Assuming your backend returns { url: "https://..." }
        setForm({ ...form, cover_image_url: response.data.url });
        toast.success('Image uploaded!');
      } catch (error) {
        toast.error('Failed to upload image.');
      }
      ========================================================
    */

    // ✅ LOCAL PREVIEW FALLBACK (Base64)
    // This allows the image to show up immediately without a backend.
    const reader = new FileReader();
    reader.onloadend = () => {
      setForm({ ...form, cover_image_url: reader.result });
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    if (isManaging) {
      updatePodcast.mutate(
        { id: podcastId, body: form },
        {
          onSuccess: (updated) => {
            toast.success('Podcast Profile Updated!');
            navigate('/app/media/studio');
          },
          onError: (err) => {
            toast.error(err?.response?.data?.message || 'Update failed.');
          },
        }
      );
    } else {
      createPodcast.mutate(form, {
        onSuccess: (data) => {
          setPodcastId(data._id);
          toast.success('Podcast Profile Created! Now add episodes.');
          navigate(`/app/media/podcasts/${data._id}/edit`, { replace: true });
        },
        onError: (err) => {
          toast.error(err?.response?.data?.message || 'Create failed.');
        },
      });
    }
  };

  const handleAddEpisode = (e) => {
    e.preventDefault();
    addEpisode.mutate({ id: podcastId, body: epForm }, { 
      onSuccess: (newEp) => { 
        toast.success('Episode added successfully!'); 
        setEpisodesList(prev => [...prev, newEp]);
        setEpForm({ title: '', audio_url: '', description: '', duration_seconds: 1800 }); 
      } 
    });
  };

  const handlePublish = () => {
    publishPodcast.mutate(podcastId, { 
      onSuccess: () => { 
        toast.success('Podcast Published!'); 
        setIsPublished(true);
      } 
    });
  };

  if (isManaging && isLoadingExisting) return <div className="flex justify-center py-20"><Spinner size={48} /></div>;

  const isSaving = createPodcast.isPending || updatePodcast.isPending;

  return (
    <div className="max-w-6xl mx-auto pb-20 space-y-8">
      
      {/* Header Area */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <Button variant="ghost" onClick={() => navigate('/app/media/studio')} className="text-slate-500 hover:text-navy-900">
          <ArrowLeft size={16} className="mr-2" /> Back to Creator Studio
        </Button>
        
        {podcastId && (
          isPublished ? (
            <div className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 font-bold text-sm">
              <CheckCircle size={16} /> Published & Live
            </div>
          ) : (
            <Button 
              onClick={handlePublish} 
              disabled={publishPodcast.isPending || episodesList.length === 0} 
              className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-md w-full sm:w-auto"
            >
              <CheckCircle size={16} className="mr-2" /> Publish Podcast Now
            </Button>
          )
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* LEFT COLUMN: Podcast Details & Cover Art */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm sticky top-24">
            <h2 className="text-lg font-bold text-navy-900 mb-4">
              {isManaging ? 'Podcast Profile' : 'Create Podcast Profile'}
            </h2>
            
            <form onSubmit={handleSaveProfile} className="space-y-5">
              
              {/* ✅ UPDATED: Clickable Image Upload Area */}
              <div className="mb-4">
                <input 
                  type="file" 
                  accept="image/*" 
                  className="hidden" 
                  ref={fileInputRef}
                  onChange={handleImageUpload}
                />
                
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full aspect-square rounded-2xl overflow-hidden bg-slate-50 border-2 border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400 relative group cursor-pointer hover:bg-slate-100 hover:border-brand-500 transition-all"
                >
                  {form.cover_image_url ? (
                    <>
                      <img src={form.cover_image_url} alt="Preview" className="w-full h-full object-cover absolute inset-0" />
                      {/* Hover overlay to change image */}
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white transition-opacity">
                        <Upload size={24} className="mb-2" />
                        <span className="text-xs font-bold uppercase tracking-wider">Change Image</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <Upload size={32} className="mb-2 group-hover:text-brand-700 transition-colors" />
                      <span className="text-xs font-bold uppercase tracking-wider group-hover:text-brand-700 transition-colors">Click to Upload Cover</span>
                      <span className="text-[10px] text-slate-400 mt-1">PNG, JPG, or WEBP</span>
                    </>
                  )}
                </div>
              </div>
              
              <div>
                <label className="label text-xs uppercase tracking-wider text-slate-500 font-bold mb-1 block">Podcast Title</label>
                <Input value={form.title} onChange={e => setForm({...form, title: e.target.value})} required className="bg-slate-50" />
              </div>
              <div>
                <label className="label text-xs uppercase tracking-wider text-slate-500 font-bold mb-1 block">Description</label>
                <Textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} required rows={4} className="bg-slate-50" />
              </div>
              
              <Button type="submit" disabled={isSaving} className="w-full bg-brand-500 hover:bg-brand-600 text-white h-11">
                {isSaving ? 'Saving...' : isManaging ? (
                  <><Save size={16} className="mr-2" /> Save Changes</>
                ) : (
                  'Create Podcast Profile'
                )}
              </Button>

              

              
            </form>
          </div>
        </div>

        {/* RIGHT COLUMN: Episodes Management */}
        <div className="lg:col-span-2 space-y-6">
          {!podcastId ? (
            <div className="bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200 h-full flex flex-col items-center justify-center p-12 text-center min-h-[400px] animate-in fade-in">
              <Mic2 size={64} className="text-slate-300 mb-4" />
              <h3 className="text-xl font-bold text-slate-700 mb-2">Waiting for Podcast Details</h3>
              <p className="text-slate-500 max-w-sm">Fill out the podcast profile on the left and click "Create" to start building your episode list.</p>
            </div>
          ) : (
            <div className="space-y-6 animate-in slide-in-from-right-4 duration-500">
              
              {/* ADD EPISODE FORM */}
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm relative overflow-hidden">
                <div className="absolute top-0 left-0 w-1.5 h-full bg-brand-500" />
                <h2 className="text-lg font-bold text-navy-900 mb-5 flex items-center gap-2">
                  <Plus size={20} className="text-brand-700" /> Add New Episode
                </h2>
                
                <form onSubmit={handleAddEpisode} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <label className="label text-xs font-bold text-slate-500 uppercase">Episode Title</label>
                      <Input value={epForm.title} onChange={e => setEpForm({...epForm, title: e.target.value})} required placeholder="e.g. Episode 1: Understanding Contracts" className="bg-slate-50 focus:bg-white transition-colors" />
                    </div>
                    
                    <div className="md:col-span-2">
                      <label className="label text-xs font-bold text-slate-500 uppercase">Audio URL (Direct MP3 Link)</label>
                      <div className="relative">
                        <Music className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                        <Input className="pl-9 bg-slate-50 focus:bg-white transition-colors" value={epForm.audio_url} onChange={e => setEpForm({...epForm, audio_url: e.target.value})} required placeholder="https://.../ep1.mp3" />
                      </div>
                    </div>

                    <div>
                      <label className="label text-xs font-bold text-slate-500 uppercase">Duration (seconds)</label>
                      <div className="relative">
                        <Clock className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                        <Input type="number" className="pl-9 bg-slate-50 focus:bg-white transition-colors" value={epForm.duration_seconds} onChange={e => setEpForm({...epForm, duration_seconds: Number(e.target.value)})} required />
                      </div>
                    </div>

                    <div className="md:col-span-2">
                      <label className="label text-xs font-bold text-slate-500 uppercase">Short Description</label>
                      <Input className="bg-slate-50 focus:bg-white transition-colors" value={epForm.description} onChange={e => setEpForm({...epForm, description: e.target.value})} required placeholder="Brief summary of the episode..." />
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
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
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
          )}
        </div>
      </div>
    </div>
  );
}



// import { useState, useEffect } from 'react';
// import { useNavigate, useParams } from 'react-router-dom';
// import { 
//   useCreatePodcast, useUpdatePodcast, useAddEpisode, 
//   usePublishPodcast, usePodcast 
// } from '../../../hooks/queries/useMediaQuery';
// import { Button } from '../../../shared/components/ui/Button';
// import { Input } from '../../../shared/components/ui/Input';
// import { Textarea } from '../../../shared/components/ui/Textarea';
// import { Spinner } from '../../../shared/components/ui/Spinner';
// import { 
//   ArrowLeft, Plus, CheckCircle, Image as ImageIcon, 
//   Mic2, Clock, Music, PlayCircle, Save
// } from 'lucide-react';
// import toast from 'react-hot-toast';

// export default function PodcastEditorPage() {
//   const { id } = useParams(); 
//   const navigate = useNavigate();
//   const isManaging = Boolean(id);

//   // API Hooks
//   const { data: existingData, isLoading: isLoadingExisting } = usePodcast(id);
//   const createPodcast = useCreatePodcast();
//   const updatePodcast = useUpdatePodcast();
//   const addEpisode = useAddEpisode();
//   const publishPodcast = usePublishPodcast();

//   const [podcastId, setPodcastId] = useState(id || null);
//   const [form, setForm] = useState({ title: '', description: '', language: 'en', cover_image_url: '' });
//   const [epForm, setEpForm] = useState({ title: '', audio_url: '', description: '', duration_seconds: 1800 });
//   const [episodesList, setEpisodesList] = useState([]);
//   const [isPublished, setIsPublished] = useState(false);

//   // Populate data if editing
//   useEffect(() => {
//     if (isManaging && existingData) {
//       const p = existingData.podcast || existingData;
//       setForm({
//         title: p.title || '',
//         description: p.description || '',
//         language: p.language || 'en',
//         cover_image_url: p.cover_image_url || ''
//       });
//       setIsPublished(p.status === 'published');
//       setEpisodesList(existingData.episodes || []);
//     }
//   }, [isManaging, existingData]);

//   const handleSaveProfile = (e) => {
//     e.preventDefault();

//     console.groupCollapsed(`[PodcastEditor] ${isManaging ? 'UPDATE' : 'CREATE'} submit`);
//     console.log('podcastId:', podcastId);
//     console.log('form payload:', form);
//     console.log('isManaging:', isManaging);
//     console.groupEnd();

//     if (isManaging) {
//       updatePodcast.mutate(
//         { id: podcastId, body: form },
//         {
//           onSuccess: (updated) => {
//             console.groupCollapsed('[PodcastEditor] UPDATE success');
//             console.log('server response:', updated);
//             console.groupEnd();
            
//             toast.success('Podcast Profile Updated!');
            
//             // ✅ REDIRECT TO CREATOR STUDIO HERE
//             navigate('/app/media/studio');
//           },
//           onError: (err) => {
//             console.groupCollapsed('%c[PodcastEditor] UPDATE failed', 'color:#16314A;font-weight:bold');
//             console.error('message:', err?.message);
//             console.error('status:', err?.response?.status);
//             console.error('response.data:', err?.response?.data);
//             console.error('full error:', err);
//             console.groupEnd();

//             const serverMsg =
//               err?.response?.data?.message ||
//               err?.response?.data?.error ||
//               (typeof err?.response?.data === 'string' ? err.response.data : null) ||
//               err?.message ||
//               'Update failed.';
//             toast.error(`Update failed: ${serverMsg}`);
//           },
//         }
//       );
//     } else {
//       createPodcast.mutate(form, {
//         onSuccess: (data) => {
//           console.log('[PodcastEditor] CREATE success:', data);
//           setPodcastId(data._id);
//           toast.success('Podcast Profile Created! Now add episodes.');
//           navigate(`/app/media/podcasts/${data._id}/edit`, { replace: true });
//         },
//         onError: (err) => {
//           console.error('[PodcastEditor] CREATE failed:', err);
//           toast.error(err?.response?.data?.message || 'Create failed.');
//         },
//       });
//     }
//   };

//   const handleAddEpisode = (e) => {
//     e.preventDefault();
//     addEpisode.mutate({ id: podcastId, body: epForm }, { 
//       onSuccess: (newEp) => { 
//         toast.success('Episode added successfully!'); 
//         setEpisodesList(prev => [...prev, newEp]);
//         setEpForm({ title: '', audio_url: '', description: '', duration_seconds: 1800 }); 
//       } 
//     });
//   };

//   const handlePublish = () => {
//     publishPodcast.mutate(podcastId, { 
//       onSuccess: () => { 
//         toast.success('Podcast Published!'); 
//         setIsPublished(true);
//       } 
//     });
//   };

//   if (isManaging && isLoadingExisting) return <div className="flex justify-center py-20"><Spinner size={48} /></div>;

//   const isSaving = createPodcast.isPending || updatePodcast.isPending;

//   return (
//     <div className="max-w-6xl mx-auto pb-20 space-y-8">
      
//       {/* Header Area */}
//       <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
//         <Button variant="ghost" onClick={() => navigate('/app/media/studio')} className="text-slate-500 hover:text-navy-900">
//           <ArrowLeft size={16} className="mr-2" /> Back to Creator Studio
//         </Button>
        
//         {podcastId && (
//           isPublished ? (
//             <div className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 font-bold text-sm">
//               <CheckCircle size={16} /> Published & Live
//             </div>
//           ) : (
//             <Button 
//               onClick={handlePublish} 
//               disabled={publishPodcast.isPending || episodesList.length === 0} 
//               className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-md w-full sm:w-auto"
//             >
//               <CheckCircle size={16} className="mr-2" /> Publish Podcast Now
//             </Button>
//           )
//         )}
//       </div>

//       <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
//         {/* LEFT COLUMN: Podcast Details & Cover Art */}
//         <div className="lg:col-span-1 space-y-6">
//           <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm sticky top-24">
//             <h2 className="text-lg font-bold text-navy-900 mb-4">
//               {isManaging ? 'Podcast Profile' : 'Create Podcast Profile'}
//             </h2>
            
//             <form onSubmit={handleSaveProfile} className="space-y-5">
              
//               {/* Cover Art Preview / Upload */}
//               <div className="w-full aspect-square rounded-2xl overflow-hidden bg-slate-50 border-2 border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400 mb-4 relative group">
//                 {form.cover_image_url ? (
//                   <img src={form.cover_image_url} alt="Preview" className="w-full h-full object-cover absolute inset-0" onError={(e) => e.target.style.display = 'none'} />
//                 ) : (
//                   <>
//                     <ImageIcon size={32} className="mb-2" />
//                     <span className="text-xs font-bold uppercase tracking-wider">Cover Image Preview</span>
//                   </>
//                 )}
//               </div>
              
//               <div>
//                 <label className="label text-xs uppercase tracking-wider text-slate-500 font-bold mb-1 block">Cover Image URL</label>
//                 <Input value={form.cover_image_url} onChange={e => setForm({...form, cover_image_url: e.target.value})} placeholder="https://..." className="bg-slate-50" />
//               </div>
//               <div>
//                 <label className="label text-xs uppercase tracking-wider text-slate-500 font-bold mb-1 block">Podcast Title</label>
//                 <Input value={form.title} onChange={e => setForm({...form, title: e.target.value})} required className="bg-slate-50" />
//               </div>
//               <div>
//                 <label className="label text-xs uppercase tracking-wider text-slate-500 font-bold mb-1 block">Description</label>
//                 <Textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} required rows={4} className="bg-slate-50" />
//               </div>
              
//               <Button type="submit" disabled={isSaving} className="w-full bg-brand-500 hover:bg-brand-600 text-white h-11">
//                 {isSaving ? 'Saving...' : isManaging ? (
//                   <><Save size={16} className="mr-2" /> Save Changes</>
//                 ) : (
//                   'Create Podcast Profile'
//                 )}
//               </Button>
//             </form>
//           </div>
//         </div>

//         {/* RIGHT COLUMN: Episodes Management */}
//         <div className="lg:col-span-2 space-y-6">
//           {!podcastId ? (
//             <div className="bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200 h-full flex flex-col items-center justify-center p-12 text-center min-h-[400px] animate-in fade-in">
//               <Mic2 size={64} className="text-slate-300 mb-4" />
//               <h3 className="text-xl font-bold text-slate-700 mb-2">Waiting for Podcast Details</h3>
//               <p className="text-slate-500 max-w-sm">Fill out the podcast profile on the left and click "Create" to start building your episode list.</p>
//             </div>
//           ) : (
//             <div className="space-y-6 animate-in slide-in-from-right-4 duration-500">
              
//               {/* ADD EPISODE FORM */}
//               <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm relative overflow-hidden">
//                 <div className="absolute top-0 left-0 w-1.5 h-full bg-brand-500" />
//                 <h2 className="text-lg font-bold text-navy-900 mb-5 flex items-center gap-2">
//                   <Plus size={20} className="text-brand-700" /> Add New Episode
//                 </h2>
                
//                 <form onSubmit={handleAddEpisode} className="space-y-4">
//                   <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
//                     <div className="md:col-span-2">
//                       <label className="label text-xs font-bold text-slate-500 uppercase">Episode Title</label>
//                       <Input value={epForm.title} onChange={e => setEpForm({...epForm, title: e.target.value})} required placeholder="e.g. Episode 1: Understanding Contracts" className="bg-slate-50 focus:bg-white transition-colors" />
//                     </div>
                    
//                     <div className="md:col-span-2">
//                       <label className="label text-xs font-bold text-slate-500 uppercase">Audio URL (Direct MP3 Link)</label>
//                       <div className="relative">
//                         <Music className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
//                         <Input className="pl-9 bg-slate-50 focus:bg-white transition-colors" value={epForm.audio_url} onChange={e => setEpForm({...epForm, audio_url: e.target.value})} required placeholder="https://.../ep1.mp3" />
//                       </div>
//                     </div>

//                     <div>
//                       <label className="label text-xs font-bold text-slate-500 uppercase">Duration (seconds)</label>
//                       <div className="relative">
//                         <Clock className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
//                         <Input type="number" className="pl-9 bg-slate-50 focus:bg-white transition-colors" value={epForm.duration_seconds} onChange={e => setEpForm({...epForm, duration_seconds: Number(e.target.value)})} required />
//                       </div>
//                     </div>

//                     <div className="md:col-span-2">
//                       <label className="label text-xs font-bold text-slate-500 uppercase">Short Description</label>
//                       <Input className="bg-slate-50 focus:bg-white transition-colors" value={epForm.description} onChange={e => setEpForm({...epForm, description: e.target.value})} required placeholder="Brief summary of the episode..." />
//                     </div>
//                   </div>
                  
//                   <div className="pt-3 flex justify-end">
//                     <Button type="submit" variant="secondary" disabled={addEpisode.isPending} className="px-8 shadow-sm">
//                       {addEpisode.isPending ? 'Saving...' : 'Save Episode'}
//                     </Button>
//                   </div>
//                 </form>
//               </div>

//               {/* EPISODE LIST */}
//               <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
//                 <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
//                   <h2 className="text-lg font-bold text-navy-900">Episode Library</h2>
//                   <span className="bg-slate-100 text-slate-600 text-xs font-bold px-2.5 py-1 rounded-md">{episodesList.length} Episodes</span>
//                 </div>

//                 <div className="space-y-3">
//                   {episodesList.length > 0 ? episodesList.map((ep, idx) => (
//                     <div key={ep._id || idx} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 hover:border-brand-300 transition-colors group">
                      
//                       <div className="flex items-center gap-4 flex-1">
//                         <div className="w-10 h-10 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-bold text-sm shrink-0 group-hover:bg-brand-500 group-hover:text-white transition-colors">
//                           {ep.episode_number || (idx + 1)}
//                         </div>
//                         <div>
//                           <h4 className="font-bold text-navy-900 text-sm line-clamp-1">{ep.title}</h4>
//                           <p className="text-xs text-slate-500 mt-1 flex items-center gap-2">
//                             <span className="flex items-center gap-1"><Clock size={12}/> {Math.floor((ep.duration_seconds || 0) / 60)} min</span>
//                             <span>•</span>
//                             <span className="line-clamp-1">{ep.description}</span>
//                           </p>
//                         </div>
//                       </div>

//                       <div className="w-full sm:w-64 shrink-0">
//                         <audio controls src={ep.audio_url} className="w-full h-8" />
//                       </div>
//                     </div>
//                   )) : (
//                     <div className="text-center py-10 text-slate-400 text-sm flex flex-col items-center">
//                       <PlayCircle size={32} className="mb-2 text-slate-300" />
//                       No episodes added yet. Use the form above to add your first episode.
//                     </div>
//                   )}
//                 </div>
//               </div>

//             </div>
//           )}
//         </div>
//       </div>
//     </div>
//   );
// }