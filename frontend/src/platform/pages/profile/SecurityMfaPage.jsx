import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, ShieldAlert, KeyRound, Copy, CheckCircle2, Lock, Key } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import toast from 'react-hot-toast';
import { api } from '../../../api/client';
import { useAuthStore } from '../../../store/authStore';
import { useMe } from '../../../hooks/queries/useUsersQuery';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { Badge } from '../../../shared/components/ui/Badge';
import { handleApiError } from '../../../lib/error';

export default function SecurityMfaPage() {
  const storeUser = useAuthStore((s) => s.user);
  const { data: meData, refetch } = useMe();
  const user = meData || storeUser;
  const isMfaEnabled = Boolean(user?.mfa_enabled);

  const [setupData, setSetupData] = useState(null); // { secret, provisioning_uri }
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleStartSetup = async () => {
    setLoading(true);
    try {
      const res = await api.post('/auth/mfa/enable');
      setSetupData(res.data?.data || res.data);
      toast.success('MFA secret generated. Scan the QR code with your Authenticator app.');
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySetup = async (e) => {
    e.preventDefault();
    if (!code || code.length < 6) {
      toast.error('Please enter the 6-digit verification code.');
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/mfa/verify', { code });
      toast.success('Two-Factor Authentication (MFA) is now enabled!');
      setSetupData(null);
      setCode('');
      await refetch();
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDisableMfa = async () => {
    if (!window.confirm('Are you sure you want to disable Two-Factor Authentication? This will lower your account security.')) {
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/mfa/disable');
      toast.success('Two-Factor Authentication has been disabled.');
      await refetch();
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoading(false);
    }
  };

  const copySecret = () => {
    if (setupData?.secret) {
      navigator.clipboard.writeText(setupData.secret);
      toast.success('Secret key copied to clipboard');
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Account Security & 2FA (MFA)</h1>
          <p className="text-sm text-ink-500 mt-1">
            Protect your legal practice, escrow funds, and client communications with Time-based One-Time Password (TOTP) authentication.
          </p>
        </div>
        <Link to="/app/settings/password" className="btn btn-ghost btn-sm inline-flex items-center gap-1.5">
          <Key size={15} /> Change Password
        </Link>
      </div>

      <div className="card card-body space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4 border-b border-ink-100 pb-4">
          <div className="flex items-center gap-3">
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${isMfaEnabled ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
              {isMfaEnabled ? <ShieldCheck size={24} /> : <ShieldAlert size={24} />}
            </div>
            <div>
              <div className="font-semibold text-navy-900 flex items-center gap-2">
                Two-Factor Authentication
                <Badge tone={isMfaEnabled ? 'success' : 'warning'}>
                  {isMfaEnabled ? 'Active' : 'Not Enabled'}
                </Badge>
              </div>
              <p className="text-xs text-ink-500 mt-0.5">
                {isMfaEnabled
                  ? 'Your account requires a 6-digit authenticator code on every login.'
                  : 'Add an extra layer of protection using Google Authenticator, Authy, or Microsoft Authenticator.'}
              </p>
            </div>
          </div>

          {!isMfaEnabled && !setupData && (
            <Button onClick={handleStartSetup} disabled={loading}>
              <KeyRound size={16} className="mr-1.5" />
              Enable MFA
            </Button>
          )}

          {isMfaEnabled && (
            <Button variant="danger" onClick={handleDisableMfa} disabled={loading}>
              Disable MFA
            </Button>
          )}
        </div>

        {/* Setup Step */}
        {setupData && (
          <div className="space-y-6 bg-slate-50 p-5 rounded-xl border border-slate-200">
            <div className="grid sm:grid-cols-2 gap-6 items-center">
              <div className="flex flex-col items-center justify-center bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <QRCodeSVG value={setupData.provisioning_uri} size={168} level="M" />
                <span className="text-[11px] text-ink-500 mt-2 font-medium">Scan with Authenticator App</span>
              </div>

              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-navy-900">Step 1: Scan QR or Enter Key</h3>
                  <p className="text-xs text-ink-500 mt-1">
                    Open your Authenticator app (Google Authenticator or Authy) and scan the QR code or enter this manual setup key:
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <code className="flex-1 bg-white px-3 py-2 rounded-lg border border-slate-200 text-xs font-mono font-bold text-navy-900 select-all">
                    {setupData.secret}
                  </code>
                  <Button type="button" variant="outline" size="sm" onClick={copySecret}>
                    <Copy size={14} />
                  </Button>
                </div>

                <form onSubmit={handleVerifySetup} className="space-y-3 pt-2 border-t border-slate-200">
                  <div>
                    <label className="label text-xs">Step 2: Enter 6-Digit Verification Code</label>
                    <Input
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      className="text-center tracking-[0.4em] font-mono text-lg"
                      maxLength={6}
                      required
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button type="submit" className="flex-1" disabled={loading || code.length < 6}>
                      <CheckCircle2 size={16} className="mr-1.5" />
                      Verify & Activate
                    </Button>
                    <Button type="button" variant="ghost" onClick={() => setSetupData(null)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {isMfaEnabled && (
          <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">
            <Lock size={18} className="text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold block">Account Protected</span>
              <span className="text-xs text-emerald-800">
                Whenever you sign in from any browser or device, you will be prompted to enter the 6-digit rotating code from your Authenticator app.
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
