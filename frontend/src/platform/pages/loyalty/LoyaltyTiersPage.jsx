import { useAuthStore } from '../../../store/authStore';
import { useLoyaltyTiers } from '../../../hooks/queries/useLoyaltyQuery';
import { 
  Award, CheckCircle2, TrendingUp, ShieldCheck, Star, 
  Info, ChevronDown, HelpCircle, Briefcase, ThumbsUp, Zap 
} from 'lucide-react';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { Badge } from '../../../shared/components/ui/Badge';

export default function LoyaltyTiersPage() {
  const user = useAuthStore((s) => s.user);
  
  // 1. Determine the exact role
  const role = user?.user_type === 'lawyer' ? 'lawyer' : 'customer';
  const isLawyer = role === 'lawyer';

  const { data: rawTiers, isLoading } = useLoyaltyTiers(role);

  // 2. ✅ SAFETY FILTER: Ensure we only show tiers for this specific role
  const tiers = rawTiers?.filter((t) => t.target_role === role) || [];

  return (
    <div className="space-y-8 animate-in fade-in max-w-5xl mx-auto">
      
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {isLawyer ? 'Lawyer Tier Levels' : 'Client Reward Tiers'}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {isLawyer 
            ? "Level up your practice. Higher tiers give you priority in search results and lower fees." 
            : "Get rewarded for your loyalty. Higher tiers unlock discounts and priority support."}
        </p>
      </div>

      {/* ✅ NEW: Upwork-Style Informational Accordion */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <details className="group">
          <summary className="flex items-center justify-between p-5 cursor-pointer bg-slate-50 hover:bg-slate-100 transition-colors select-none">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                <HelpCircle size={20} />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">How is my Tier Score calculated?</h2>
                <p className="text-xs text-slate-500 mt-0.5">Understand how to reach the next level and unlock more benefits.</p>
              </div>
            </div>
            <ChevronDown size={20} className="text-slate-400 group-open:rotate-180 transition-transform" />
          </summary>
          
          <div className="p-6 border-t border-slate-100 space-y-6 bg-white">
            
            {/* The Formula */}
            <div>
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-3">
                <Zap size={16} className="text-amber-500" /> The Scoring Formula
              </h3>
              <p className="text-sm text-slate-600 mb-4">
                Your Total Tier Score is a weighted combination of your platform activity:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div className="text-xl font-extrabold text-slate-900 mb-1">50%</div>
                  <div className="text-xs font-bold text-slate-700 uppercase tracking-wide">Lifetime Points</div>
                  <div className="text-xs text-slate-500 mt-1">Earned from completing {isLawyer ? 'cases, appointments, and consultations' : 'consultations and appointments'}.</div>
                </div>
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div className="text-xl font-extrabold text-slate-900 mb-1">30%</div>
                  <div className="text-xs font-bold text-slate-700 uppercase tracking-wide">Quality Score</div>
                  <div className="text-xs text-slate-500 mt-1">Based on {isLawyer ? 'your 5-star ratings and lack of disputes' : 'your engagement with reviews'}.</div>
                </div>
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div className="text-xl font-extrabold text-slate-900 mb-1">20%</div>
                  <div className="text-xs font-bold text-slate-700 uppercase tracking-wide">Engagement</div>
                  <div className="text-xs text-slate-500 mt-1">Based on platform activity like courses and referrals.</div>
                </div>
              </div>
            </div>

            {/* Strict Requirements */}
            <div>
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-2">
                <ShieldCheck size={16} className="text-emerald-500" /> Strict Requirements
              </h3>
              <p className="text-sm text-slate-600">
                To reach the highest tiers, a high score alone is not enough. You must also maintain:
              </p>
              <ul className="mt-2 space-y-1.5 text-sm text-slate-600 list-disc list-inside">
                <li><b>Minimum Completed Jobs:</b> You must successfully complete a specific number of jobs (e.g., 20+ jobs for Top Rated).</li>
                <li><b>Success Rate:</b> You must maintain a high success rate (e.g., 90%+). Losing disputes or getting low ratings will lower this rate.</li>
              </ul>
            </div>

            {/* Tier Benefits */}
            <div>
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-2">
                <Award size={16} className="text-blue-500" /> Tier Benefits
              </h3>
              <p className="text-sm text-slate-600">
                As you climb the tiers, you unlock:
              </p>
              <ul className="mt-2 space-y-1.5 text-sm text-slate-600 list-disc list-inside">
                <li><b>Profile Badges:</b> High-visibility badges on your public profile to build trust.</li>
                {isLawyer && <li><b>Search Boost:</b> Higher tiers push your profile to the top of the search directory.</li>}
                {!isLawyer && <li><b>Discounts:</b> Reduced fees on consultations and priority support.</li>}
              </ul>
            </div>

          </div>
        </details>
      </div>

      {isLoading ? (
        <div className="grid gap-6">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-48 rounded-2xl" />
          ))}
        </div>
      ) : tiers.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-2xl border border-slate-200">
          <Award className="mx-auto text-slate-300 mb-3" size={40} />
          <p className="text-slate-500">No tiers have been configured for {role}s yet.</p>
        </div>
      ) : (
        <div className="grid gap-6">
          {tiers.map((tier, index) => {
            const isTopTier = index === tiers.length - 1;
            const isMidTier = index === tiers.length - 2;

            return (
              <div 
                key={tier._id} 
                className={`relative overflow-hidden bg-white rounded-2xl border shadow-sm transition-all hover:shadow-md ${
                  isTopTier ? 'border-amber-300 ring-1 ring-amber-100' : 'border-slate-200'
                }`}
              >
                {isTopTier && (
                  <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-gradient-to-br from-amber-50 to-orange-50 opacity-50 pointer-events-none" />
                )}

                <div className="p-6 relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                  
                  {/* Left Side: Info */}
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${
                        isTopTier ? 'bg-amber-100 text-amber-800 border-amber-200' :
                        isMidTier ? 'bg-slate-100 text-slate-700 border-slate-200' :
                        'bg-orange-50 text-orange-700 border-orange-100'
                      }`}>
                        {isTopTier ? <Star size={12} className="fill-amber-500 text-amber-500" /> : <ShieldCheck size={12} />}
                        {tier.name}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-baseline gap-4 mt-4 text-slate-600">
                      <div className="flex items-baseline gap-2">
                        <span className="text-sm font-medium">Score:</span>
                        <span className="text-xl font-extrabold text-slate-900">{tier.min_score}</span>
                        <span className="text-sm">to</span>
                        <span className="text-xl font-extrabold text-slate-900">
                          {tier.max_score > 900000 ? '∞' : tier.max_score}
                        </span>
                      </div>
                      
                      {/* Strict Requirements inline */}
                      <div className="flex items-center gap-3 text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5">
                        <span className="flex items-center gap-1 text-slate-600"><Briefcase size={14}/> {tier.min_jobs || 0}+ Jobs</span>
                        <span className="w-px h-3 bg-slate-300"></span>
                        <span className="flex items-center gap-1 text-slate-600"><ThumbsUp size={14}/> {tier.min_success_rate || 0}% Success</span>
                      </div>
                    </div>

                    {/* Benefits Grid */}
                    <div className="flex flex-wrap gap-2 mt-5">
                      {Object.entries(tier.benefits || {}).map(([key, val]) => (
                        <Badge key={key} className="bg-slate-50 text-slate-700 capitalize border-slate-200 py-1.5 px-3">
                          <CheckCircle2 size={14} className="mr-1.5 text-emerald-500" /> 
                          {key.replace(/_/g, ' ')}: <span className="font-bold ml-1">{val}</span>
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {/* Right Side: Search Boost */}
                  {tier.search_boost > 0 && (
                    <div className="bg-emerald-50 text-emerald-700 px-5 py-4 rounded-xl text-sm font-bold border border-emerald-200 shrink-0 flex flex-col items-center justify-center gap-1 shadow-sm">
                      <TrendingUp size={20} className="mb-1" /> 
                      <span>+{tier.search_boost * 100}%</span>
                      <span className="text-[10px] uppercase tracking-wider opacity-80">Search Visibility</span>
                    </div>
                  )}

                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}