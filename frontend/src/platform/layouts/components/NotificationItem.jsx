import { Link } from 'react-router-dom';
import { Check, Circle, Bell, Mail, Send, MessageSquare } from 'lucide-react';
import { useMarkRead } from '../../../hooks/useNotifications';
import { debug } from '../../../lib/debug';

const log = debug('notifications');

// Determine where the notification should link to based on payload or template/category
function targetRoute(n) {
  const p = n?.payload || n?.data || n?.metadata || {};
  if (p.consultation_id)    return `/app/consultations/${p.consultation_id}`;
  if (p.appointment_id)     return `/app/appointments/${p.appointment_id}`;
  if (p.case_id)            return `/app/cases/${p.case_id}`;
  if (p.service_request_id) return `/app/service-offerings/requests/${p.service_request_id}`;
  if (p.invoice_id)         return `/app/invoices/${p.invoice_id}`;
  if (p.document_id)        return `/app/documents/${p.document_id}`;
  if (p.withdrawal_id)      return `/app/withdrawals/${p.withdrawal_id}`;
  if (p.payment_id)         return '/app/payments';

  const hint = `${n?.template_code || ''} ${n?.action || ''} ${n?.title || ''}`.toLowerCase();
  if (hint.includes('consultation')) return '/app/consultations';
  if (hint.includes('appointment'))  return '/app/appointments';
  if (hint.includes('case'))         return '/app/cases';
  if (hint.includes('invoice'))      return '/app/invoices';
  if (hint.includes('payment') || hint.includes('wallet') || hint.includes('withdraw')) return '/app/wallet';
  if (hint.includes('service'))      return '/app/service-offerings';
  if (hint.includes('document'))     return '/app/documents';
  if (hint.includes('kyc'))          return '/app/kyc';
  if (hint.includes('rating') || hint.includes('review')) return '/app/dashboard';

  return '/app/notifications';
}

// Render an icon based on the channel
const ChannelIcon = ({ channel }) => {
  switch (channel) {
    case 'email': return <Mail size={14} className="text-purple-500" />;
    case 'telegram': return <Send size={14} className="text-sky-500" />;
    case 'sms': return <MessageSquare size={14} className="text-emerald-500" />;
    case 'in_app': default: return <Bell size={14} className="text-blue-500" />;
  }
};

export function NotificationItem({ n, onNavigate }) {
  const markRead = useMarkRead();
  const isUnread = !n.read_at;
  const id = n._id || n.id;

  const handleClick = async () => {
    if (isUnread && id) {
      log.info('marking read', id);
      try {
        await markRead.mutateAsync(id);
      } catch (e) {
        log.err('mark read failed', e);
      }
    }
    onNavigate?.();
  };

  return (
    <Link
      to={targetRoute(n)}
      onClick={handleClick}
      className={`block px-4 py-3 border-b border-slate-100 last:border-b-0 hover:bg-slate-50 transition-colors ${
        isUnread ? 'bg-brand-50/40' : 'bg-white'
      }`}
    >
      <div className="flex items-start gap-3">
        {/* Unread / Read indicator */}
        <div className="shrink-0 mt-1">
          {isUnread ? (
            <Circle size={8} className="fill-brand-500 text-brand-700" />
          ) : (
            <Check size={12} className="text-emerald-500" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className={`text-sm truncate ${isUnread ? 'font-bold text-slate-900' : 'font-medium text-slate-700'}`}>
              {n.title || 'Notification'}
            </div>
            <div className="text-[10px] text-slate-400 whitespace-nowrap shrink-0">
              {n.created_at ? new Date(n.created_at).toLocaleDateString() : ''}
            </div>
          </div>

          {n.body && (
            <div className="text-xs text-slate-500 mt-0.5 line-clamp-2">{n.body}</div>
          )}

          {/* Meta row: Channel + Template code */}
          <div className="flex items-center gap-3 mt-1.5">
            <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              <ChannelIcon channel={n.channel} />
              {n.channel || 'in_app'}
            </span>
            {n.template_code && (
              <span className="text-[10px] text-slate-400 font-mono truncate">
                {n.template_code}
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}

export default NotificationItem;