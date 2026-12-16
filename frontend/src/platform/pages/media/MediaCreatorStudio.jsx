import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMedia, usePodcasts, usePublishPodcast, usePublishMedia } from '../../../hooks/queries/useMediaQuery';
import { Button } from '../../../shared/components/ui/Button';
import { SmartTable } from '../../../shared/components/ui/SmartTable';
import { Spinner } from '../../../shared/components/ui/Spinner';
import { Plus, Video, Mic2, Edit, Eye, Image as ImageIcon, CheckCircle, FileText } from 'lucide-react';
import toast from 'react-hot-toast';

export default function MediaCreatorStudio() {
  const [activeTab, setActiveTab] = useState('podcasts'); // 'podcasts' | 'media'

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Creator Studio</h1>
          <p className="text-ink-500 mt-1">Manage your legal podcasts, videos, and articles.</p>
        </div>
        <div className="flex gap-2">
          {activeTab === 'media' && <Link to="/app/media/new"><Button className="bg-brand-500 text-white"><Plus size={16} className="mr-2"/> Create Content</Button></Link>}
          {activeTab === 'podcasts' && <Link to="/app/media/podcasts/new"><Button className="bg-brand-500 text-white"><Plus size={16} className="mr-2"/> Create Podcast</Button></Link>}
        </div>
      </header>

      <div className="flex border-b border-slate-200">
        {[
          { id: 'podcasts', label: 'My Podcasts', icon: Mic2 },
          { id: 'media', label: 'Videos & Articles', icon: Video },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-6 py-3 font-bold text-sm capitalize border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === tab.id ? 'border-brand-500 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <tab.icon size={16} /> {tab.label}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {activeTab === 'podcasts' && <MyPodcastsTable />}
        {activeTab === 'media' && <MyMediaTable />}
      </div>
    </div>
  );
}

function MyPodcastsTable() {
  const navigate = useNavigate();
  const { data: rawPodcasts, isLoading } = usePodcasts(); 
  const publishMutation = usePublishPodcast(); 
  const podcasts = Array.isArray(rawPodcasts) ? rawPodcasts : rawPodcasts?.items || [];

  const columns = [
    { key: 'title', label: 'Podcast Name', render: (title, row) => (
      <div className="flex items-center gap-3">
        {row.cover_image_url ? <img src={row.cover_image_url} className="w-10 h-10 rounded-md object-cover border" alt="Cover" /> : <div className="w-10 h-10 rounded-md bg-slate-100 flex items-center justify-center"><Mic2 size={16} className="text-slate-400" /></div>}
        <div><div className="font-bold text-navy-900 line-clamp-1">{title}</div><div className="text-xs text-slate-500 capitalize">{row.language}</div></div>
      </div>
    )},
    { key: 'status', label: 'Status', render: (status) => (
      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${status === 'published' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{status || 'draft'}</span>
    )},
    { key: 'created_at', label: 'Date Created', render: (date) => <span className="text-sm text-slate-600">{new Date(date).toLocaleDateString()}</span> }
  ];

  if (isLoading) return <div className="py-20 flex justify-center"><Spinner size={40} /></div>;

  return (
    <SmartTable columns={columns} data={podcasts} emptyStateIcon={Mic2} emptyStateTitle="No podcasts created yet"
      renderActions={(row) => (
        <>
          {row.status !== 'published' && (
            <Button variant="primary" size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => publishMutation.mutate(row._id, { onSuccess: () => toast.success('Published!') })} disabled={publishMutation.isPending}>
              <CheckCircle size={14} className="mr-1"/> Publish
            </Button>
          )}

          {/* Manage Episodes Button */}
          <Button variant="secondary" size="sm" onClick={() => navigate(`/app/media/podcasts/${row._id}/manage`)}>
            <Mic2 size={14} className="mr-1"/> Episodes
          </Button>

          {/* ✅ NEW: Edit Button */}
          <Button variant="ghost" size="sm" onClick={() => navigate(`/app/media/podcasts/${row._id}/edit`)} title="Edit Podcast">
            <Edit size={16} />
          </Button>

          <Button variant="ghost" size="sm" onClick={() => navigate(`/app/media/podcasts/${row._id}`)} title="Preview">
            <Eye size={16} />
          </Button>
        </>
      )}
    />
  );
}

function MyMediaTable() {
  const navigate = useNavigate();
  const { data: rawMedia, isLoading } = useMedia();
  const publishMutation = usePublishMedia();
  const mediaList = Array.isArray(rawMedia) ? rawMedia : rawMedia?.items || [];

  const columns = [
    { key: 'title', label: 'Title', render: (title, row) => (
      <div className="flex items-center gap-3">
        {row.thumbnail_url ? <img src={row.thumbnail_url} className="w-10 h-10 rounded-md object-cover border" alt="Thumb" /> : <div className="w-10 h-10 rounded-md bg-slate-100 flex items-center justify-center"><FileText size={16} className="text-slate-400" /></div>}
        <div><div className="font-bold text-navy-900 line-clamp-1">{title}</div><div className="text-xs text-slate-500 capitalize">{row.content_type}</div></div>
      </div>
    )},
    { key: 'status', label: 'Status', render: (status) => (
      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${status === 'published' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{status || 'draft'}</span>
    )},
    { key: 'view_count', label: 'Views', render: (views) => <span className="font-bold text-slate-700">{views || 0}</span> }
  ];

  if (isLoading) return <div className="py-20 flex justify-center"><Spinner size={40} /></div>;

  return (
    <SmartTable columns={columns} data={mediaList} emptyStateIcon={Video} emptyStateTitle="No media created yet"
      renderActions={(row) => (
        <>
          {row.status !== 'published' && (
            <Button variant="primary" size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => publishMutation.mutate(row._id, { onSuccess: () => toast.success('Published!') })} disabled={publishMutation.isPending}>
              <CheckCircle size={14} className="mr-1"/> Publish
            </Button>
          )}
          
          {/* ✅ NEW: Edit Button */}
          <Button variant="ghost" size="sm" onClick={() => navigate(`/app/media/${row._id}/edit`)} title="Edit Media">
            <Edit size={16} />
          </Button>

          <Button variant="ghost" size="sm" onClick={() => navigate(`/app/media/${row._id}`)} title="Preview">
            <Eye size={16} />
          </Button>
        </>
      )}
    />
  );
}