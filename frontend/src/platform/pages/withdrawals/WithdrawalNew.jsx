import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Landmark, Smartphone, Wallet } from 'lucide-react';
import { useRequestWithdrawal } from '../../../hooks/queries/useWithdrawalsQuery';
import { useMyWallet } from '../../../hooks/queries/useWalletsQuery';
import { AmountDisplay } from '../../../shared/components/money/AmountDisplay';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';

export default function WithdrawalNew() {
  const navigate = useNavigate();
  const wallet = useMyWallet();
  const request = useRequestWithdrawal();

  const [amountEtb, setAmountEtb] = useState('');
  const [destinationType, setDestinationType] = useState('bank');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [provider, setProvider] = useState('Telebirr');
  const [phone, setPhone] = useState('');

  const availableMinor = wallet.data?.available_minor ?? wallet.data?.balance_minor ?? 0;
  const amountMinor = Math.round((Number(amountEtb) || 0) * 100);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (amountMinor < 10000) {
      toast.error('Minimum withdrawal is 100.00 ETB (10,000 minor units).');
      return;
    }

    const destination_details =
      destinationType === 'bank'
        ? {
            bank_name: bankName.trim(),
            account_number: accountNumber.trim(),
            account_holder: accountHolder.trim(),
          }
        : {
            provider: provider.trim(),
            phone: phone.trim(),
            account_holder: accountHolder.trim(),
          };

    try {
      await request.mutateAsync({
        amount_minor: amountMinor,
        destination_type: destinationType,
        destination_details,
      });
      toast.success('Withdrawal requested');
      navigate('/app/withdrawals');
    } catch (err) {
      toast.error(
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        'Failed to request withdrawal'
      );
    }
  };

  return (
    <form onSubmit={onSubmit} className="max-w-xl space-y-6">
      <div className="flex items-center gap-3">
        <Button type="button" variant="ghost" onClick={() => navigate(-1)} className="!p-2">
          <ArrowLeft size={18} />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Request Payout</h1>
          <p className="text-sm text-ink-500">Withdraw available earnings to your bank or mobile money account.</p>
        </div>
      </div>

      <div className="card card-body space-y-5">
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-emerald-800 text-sm font-medium">
            <Wallet size={18} /> Available Balance
          </div>
          <div className="text-xl font-bold text-emerald-900">
            <AmountDisplay amountMinor={availableMinor} />
          </div>
        </div>

        <div>
          <label className="label">Amount (ETB)</label>
          <Input
            type="number"
            min="100"
            step="0.01"
            placeholder="e.g. 500.00"
            value={amountEtb}
            onChange={(e) => setAmountEtb(e.target.value)}
            required
          />
          <p className="text-xs text-ink-500 mt-1">
            Minimum withdrawal: 100.00 ETB ({amountMinor > 0 ? `${amountMinor.toLocaleString()} minor units` : '10,000 minor units'})
          </p>
        </div>

        <div>
          <label className="label">Destination Type</label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setDestinationType('bank')}
              className={`p-3 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                destinationType === 'bank'
                  ? 'border-brand-500 bg-brand-50 text-brand-700'
                  : 'border-ink-200 bg-white text-ink-600 hover:bg-ink-50'
              }`}
            >
              <Landmark size={16} /> Bank Transfer
            </button>
            <button
              type="button"
              onClick={() => setDestinationType('mobile_money')}
              className={`p-3 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                destinationType === 'mobile_money'
                  ? 'border-brand-500 bg-brand-50 text-brand-700'
                  : 'border-ink-200 bg-white text-ink-600 hover:bg-ink-50'
              }`}
            >
              <Smartphone size={16} /> Mobile Money
            </button>
          </div>
        </div>

        {destinationType === 'bank' ? (
          <div className="space-y-4">
            <div>
              <label className="label">Bank Name</label>
              <Input
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="e.g. Commercial Bank of Ethiopia (CBE)"
                required
              />
            </div>
            <div>
              <label className="label">Account Number</label>
              <Input
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="1000..."
                required
              />
            </div>
            <div>
              <label className="label">Account Holder Name</label>
              <Input
                value={accountHolder}
                onChange={(e) => setAccountHolder(e.target.value)}
                placeholder="Full name on bank account"
                required
              />
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="label">Mobile Money Provider</label>
              <select
                className="input w-full"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
              >
                <option value="Telebirr">Telebirr</option>
                <option value="CBE Birr">CBE Birr</option>
                <option value="M-Pesa">M-Pesa</option>
              </select>
            </div>
            <div>
              <label className="label">Phone Number</label>
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+251 9..."
                required
              />
            </div>
            <div>
              <label className="label">Account Holder Name</label>
              <Input
                value={accountHolder}
                onChange={(e) => setAccountHolder(e.target.value)}
                placeholder="Registered name"
                required
              />
            </div>
          </div>
        )}

        <div className="flex gap-2 pt-2">
          <Button type="submit" disabled={request.isPending || amountMinor < 10000}>
            {request.isPending ? 'Requesting…' : 'Submit Withdrawal Request'}
          </Button>
          <Button type="button" variant="ghost" onClick={() => navigate(-1)}>
            Cancel
          </Button>
        </div>
      </div>
    </form>
  );
}
