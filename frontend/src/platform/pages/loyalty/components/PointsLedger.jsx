import { ArrowUpRight, ArrowDownRight, RefreshCw } from 'lucide-react';
import { EmptyState } from '../../../../shared/components/ui/EmptyState';

export function PointsLedger({ transactions }) {
  if (!transactions?.length) {
    return (
      <EmptyState 
        title="No activity yet" 
        description="Your loyalty transactions will appear here once you start using the platform." 
      />
    );
  }

  return (
    <div className="divide-y divide-slate-100">
      {transactions.map((txn) => {
        const isPositive = txn.points > 0;
        const isRedeem = txn.type === 'redeem';
        
        return (
          <div key={txn._id} className="flex items-center justify-between py-3.5">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                isRedeem ? 'bg-blue-50 text-blue-600' : 
                isPositive ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
              }`}>
                {isRedeem ? <RefreshCw size={18} /> : 
                 isPositive ? <ArrowUpRight size={18} /> : <ArrowDownRight size={18} />}
              </div>
              <div>
                <div className="text-sm font-bold text-slate-800 capitalize">
                  {txn.reason.replace(/_/g, ' ')}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {new Date(txn.created_at).toLocaleString()}
                </div>
              </div>
            </div>
            <div className={`text-sm font-extrabold ${
              isRedeem ? 'text-blue-600' : 
              isPositive ? 'text-emerald-600' : 'text-rose-600'
            }`}>
              {isPositive ? '+' : ''}{txn.points} LP
            </div>
          </div>
        );
      })}
    </div>
  );
}