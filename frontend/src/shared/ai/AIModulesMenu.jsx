import { useEffect, useState } from 'react';
import * as Icons from 'lucide-react';
import { api } from '../../api/client';
import { Spinner } from '../components/ui';

export function AIModulesMenu({ onSelect }) {
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/ai/modules')
      .then((r) => setModules(r.data?.data?.modules || []))
      .catch(() => setModules([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <Spinner size={40} />;
  }
  if (modules.length === 0) return null;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
      {modules.map((m) => {
        const Icon = Icons[m.icon] || Icons.Sparkles;
        return (
          <button
            key={m.key}
            onClick={() => onSelect?.(m.key)}
            className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 bg-white hover:border-brand-300 hover:bg-brand-50/40 text-left transition-colors"
          >
            <div className="w-9 h-9 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center shrink-0">
              <Icon size={18} />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900">{m.label}</div>
              <div className="text-xs text-slate-500 line-clamp-2">{m.description}</div>
            </div>
          </button>
        );
      })}
    </div>
  );
}