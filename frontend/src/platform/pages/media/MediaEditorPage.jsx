import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useCreateMedia, useMediaItem, useUpdateMedia } from '../../../hooks/queries/useMediaQuery';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { Textarea } from '../../../shared/components/ui/Textarea';
import { Spinner } from '../../../shared/components/ui/Spinner';
import { ArrowLeft, Upload, Image as ImageIcon, Video, Link as LinkIcon, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';

export default function MediaEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEditing = Boolean(id);

  // Refs for hidden file inputs
  const thumbnailInputRef = useRef(null);
  const mediaFileInputRef = useRef(null);

  // Hooks
  const { data: existingMedia, isLoading: isLoadingMedia } = useMediaItem(id);
  const createMedia = useCreateMedia();
  const updateMedia = useUpdateMedia();

  // State
  const [form, setForm] = useState({ 
    title: '', 
    description: '', 
    content_type: 'video', 
    url: '', 
    thumbnail_url: '', 
    tags: '' 
  });

  // ✅ State to toggle between URL and Local File
  const [mediaSourceType, setMediaSourceType] = useState('link'); // 'link' | 'file'

  // Populate form if editing
  useEffect(() => {
    if (isEditing && existingMedia) {
      setForm({
        title: existingMedia.title || '',
        description: existingMedia.description || '',
        content_type: existingMedia.content_type || 'video',
        url: existingMedia.url || '',
        thumbnail_url: existingMedia.thumbnail_url || '',
        tags: Array.isArray(existingMedia.tags) ? existingMedia.tags.join(', ') : (existingMedia.tags || '')
      });

      // If the existing URL is a Base64 string, switch the toggle to 'file'
      if (existingMedia.url && existingMedia.url.startsWith('data:')) {
        setMediaSourceType('file');
      }
    }
  }, [isEditing, existingMedia]);

  // ✅ Handle Thumbnail Upload (Max 2MB)
  const handleThumbnailUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) return toast.error('Please select an image file.');
    if (file.size > 2 * 1024 * 1024) return toast.error('Thumbnail must be smaller than 2MB.');

    const reader = new FileReader();
    reader.onloadend = () => setForm({ ...form, thumbnail_url: reader.result });
    reader.readAsDataURL(file);
  };

  // ✅ Handle Video/Audio File Upload (Max 5MB warning)
  const handleMediaFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Strict 5MB limit for Base64 to protect MongoDB (16MB limit)
    const MAX_SIZE_MB = 5;
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      return toast.error(`File is too large. Please keep it under ${MAX_SIZE_MB}MB for database storage.`);
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setForm({ ...form, url: reader.result });
      toast.success('File loaded successfully!');
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    const payload = { 
      ...form, 
      tags: form.tags.split(',').map(t => t.trim()).filter(Boolean) 
    };

    if (isEditing) {
      updateMedia.mutate({ id, body: payload }, {
        onSuccess: () => {
          toast.success('Content Updated!');
          navigate('/app/media/studio');
        },
        onError: (err) => toast.error(err?.response?.data?.message || 'Update failed.')
      });
    } else {
      createMedia.mutate(payload, {
        onSuccess: () => {
          toast.success('Created!');
          navigate('/app/media/studio');
        },
        onError: (err) => toast.error(err?.response?.data?.message || 'Create failed.')
      });
    }
  };

  if (isEditing && isLoadingMedia) return <div className="flex justify-center py-20"><Spinner size={48} /></div>;

  const isSaving = createMedia.isPending || updateMedia.isPending;

  return (
    <div className="max-w-3xl mx-auto pb-10">
      
      {/* HEADER WITH BACK BUTTON */}
      <div className="flex items-center gap-4 mb-6">
        <Link to="/app/media/studio">
          <Button variant="ghost" className="text-slate-500 hover:text-navy-900 px-2">
            <ArrowLeft size={20} />
          </Button>
        </Link>
        <h1 className="text-2xl font-bold text-navy-900">
          {isEditing ? 'Edit Media / Article' : 'Create Media / Article'}
        </h1>
      </div>
      
      <form onSubmit={handleSubmit} className="space-y-6 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        
        {/* THUMBNAIL UPLOAD */}
        <div>
          <label className="label text-sm font-bold text-slate-700 mb-2 block">Thumbnail Image</label>
          <input type="file" accept="image/*" className="hidden" ref={thumbnailInputRef} onChange={handleThumbnailUpload} />
          
          <div 
            onClick={() => thumbnailInputRef.current?.click()}
            className="w-full aspect-video rounded-2xl overflow-hidden bg-slate-50 border-2 border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400 relative group cursor-pointer hover:bg-slate-100 hover:border-brand-500 transition-all"
          >
            {form.thumbnail_url ? (
              <>
                <img src={form.thumbnail_url} alt="Thumbnail Preview" className="w-full h-full object-cover absolute inset-0" />
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white transition-opacity">
                  <Upload size={24} className="mb-2" />
                  <span className="text-xs font-bold uppercase tracking-wider">Change Thumbnail</span>
                </div>
              </>
            ) : (
              <>
                <ImageIcon size={32} className="mb-2 group-hover:text-brand-700 transition-colors" />
                <span className="text-xs font-bold uppercase tracking-wider group-hover:text-brand-700 transition-colors">Click to Upload Thumbnail</span>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label text-sm font-bold text-slate-700">Content Type</label>
            <select 
              className="w-full h-10 rounded-md border px-3 mt-1 bg-slate-50 focus:bg-white" 
              value={form.content_type} 
              onChange={e => setForm({...form, content_type: e.target.value})}
            >
              <option value="video">Video Guide</option>
              <option value="audio">Audio Clip</option>
              <option value="article">Written Article</option>
            </select>
          </div>

          <div>
            <label className="label text-sm font-bold text-slate-700">Title</label>
            <Input className="mt-1 bg-slate-50 focus:bg-white" value={form.title} onChange={e => setForm({...form, title: e.target.value})} required />
          </div>
        </div>

        <div>
          <label className="label text-sm font-bold text-slate-700">Description / Body</label>
          <Textarea className="mt-1 bg-slate-50 focus:bg-white" value={form.description} onChange={e => setForm({...form, description: e.target.value})} rows={4} required />
        </div>

        {/* ✅ MEDIA SOURCE TOGGLE (URL vs FILE) */}
        {form.content_type !== 'article' && (
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
            <div className="flex items-center justify-between mb-4">
              <label className="label text-sm font-bold text-slate-700">Media Source</label>
              <div className="flex bg-slate-200 p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => { setMediaSourceType('link'); setForm({...form, url: ''}); }}
                  className={`px-4 py-1.5 text-xs font-bold rounded-md flex items-center gap-2 transition-all ${mediaSourceType === 'link' ? 'bg-white shadow-sm text-navy-900' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  <LinkIcon size={14} /> Paste Link
                </button>
                <button
                  type="button"
                  onClick={() => { setMediaSourceType('file'); setForm({...form, url: ''}); }}
                  className={`px-4 py-1.5 text-xs font-bold rounded-md flex items-center gap-2 transition-all ${mediaSourceType === 'file' ? 'bg-white shadow-sm text-navy-900' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  <Upload size={14} /> Upload File
                </button>
              </div>
            </div>

            {/* URL INPUT */}
            {mediaSourceType === 'link' && (
              <div>
                <Input 
                  className="bg-white"
                  value={form.url} 
                  onChange={e => setForm({...form, url: e.target.value})} 
                  placeholder={form.content_type === 'video' ? "https://youtube.com/watch?v=..." : "https://.../audio.mp3"} 
                />
              </div>
            )}

            {/* FILE UPLOAD */}
            {mediaSourceType === 'file' && (
              <div>
                <input 
                  type="file" 
                  accept={form.content_type === 'video' ? "video/*" : "audio/*"} 
                  className="hidden" 
                  ref={mediaFileInputRef} 
                  onChange={handleMediaFileUpload} 
                />
                <div 
                  onClick={() => mediaFileInputRef.current?.click()}
                  className="w-full h-24 rounded-xl bg-white border-2 border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400 cursor-pointer hover:bg-slate-50 hover:border-brand-500 transition-all"
                >
                  {form.url ? (
                    <div className="text-emerald-600 flex flex-col items-center">
                      <Video size={24} className="mb-1" />
                      <span className="text-xs font-bold">File uploaded successfully!</span>
                      <span className="text-[10px] text-slate-400 mt-1">Click to replace</span>
                    </div>
                  ) : (
                    <>
                      <Video size={24} className="mb-1" />
                      <span className="text-xs font-bold uppercase">Select {form.content_type} file from device</span>
                    </>
                  )}
                </div>
                <div className="flex items-start gap-2 mt-2 text-amber-600">
                  <AlertCircle size={14} className="mt-0.5 shrink-0" />
                  <p className="text-[10px]">Max 5MB. Storing large files in the database can impact performance. For production, use a cloud storage link.</p>
                </div>
              </div>
            )}
          </div>
        )}

        <div>
          <label className="label text-sm font-bold text-slate-700">Tags (Comma separated)</label>
          <Input className="mt-1 bg-slate-50 focus:bg-white" value={form.tags} onChange={e => setForm({...form, tags: e.target.value})} placeholder="e.g. contract, family law, tips" />
        </div>

        <div className="pt-4 flex gap-3 border-t border-slate-100">
          <Button type="button" variant="ghost" onClick={() => navigate('/app/media/studio')}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSaving} className="bg-brand-500 hover:bg-brand-600 text-white px-8">
            {isSaving ? 'Saving...' : isEditing ? 'Save Changes' : 'Save Content'}
          </Button>
        </div>
      </form>
    </div>
  );
}











// import { useState, useEffect } from 'react';
// import { useNavigate, useParams, Link } from 'react-router-dom';
// import { useCreateMedia, useMediaItem, useUpdateMedia } from '../../../hooks/queries/useMediaQuery';
// import { Button } from '../../../shared/components/ui/Button';
// import { Input } from '../../../shared/components/ui/Input';
// import { Textarea } from '../../../shared/components/ui/Textarea';
// import { Spinner } from '../../../shared/components/ui/Spinner';
// import { ArrowLeft } from 'lucide-react'; // ✅ Imported Back icon
// import toast from 'react-hot-toast';

// export default function MediaEditorPage() {
//   const { id } = useParams();
//   const navigate = useNavigate();
//   const isEditing = Boolean(id);

//   // Hooks
//   const { data: existingMedia, isLoading: isLoadingMedia, error: mediaError } = useMediaItem(id);
//   const createMedia = useCreateMedia();
//   const updateMedia = useUpdateMedia();

//   const [form, setForm] = useState({ 
//     title: '', description: '', content_type: 'video', url: '', thumbnail_url: '', tags: '' 
//   });

//   // ✅ Debug: Log when data loads
//   useEffect(() => {
//     console.groupCollapsed(`[MediaEditor] Mode: ${isEditing ? 'EDIT' : 'CREATE'}`);
//     console.log('URL ID:', id);
//     if (isEditing) {
//       console.log('Fetched existing media:', existingMedia);
//       console.log('Fetch error:', mediaError);
//     }
//     console.groupEnd();

//     if (isEditing && existingMedia) {
//       setForm({
//         title: existingMedia.title || '',
//         description: existingMedia.description || '',
//         content_type: existingMedia.content_type || 'video',
//         url: existingMedia.url || '',
//         thumbnail_url: existingMedia.thumbnail_url || '',
//         tags: Array.isArray(existingMedia.tags) ? existingMedia.tags.join(', ') : (existingMedia.tags || '')
//       });
//     }
//   }, [isEditing, existingMedia, id, mediaError]);

//   const handleSubmit = (e) => {
//     e.preventDefault();
    
//     const payload = { 
//       ...form, 
//       tags: form.tags.split(',').map(t => t.trim()).filter(Boolean) 
//     };

//     console.log(`[MediaEditor] Submitting ${isEditing ? 'UPDATE' : 'CREATE'} with payload:`, payload);

//     if (isEditing) {
//       updateMedia.mutate({ id, body: payload }, {
//         onSuccess: (data) => {
//           console.log('[MediaEditor] Update Success! Server returned:', data);
//           toast.success('Content Updated!');
//           navigate('/app/media/studio');
//         },
//         onError: (err) => {
//           console.error('[MediaEditor] Update Failed:', err?.response?.data || err.message);
//           toast.error('Update failed. Check console.');
//         }
//       });
//     } else {
//       createMedia.mutate(payload, {
//         onSuccess: (data) => {
//           console.log('[MediaEditor] Create Success! Server returned:', data);
//           toast.success('Created!');
//           navigate('/app/media/studio');
//         },
//         onError: (err) => {
//           console.error('[MediaEditor] Create Failed:', err?.response?.data || err.message);
//           toast.error('Create failed.');
//         }
//       });
//     }
//   };

//   if (isEditing && isLoadingMedia) {
//     return <div className="flex justify-center py-20"><Spinner size={48} /></div>;
//   }

//   const isSaving = createMedia.isPending || updateMedia.isPending;

//   return (
//     <div className="max-w-3xl mx-auto pb-10">
//       {/* ✅ HEADER WITH BACK BUTTON */}
//       <div className="flex items-center gap-4 mb-6">
//         <Link to="/app/media/studio">
//           <Button variant="ghost" className="text-slate-500 hover:text-navy-900 px-2">
//             <ArrowLeft size={20} />
//           </Button>
//         </Link>
//         <h1 className="text-2xl font-bold text-navy-900">
//           {isEditing ? 'Edit Media / Article' : 'Create Media / Article'}
//         </h1>
//       </div>
      
//       <form onSubmit={handleSubmit} className="space-y-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
//         <div>
//           <label className="label text-sm font-bold text-slate-700">Content Type</label>
//           <select 
//             className="w-full h-10 rounded-md border px-3 mt-1 bg-slate-50 focus:bg-white" 
//             value={form.content_type} 
//             onChange={e => setForm({...form, content_type: e.target.value})}
//           >
//             <option value="video">Video Guide</option>
//             <option value="audio">Audio Clip</option>
//             <option value="article">Written Article</option>
//           </select>
//         </div>

//         <div>
//           <label className="label text-sm font-bold text-slate-700">Title</label>
//           <Input 
//             className="mt-1 bg-slate-50 focus:bg-white"
//             value={form.title} 
//             onChange={e => setForm({...form, title: e.target.value})} 
//             required 
//           />
//         </div>

//         <div>
//           <label className="label text-sm font-bold text-slate-700">Description / Body</label>
//           <Textarea 
//             className="mt-1 bg-slate-50 focus:bg-white"
//             value={form.description} 
//             onChange={e => setForm({...form, description: e.target.value})} 
//             rows={5} 
//             required 
//           />
//         </div>

//         <div>
//           <label className="label text-sm font-bold text-slate-700">Media URL (or leave blank for Articles)</label>
//           <Input 
//             className="mt-1 bg-slate-50 focus:bg-white"
//             value={form.url} 
//             onChange={e => setForm({...form, url: e.target.value})} 
//             placeholder="https://..." 
//           />
//         </div>

//         <div>
//           <label className="label text-sm font-bold text-slate-700">Thumbnail URL (Optional)</label>
//           <Input 
//             className="mt-1 bg-slate-50 focus:bg-white"
//             value={form.thumbnail_url} 
//             onChange={e => setForm({...form, thumbnail_url: e.target.value})} 
//             placeholder="https://..."
//           />
//         </div>

//         <div>
//           <label className="label text-sm font-bold text-slate-700">Tags (Comma separated)</label>
//           <Input 
//             className="mt-1 bg-slate-50 focus:bg-white"
//             value={form.tags} 
//             onChange={e => setForm({...form, tags: e.target.value})} 
//             placeholder="e.g. contract, family law, tips"
//           />
//         </div>

//         <div className="pt-4 flex gap-3">
//           <Button type="button" variant="ghost" onClick={() => navigate('/app/media/studio')}>
//             Cancel
//           </Button>
//           <Button type="submit" disabled={isSaving} className="bg-brand-500 hover:bg-brand-600 text-white">
//             {isSaving ? 'Saving...' : isEditing ? 'Save Changes' : 'Save Content'}
//           </Button>
//         </div>
//       </form>
//     </div>
//   );
// }