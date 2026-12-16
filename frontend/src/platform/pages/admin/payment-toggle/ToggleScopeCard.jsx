import { Switch } from '../../../../shared/components/ui/Switch';
import { Loader2, ShieldCheck, ShieldAlert } from 'lucide-react';

export function ToggleScopeCard({ scope, enabled, onFlip, pending }) {
  return (
    <div className={`
      card p-5 transition-all duration-300 border-l-4
      ${enabled ? 'border-l-emerald-500 hover:shadow-md' : 'border-l-amber-500 hover:shadow-md'}
    `}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <div className={`font-bold text-lg ${enabled ? 'text-navy-900' : 'text-slate-600'}`}>
              {scope.label}
            </div>
            {enabled ? (
              <ShieldCheck size={18} className="text-emerald-500" />
            ) : (
              <ShieldAlert size={18} className="text-amber-500" />
            )}
          </div>
          <p className="text-sm text-slate-500 mt-1 leading-relaxed">
            {scope.description}
          </p>
        </div>
        
        <div className="flex flex-col items-center gap-1.5">
          <Switch
            checked={!!enabled}
            onChange={(v) => onFlip(scope.id, v)}
            disabled={pending}
            className={enabled ? 'data-[state=checked]:bg-emerald-500' : ''}
          />
          {pending && <Loader2 size={14} className="animate-spin text-slate-400" />}
        </div>
      </div>
      
      <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between">
        <span className={`text-xs font-bold uppercase tracking-wider px-2 py-1 rounded-md ${
          enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
        }`}>
          {enabled ? 'Live' : 'Pilot Mode'}
        </span>
        <span className="text-xs text-slate-400 font-medium">
          {enabled ? 'Users are charged' : 'Free access'}
        </span>
      </div>
    </div>
  );
}