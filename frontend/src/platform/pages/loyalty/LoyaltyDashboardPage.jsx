import { useAuthStore } from '../../../store/authStore';
import { useLoyaltyDashboard } from '../../../hooks/queries/useLoyaltyQuery';
import { TierProgressBar } from './components/TierProgressBar';
import { PointsLedger } from './components/PointsLedger';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { Award, ShieldCheck, TrendingUp, Info, Star, Coins } from 'lucide-react';

export default function LoyaltyDashboardPage() {
  const user = useAuthStore((s) => s.user);
  const isLawyer = user?.user_type === 'lawyer';
  
  const { data, isLoading } = useLoyaltyDashboard();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full rounded-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <Skeleton key={i} className="h-32 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  const profile = data?.profile || {};
  const tier = profile.tier || null;
  const totalScore = profile.total_tier_score || 0;
  const qualityScore = profile.quality_score || 0;
  const engagementScore = profile.engagement_score || 0;
  const pointsBalance = profile.points_balance || 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Loyalty & Reputation</h1>
          <p className="text-sm text-slate-500">Track your status, trust score, and tier benefits.</p>
        </div>
      </div>

      {/* Role-Specific Info Banner (Upwork Style Trust Language) */}
      <div className="bg-brand-50 border border-brand-100 p-4 rounded-xl flex items-start gap-3">
        <Info className="text-brand-700 shrink-0 mt-0.5" size={20} />
        <div className="text-sm text-brand-900 leading-relaxed">
          <b>How your status is calculated:</b> Your Tier reflects your reliability and trustworthiness on the platform. 
          {isLawyer 
            ? " As a lawyer, your client ratings and case success (Quality Score) heavily impact your status and search visibility." 
            : " As a client, your engagement, course completion, and reviews (Engagement Score) build your trust profile."}
          {" "}Achieving higher tiers unlocks premium profile badges, priority support, and better visibility in search results.
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Changed from "Redeemable Points" to "Loyalty Points" for trust building */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-2 text-slate-400 mb-2">
            <Coins size={16} /> <span className="text-xs font-bold uppercase">Loyalty Points</span>
          </div>
          <div className="text-2xl font-extrabold text-slate-900">{pointsBalance} <span className="text-sm text-slate-500">pts</span></div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-2 text-brand-700 mb-2">
            <Award size={16} /> <span className="text-xs font-bold uppercase">Total Tier Score</span>
          </div>
          <div className="text-2xl font-extrabold text-slate-900">{totalScore.toFixed(0)}</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-2 text-indigo-500 mb-2">
            <ShieldCheck size={16} /> <span className="text-xs font-bold uppercase">{isLawyer ? "Quality Score" : "Engagement Score"}</span>
          </div>
          <div className="text-2xl font-extrabold text-slate-900">
            {isLawyer ? qualityScore.toFixed(0) : engagementScore.toFixed(0)}
          </div>
        </div>

        <div className="bg-gradient-to-br from-brand-500 to-brand-600 p-5 rounded-2xl shadow-md text-white">
          <div className="flex items-center gap-2 text-brand-100 mb-2">
            <TrendingUp size={16} /> <span className="text-xs font-bold uppercase">Current Tier</span>
          </div>
          <div className="text-xl font-extrabold">{tier?.name || "Standard"}</div>
        </div>
      </div>

      {/* Progress and Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-6">
          <TierProgressBar currentTier={tier} totalScore={totalScore} />
          
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
              <Star size={16} className="text-amber-500" /> Tier Benefits
            </h3>
            <ul className="space-y-2 text-sm text-slate-600">
              {tier?.benefits && Object.entries(tier.benefits).length > 0 ? (
                Object.entries(tier.benefits).map(([key, val]) => (
                  <li key={key} className="flex justify-between border-b border-slate-50 pb-2">
                    <span className="capitalize">{key.replace(/_/g, ' ')}</span>
                    <span className="font-bold text-slate-900">{val}</span>
                  </li>
                ))
              ) : (
                <li className="text-slate-400 italic">No specific benefits at this tier yet.</li>
              )}
            </ul>
          </div>
        </div>

        <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex justify-between items-center mb-4 border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-800">Recent Activity</h3>
          </div>
          <PointsLedger transactions={data?.recent_transactions || []} />
        </div>
      </div>
    </div>
  );
}