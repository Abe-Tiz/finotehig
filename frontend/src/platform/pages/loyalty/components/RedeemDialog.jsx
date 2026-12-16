import { useState } from 'react';
import { Modal } from '../../../../shared/components/ui/Modal';
import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';
import { useRedeemPoints } from '../../../../hooks/queries/useLoyaltyQuery';

export function RedeemDialog({ isOpen, onClose, maxPoints }) {
  const [points, setPoints] = useState('');
  const redeem = useRedeemPoints();

  const handleRedeem = (e) => {
    e.preventDefault();
    const p = parseInt(points, 10);
    if (p > 0 && p <= maxPoints) {
      redeem.mutate(p, { onSuccess: onClose });
    }
  };

  return (
    <Modal open={isOpen} onClose={onClose} title="Redeem Points to Wallet">
      <form onSubmit={handleRedeem} className="space-y-4">
        <p className="text-sm text-slate-600">
          Convert your Loyalty Points (LP) into wallet credits. You currently have <b className="text-brand-700">{maxPoints} LP</b> available.
        </p>
        <div>
          <label className="text-xs font-bold text-slate-500 mb-1 block">Amount to Redeem</label>
          <Input 
            type="number" 
            value={points} 
            onChange={(e) => setPoints(e.target.value)} 
            min="1" 
            max={maxPoints}
            placeholder={`Max ${maxPoints}`}
            className="w-full"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={redeem.isPending || !points} className="bg-brand-500 hover:bg-brand-600 text-white">
            {redeem.isPending ? 'Processing...' : 'Redeem to Wallet'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}