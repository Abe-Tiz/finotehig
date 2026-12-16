import { useLoyaltyHistory } from '../../../hooks/queries/useLoyaltyQuery';
import { PointsLedger } from './components/PointsLedger';
import { Skeleton } from '../../../shared/components/ui/Skeleton';

export default function LoyaltyHistoryPage() {
  const { data: transactions, isLoading } = useLoyaltyHistory(200);

  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm animate-in fade-in">
      <h2 className="text-lg font-bold text-slate-900 mb-6">Full Transaction History</h2>
      {isLoading ? (
        <div className="space-y-4">
          {[1,2,3,4,5].map(i => <Skeleton key={i} className="h-16 rounded-xl" />)}
        </div>
      ) : (
        <PointsLedger transactions={transactions || []} />
      )}
    </div>
  );
}