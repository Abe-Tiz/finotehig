import { useState } from 'react';
import { useMyPlaylists, useCreatePlaylist } from '../../../hooks/queries/useMediaQuery';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { Spinner } from '../../../shared/components/ui/Spinner';
import { ListMusic, Plus } from 'lucide-react';
import toast from 'react-hot-toast';

export default function MyPlaylistsPage() {
  const { data: playlists, isLoading } = useMyPlaylists();
  const createPlaylist = useCreatePlaylist();
  const [newName, setNewName] = useState('');

  const handleCreate = (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    createPlaylist.mutate({ name: newName }, { onSuccess: () => { toast.success('Playlist created!'); setNewName(''); } });
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <h1 className="text-2xl font-bold text-navy-900 flex items-center gap-2"><ListMusic className="text-brand-700" /> My Playlists</h1>
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex gap-2">
        <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="New playlist name..." className="max-w-md" />
        <Button onClick={handleCreate} disabled={createPlaylist.isPending}><Plus size={16} className="mr-2"/> Create</Button>
      </div>
      {isLoading ? <div className="flex justify-center py-20"><Spinner size={40} /></div> : playlists?.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
          {playlists.map(p => (
            <div key={p._id} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="h-32 bg-brand-500 relative flex items-center justify-center"><ListMusic size={48} className="text-white/50" /></div>
              <div className="p-4"><h3 className="font-bold text-navy-900 truncate">{p.name}</h3><p className="text-xs text-slate-500 mt-1">{p.items?.length || 0} items</p></div>
            </div>
          ))}
        </div>
      ) : <div className="text-center py-20 text-slate-500 bg-slate-50 rounded-2xl border border-dashed">No playlists yet.</div>}
    </div>
  );
}