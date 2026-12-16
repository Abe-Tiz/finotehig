import { Eye } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../../../shared/components/ui/Button';
import { useImpersonationStore } from '../../../../store/impersonationStore';
import { useUser } from '../../../../hooks/queries/useUsersQuery';
import { debug } from '../../../../lib/debug';

const log = debug('impersonate');

export function ImpersonationPreview({ userId, permissions }) {
  const navigate = useNavigate();
  const setTarget = useImpersonationStore((s) => s.setTarget);
  const { data: user } = useUser(userId);

  const start = () => {
    if (!user) return;
    log.info('starting impersonation for', user.full_name);
    setTarget({ ...user, permissions });
    navigate('/app/dashboard');
  };

  return (
    <div className="card card-body">
      <div className="flex items-center gap-2 mb-2">
        <Eye size={16} className="text-brand-700" />
        <h3 className="font-semibold text-navy-900">Preview as {user?.full_name || 'user'}</h3>
      </div>
      <p className="text-sm text-ink-500 mb-4">
        See the platform exactly as this user would see it. You can stop at any time.
      </p>
      <Button onClick={start} disabled={!user}>Start preview</Button>
    </div>
  );
}