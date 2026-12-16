import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCreatePodcast, usePublishPodcast } from '../../../hooks/queries/useMediaQuery';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { Textarea } from '../../../shared/components/ui/Textarea';
import { ArrowLeft, Mic2, Image as ImageIcon, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';

export default function PodcastCreatePage() {
  const navigate = useNavigate();
  const createPodcast = useCreatePodcast();
  const publishPodcast = usePublishPodcast();

  const [form, setForm] = useState({ 
    title: '', 
    description: '', 
    language: 'en', 
    cover_image_url: '' 
  });

  const handleCreate = (e) => {
    e.preventDefault();
    createPodcast.mutate(form, { 
      onSuccess: (data) => { 
        toast.success('Podcast Created! Now you can add episodes.'); 
        // ✅ Redirect to the manage page to add episodes
        navigate(`/app/media/podcasts/${data._id}/manage`); 
      } 
    });
  };

  return (
    <div className="max-w-3xl mx-auto pb-20 space-y-8">
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={() => navigate('/app/media/studio')} className="text-slate-500 hover:text-navy-900">
          <ArrowLeft size={16} className="mr-2" /> Back to Studio
        </Button>
      </div>

      <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm animate-in fade-in slide-in-from-bottom-4">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-brand-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Mic2 className="text-brand-700" size={32} />
          </div>
          <h1 className="text-2xl font-bold text-navy-900">Create New Podcast Series</h1>
          <p className="text-slate-500 mt-2">Set up your podcast profile. You can add episodes next.</p>
        </div>

        <form onSubmit={handleCreate} className="space-y-6">
          {/* Cover Art Preview */}
          <div className="w-full max-w-[240px] aspect-square mx-auto rounded-3xl overflow-hidden bg-slate-50 border-2 border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400 mb-6 relative group">
            {form.cover_image_url ? (
              <img src={form.cover_image_url} alt="Preview" className="w-full h-full object-cover absolute inset-0" onError={(e) => e.target.style.display = 'none'} />
            ) : (
              <>
                <ImageIcon size={40} className="mb-2" />
                <span className="text-xs font-bold uppercase tracking-wider">Cover Image Preview</span>
              </>
            )}
          </div>
          
          <div>
            <label className="label text-xs uppercase tracking-wider text-slate-500 font-bold mb-1.5 block">Cover Image URL</label>
            <Input value={form.cover_image_url} onChange={e => setForm({...form, cover_image_url: e.target.value})} placeholder="https://..." className="bg-slate-50" />
          </div>
          <div>
            <label className="label text-xs uppercase tracking-wider text-slate-500 font-bold mb-1.5 block">Podcast Title</label>
            <Input value={form.title} onChange={e => setForm({...form, title: e.target.value})} required className="bg-slate-50 text-lg font-medium" placeholder="e.g. Legal Briefs Weekly" />
          </div>
          <div>
            <label className="label text-xs uppercase tracking-wider text-slate-500 font-bold mb-1.5 block">Description</label>
            <Textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} required rows={4} className="bg-slate-50" placeholder="What is this podcast about?" />
          </div>

          <div className="pt-4 border-t border-slate-100">
            <Button type="submit" disabled={createPodcast.isPending} className="w-full bg-brand-500 hover:bg-brand-600 text-white h-12 text-base font-bold shadow-md">
              {createPodcast.isPending ? 'Creating...' : 'Create Podcast & Continue'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}