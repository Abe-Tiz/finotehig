// src/platform/pages/ai/components/RowActions.jsx
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { Button } from '../../../../shared/components/ui/Button';

/**
 * Inline verify / reject buttons for a list row.
 * - When not verified: shows [Reject] [Approve]
 * - When verified:     shows [Unapprove]
 * Wraps clicks so they don't bubble up to a parent <Link>.
 */
export function RowActions({
  verified,
  busyApprove,
  busyReject,
  onApprove,
  onReject,
  approveLabel = 'Approve',
  revertLabel  = 'Unapprove',
}) {
  const busy = busyApprove || busyReject;

  return (
    <div
      className="flex items-center gap-2 shrink-0"
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
    >
      {verified ? (
        <Button variant="ghost" onClick={onReject} disabled={busy} title="Revert verification">
          {busyReject
            ? <><Loader2 size={14} className="mr-1 animate-spin" /> Reverting…</>
            : <><XCircle size={14} className="mr-1" /> {revertLabel}</>}
        </Button>
      ) : (
        <>
          <Button variant="ghost" onClick={onReject} disabled={busy} title="Reject">
            {busyReject
              ? <><Loader2 size={14} className="mr-1 animate-spin" /> …</>
              : <><XCircle size={14} className="mr-1" /> Reject</>}
          </Button>
          <Button onClick={onApprove} disabled={busy} title="Approve">
            {busyApprove
              ? <><Loader2 size={14} className="mr-1 animate-spin" /> …</>
              : <><CheckCircle2 size={14} className="mr-1" /> {approveLabel}</>}
          </Button>
        </>
      )}
    </div>
  );
}