import { BookOpen, Eye, FileText, TrendingUp } from 'lucide-react';
import { useLegalStats } from '../../../../hooks/queries/useLegalDocumentsQuery';
import { Skeleton } from '../../../../shared/components/ui/Skeleton';
import { Card } from '../../../../shared/components/ui/Card';

export default function AdminLegalLibraryPage() {
  const { data: stats, isLoading } = useLegalStats();

  if (isLoading) return <Skeleton className="h-64 m-8" />;

  return (
    <div className="p-8 max-w-[1200px] mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Legal Library Analytics</h1>
      
      {/* KPI Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl border shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center"><FileText size={24} /></div>
          <div>
            <div className="text-xs font-bold text-slate-400 uppercase">Total Documents</div>
            <div className="text-2xl font-extrabold">{stats?.total_documents || 0}</div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl border shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center"><Eye size={24} /></div>
          <div>
            <div className="text-xs font-bold text-slate-400 uppercase">Total Reads</div>
            <div className="text-2xl font-extrabold">{stats?.total_views || 0}</div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl border shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-purple-50 text-purple-600 rounded-xl flex items-center justify-center"><TrendingUp size={24} /></div>
          <div>
            <div className="text-xs font-bold text-slate-400 uppercase">Top Category</div>
            <div className="text-lg font-bold truncate">
              {Object.keys(stats?.by_category || {})[0] || 'None'}
            </div>
          </div>
        </div>
      </div>

      {/* Breakdown Table */}
      <Card className="p-6">
        <h2 className="text-lg font-bold mb-4">Category Breakdown</h2>
        <table className="w-full text-left">
          <thead className="border-b text-xs uppercase text-slate-500">
            <tr>
              <th className="pb-3">Category</th>
              <th className="pb-3 text-right">Documents</th>
              <th className="pb-3 text-right">Total Views</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {Object.entries(stats?.by_category || {}).map(([cat, data]) => (
              <tr key={cat}>
                <td className="py-4 font-medium">{cat}</td>
                <td className="py-4 text-right">{data.count}</td>
                <td className="py-4 text-right">{data.views}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}