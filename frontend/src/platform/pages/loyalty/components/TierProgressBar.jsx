import { Trophy, ArrowUpRight, Award } from 'lucide-react';

export function TierProgressBar({ currentTier, totalScore }) {
  if (!currentTier) {
    return (
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm text-center">
        <Award className="mx-auto text-slate-300 mb-2" size={32} />
        <p className="text-sm text-slate-500">No tier assigned yet. Keep earning points!</p>
      </div>
    );
  }


    console.log("Customer/Lawyer Current Tier Object:", currentTier);


    
  const min = currentTier.min_score || 0;
  const max = currentTier.max_score || 1000;
  const range = max - min;
  
  let progress = 100;
  if (range > 0) {
    progress = Math.min(100, Math.max(0, ((totalScore - min) / range) * 100));
  }

  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
      <div className="flex justify-between items-end mb-2">
        <div>
          <div className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5 mb-1">
            <Trophy size={14} className="text-brand-700" /> Current Tier
          </div>
          <div className="text-xl font-extrabold text-slate-900">{currentTier.name}</div>
        </div>
        <div className="text-right">
          <div className="text-sm font-bold text-slate-700">{totalScore.toFixed(0)} Score</div>
          {progress < 100 && (
            <div className="text-xs text-slate-500 flex items-center gap-1 justify-end mt-0.5">
              Next tier at {max + 1} <ArrowUpRight size={12} />
            </div>
          )}
        </div>
      </div>
      
      <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden mt-3">
        <div 
          className="h-full bg-gradient-to-r from-brand-400 to-brand-600 rounded-full transition-all duration-1000 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}