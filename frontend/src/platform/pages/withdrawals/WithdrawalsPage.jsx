import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Check, X, CheckCheck } from 'lucide-react';
import {
  useWithdrawals,
  useApproveWithdrawal,
  useRejectWithdrawal,
  useProcessWithdrawal,
} from '../../../hooks/queries/useWithdrawalsQuery';
import { useAuthStore } from '../../../store/authStore';
import { AmountDisplay } from '../../../shared/components/money/AmountDisplay';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { EmptyState } from '../../../shared/components/ui/EmptyState';
import { Button } from '../../../shared/components/ui/Button';

function formatDestination(w) {
  const d = w.destination_details;
  if (w.destination_label) return w.destination_label;
  if (d && typeof d === 'object') {
    const parts = [d.bank_name || d.provider, d.account_number || d.phone || d.account, d.account_holder].filter(Boolean);
    if (parts.length > 0) return parts.join(' · ');
  }
  return w.destination_type?.replace('_', ' ') || 'Payout';
}

export default function WithdrawalsPage() {
  const user = useAuthStore((s) => s.user);
  const roles = user?.roles || [user?.user_type];
  const isAdmin = roles.includes('admin');

  const { data, isLoading } = useWithdrawals({ page: 1, page_size: 50 });
  const approve = useApproveWithdrawal();
  const reject = useRejectWithdrawal();
  const process = useProcessWithdrawal();

  const items = Array.isArray(data) ? data : (data?.items ?? []);

  const handleApprove = async (id) => {
    try {
      await approve.mutateAsync(id);
      toast.success('Withdrawal approved and wallet debited');
    } catch (e) {
      toast.error(e?.response?.data?.error?.message || 'Failed to approve');
    }
  };

  const handleReject = async (id) => {
    const reason = window.prompt('Enter rejection reason:');
    if (!reason || reason.trim().length < 3) return;
    try {
      await reject.mutateAsync({ id, body: { reason: reason.trim() } });
      toast.success('Withdrawal rejected');
    } catch (e) {
      toast.error(e?.response?.data?.error?.message || 'Failed to reject');
    }
  };

  const handleProcess = async (id) => {
    try {
      await process.mutateAsync(id);
      toast.success('Marked as processed');
    } catch (e) {
      toast.error(e?.response?.data?.error?.message || 'Failed to mark processed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Withdrawals</h1>
          <p className="text-sm text-ink-500">Track payout requests and transfer status.</p>
        </div>
        <Link to="/app/withdrawals/new" className="btn btn-primary">New withdrawal</Link>
      </div>

      {isLoading ? <Skeleton className="h-64" />
      : items.length === 0 ? (
        <EmptyState title="No withdrawals yet" description="Request a withdrawal when you have available balance." />
      ) : (
        <div className="card divide-y divide-ink-100">
          {items.map((w) => {
            const id = w.id || w._id;
            return (
              <div key={id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-navy-900">
                    <AmountDisplay amountMinor={w.amount_minor || 0} currency={w.currency || 'ETB'} />
                  </div>
                  <div className="text-sm text-ink-500 mt-0.5">
                    <span className="capitalize font-medium">{w.destination_type?.replace('_', ' ')}</span>
                    {' · '}
                    {formatDestination(w)}
                    {w.created_at ? ` · ${new Date(w.created_at).toLocaleDateString()}` : ''}
                  </div>
                  {w.rejection_reason && (
                    <div className="text-xs text-rose-600 mt-1">Reason: {w.rejection_reason}</div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className={`chip capitalize ${
                    w.status === 'completed' || w.status === 'processed' ? 'chip-closed'
                    : w.status === 'approved' ? 'bg-blue-50 text-blue-700'
                    : w.status === 'rejected' ? 'chip-archived'
                    : 'chip-hold'}`}
                  >
                    {w.status}
                  </span>

                  {isAdmin && w.status === 'requested' && (
                    <>
                      <Button
                        size="sm"
                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                        onClick={() => handleApprove(id)}
                        disabled={approve.isPending}
                      >
                        <Check size={14} className="mr-1" /> Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-rose-600 bg-rose-50 hover:bg-rose-100"
                        onClick={() => handleReject(id)}
                        disabled={reject.isPending}
                      >
                        <X size={14} className="mr-1" /> Reject
                      </Button>
                    </>
                  )}

                  {isAdmin && w.status === 'approved' && (
                    <Button
                      size="sm"
                      className="bg-indigo-600 hover:bg-indigo-700 text-white"
                      onClick={() => handleProcess(id)}
                      disabled={process.isPending}
                    >
                      <CheckCheck size={14} className="mr-1" /> Mark Processed
                    </Button>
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
