import { BookOpen, Eye, Download, Layers } from 'lucide-react';
import { useLegalStats } from '../../../../hooks/queries/useLegalDocumentsQuery';
import { Skeleton } from '../../../../shared/components/ui/Skeleton';

export default function AdminStatsPage() {
  const { data: stats, isLoading } = useLegalStats();

  if (isLoading) return <Skeleton className="h-64 m-8 rounded-2xl" />;

  return (
    <div className="max-w-[1200px] mx-auto p-8 space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Legal Library Analytics</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-6 rounded-2xl border shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center"><BookOpen size={24} /></div>
          <div>
            <div className="text-xs font-bold text-slate-400 uppercase">Documents</div>
            <div className="text-2xl font-extrabold text-slate-900">{stats?.total_documents || 0}</div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl border shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-purple-50 text-purple-600 rounded-xl flex items-center justify-center"><Layers size={24} /></div>
          <div>
            <div className="text-xs font-bold text-slate-400 uppercase">Categories</div>
            <div className="text-2xl font-extrabold text-slate-900">{stats?.total_categories || 0}</div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl border shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center"><Eye size={24} /></div>
          <div>
            <div className="text-xs font-bold text-slate-400 uppercase">Total Reads</div>
            <div className="text-2xl font-extrabold text-slate-900">{stats?.total_views || 0}</div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl border shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center"><Download size={24} /></div>
          <div>
            <div className="text-xs font-bold text-slate-400 uppercase">Downloads</div>
            <div className="text-2xl font-extrabold text-slate-900">{stats?.total_downloads || 0}</div>
          </div>
        </div>
      </div>
    </div>
  );
}