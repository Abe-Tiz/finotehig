import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import dayjs from 'dayjs';
import { 
  Clock, Video, MapPin, FileText, Check, X as XIcon, 
  AlertTriangle, ChevronLeft, CheckCircle2, Loader2, UserX, PlayCircle,
} from 'lucide-react';

import { 
  useAppointment, useCancelAppointment, useCompleteAppointment, 
  useMarkNoShow, useRequestExtension, useRespondExtension, useAcceptAppointment,
  useStartAppointment,
} from '../../../hooks/queries/useAppointmentsQuery';
import { useAuthStore } from '../../../store/authStore';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { Button } from '../../../shared/components/ui/Button';
import { Badge } from '../../../shared/components/ui/Badge';
import { Input } from '../../../shared/components/ui/Input';
import { Textarea } from '../../../shared/components/ui/Textarea';
import { Dialog } from '../../../shared/components/ui/Dialog';
import { Card } from '../../../shared/components/ui/Card';
import { EmptyState } from '../../../shared/components/ui/EmptyState';
import { FormField } from '../../../shared/components/form/FormField'; 
import { STATUS_TONE } from '../../../lib/appointments';
import { AppointmentStatusTimeline } from './components/AppointmentStatusTimeline';
import { RateActionButton } from '../../../shared/components/ui';

export default function AppointmentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const role = user?.user_type === 'lawyer' ? 'lawyer' : 'customer';

  const { data: a, isLoading } = useAppointment(id);
  const accept = useAcceptAppointment();
  const startAppt = useStartAppointment();
  const cancel = useCancelAppointment();
  const complete = useCompleteAppointment();
  const noShow = useMarkNoShow();
  const extendReq = useRequestExtension();
  const respondExt = useRespondExtension();

  const [extendOpen, setExtendOpen] = useState(false);
  const [newTime, setNewTime] = useState('');
  const [extendReason, setExtendReason] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [confirmAction, setConfirmAction] = useState(null); // 'complete' | 'no_show' | null

  if (isLoading) return <Skeleton className="h-64" />;
  if (!a) return <EmptyState title="Appointment not found" />;

  const appointmentId = a._id || a.id;
  const ext = a.extension_request;
  const hasPendingExt = ext?.status === 'pending';
  const isRequester = String(ext?.requested_by) === String(user?._id || user?.id);
  
  const counterpart = role === 'lawyer' 
    ? (a.customer_name || 'Customer') 
    : (a.lawyer_name || 'Lawyer');

  // Calculate duration dynamically
  const startTime = dayjs(a.scheduled_start);
  const endTime = dayjs(a.scheduled_end);
  const durationMins = endTime.diff(startTime, 'minute');

  // Permissions based on status and role
  const canAccept = role === 'lawyer' && a.status === 'pending';
  const canStart = role === 'lawyer' && ['confirmed', 'rescheduled'].includes(a.status);
  const canCancel = ['pending', 'confirmed', 'rescheduled'].includes(a.status);
  const canComplete = role === 'lawyer' && ['confirmed', 'in_progress', 'rescheduled'].includes(a.status);
  const canNoShow = role === 'lawyer' && ['confirmed', 'in_progress', 'rescheduled'].includes(a.status);
  const canExtend = !hasPendingExt && ['pending', 'confirmed'].includes(a.status);

  // ★ NEW: Async handlers with toasts
  const onAccept = async () => {
    try {
      await accept.mutateAsync({ id: appointmentId });
      toast.success('Appointment accepted');
    } catch (e) {
      toast.error(e?.response?.data?.error?.message || 'Failed to accept');
    }
  };

  const onStart = async () => {
    try {
      await startAppt.mutateAsync({ id: appointmentId });
      toast.success('Appointment started');
    } catch (e) {
      toast.error(e?.response?.data?.error?.message || 'Failed to start appointment');
    }
  };

  const onCancel = async () => {
    if (!cancelReason.trim()) return;
    try {
      await cancel.mutateAsync({ id: appointmentId, body: { reason: cancelReason.trim() } });
      toast.success('Appointment cancelled');
      setCancelOpen(false);
      setCancelReason('');
    } catch (e) {
      toast.error(e?.response?.data?.error?.message || 'Failed to cancel');
    }
  };

  const onConfirmStatus = async () => {
    try {
      if (confirmAction === 'complete') {
        await complete.mutateAsync({ id: appointmentId });
        toast.success('Appointment completed');
      } else if (confirmAction === 'no_show') {
        await noShow.mutateAsync({ id: appointmentId });
        toast.success('Appointment marked as no-show');
      }
      setConfirmAction(null);
    } catch (e) {
      toast.error(e?.response?.data?.error?.message || 'Action failed');
    }
  };

  const onExtend = async () => {
    if (!newTime) return;
    try {
      await extendReq.mutateAsync({ 
        id: appointmentId, 
        body: { 
          new_start: new Date(newTime).toISOString(), 
          duration_min: durationMins, 
          reason: extendReason.trim() || 'No reason provided'
        } 
      });
      toast.success('Time change requested'); 
      setExtendOpen(false);
      setExtendReason('');
    } catch (e) { toast.error(e?.response?.data?.error?.message || 'Failed'); }
  };

  // ★ NEW: Async handler for accepting/declining extension
  const onRespondExtension = async (status) => {
    try {
      await respondExt.mutateAsync({ id: appointmentId, body: { status } });
      toast.success(status === 'accepted' ? 'New time accepted' : 'New time declined');
    } catch (e) {
      toast.error(e?.response?.data?.error?.message || 'Failed to respond');
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" onClick={() => navigate(-1)} className="!p-2">
            <ChevronLeft size={20} />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-navy-900 flex items-center gap-3">
              {a.appointment_number || 'Appointment'}
              <Badge tone={STATUS_TONE[a.status] || 'default'}>
                {a.status?.replace('_', ' ')}
              </Badge>
            </h1>
          </div>
        </div>
      </div>

      {/* Timeline */}
      <Card className="border-ink-200 shadow-sm">
        <div className="p-6">
          <AppointmentStatusTimeline status={a.status} />
        </div>
      </Card>

      {/* Extension Banner */}
      {hasPendingExt && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 flex-1">
            <AlertTriangle size={20} className="text-amber-600 mt-0.5 shrink-0" />
            <div>
              <div className="font-semibold text-amber-900">Time Change Requested</div>
              <p className="text-sm text-amber-800">
                {isRequester ? 'You' : 'The other party'} proposed moving this to <strong>{dayjs(ext.new_start).format('MMMM D at h:mm A')}</strong>.
              </p>
              {ext.reason && (
                <div className="mt-2 text-sm text-amber-900 bg-amber-100/50 p-2.5 rounded-lg border border-amber-200 italic">
                  "{ext.reason}"
                </div>
              )}
              {isRequester && (
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 mt-3">
                  <Loader2 size={12} className="animate-spin" /> Waiting for {counterpart} to respond...
                </div>
              )}
            </div>
          </div>
          
          {!isRequester && (
            <div className="flex gap-2 shrink-0 w-full sm:w-auto">
              <Button 
                onClick={() => onRespondExtension('accepted')} 
                className="flex-1 sm:flex-none bg-amber-600 hover:bg-amber-700 text-white"
                disabled={respondExt.isPending}
              >
                <Check size={16} className="mr-1" /> 
                {respondExt.isPending ? 'Saving...' : 'Accept Change'}
              </Button>
              <Button 
                variant="ghost" 
                onClick={() => onRespondExtension('rejected')} 
                className="flex-1 sm:flex-none bg-white text-amber-700 border-amber-200 hover:bg-amber-100"
                disabled={respondExt.isPending}
              >
                <XIcon size={16} className="mr-1" /> Decline
              </Button>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Main Details */}
        <div className="md:col-span-2 space-y-6">
          <Card className="border-ink-200 shadow-sm overflow-hidden">
            {/* Modern Date & Time Header */}
            <div className="bg-brand-50 p-6 border-b border-brand-100 flex flex-col sm:flex-row gap-6 items-start sm:items-center">
              <div className="w-16 h-16 rounded-2xl bg-white shadow-sm border border-brand-100 flex flex-col items-center justify-center shrink-0">
                <span className="text-xs font-bold text-brand-700 uppercase tracking-wider">{startTime.format('MMM')}</span>
                <span className="text-2xl font-black text-navy-900 leading-none">{startTime.format('D')}</span>
              </div>
              <div>
                <div className="text-lg font-bold text-navy-900">
                  {startTime.format('dddd, MMMM D, YYYY')}
                </div>
                <div className="flex items-center gap-2 text-brand-700 font-medium mt-1">
                  <Clock size={16} />
                  {startTime.format('h:mm A')} – {endTime.format('h:mm A')}
                  <span className="text-brand-400 px-1">•</span>
                  {durationMins} min
                </div>
              </div>
            </div>

            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <div className="text-xs font-semibold text-ink-500 uppercase tracking-wider mb-1">Meeting Type</div>
                  <div className="flex items-center gap-2 text-navy-900 font-medium capitalize">
                    {a.appointment_type === 'remote' ? <Video size={16} className="text-ink-500" /> : <MapPin size={16} className="text-ink-500" />}
                    {a.appointment_type?.replace('_', ' ')}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-ink-500 uppercase tracking-wider mb-1">
                    {role === 'lawyer' ? 'Customer' : 'Lawyer'}
                  </div>
                  <div className="flex items-center gap-2 text-navy-900 font-medium">
                    <div className="w-6 h-6 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-xs font-bold shrink-0">
                      {counterpart.charAt(0)}
                    </div>
                    {counterpart}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-ink-100">
                <div className="text-xs font-semibold text-ink-500 uppercase tracking-wider mb-2">Reason for visit</div>
                <div className="text-sm text-navy-900 leading-relaxed bg-ink-50 p-4 rounded-lg border border-ink-100">
                  {a.reason || <span className="italic text-ink-500">No reason provided.</span>}
                </div>
              </div>

              {a.meeting_link && (
                <div className="pt-4 border-t border-ink-100">
                  <div className="text-xs font-semibold text-ink-500 uppercase tracking-wider mb-2">Meeting Link</div>
                  <a href={a.meeting_link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-medium text-brand-700 hover:text-brand-700 bg-brand-50 px-4 py-2 rounded-lg transition-colors">
                    <Video size={16} /> Join Video Call
                  </a>
                </div>
              )}

              {a.case_id && (
                <div className="pt-4 border-t border-ink-100">
                  <div className="text-xs font-semibold text-ink-500 uppercase tracking-wider mb-2">Linked Case</div>
                  <Button variant="ghost" onClick={() => navigate(`/app/cases/${a.case_id}`)} className="text-brand-700 hover:text-brand-700 hover:bg-brand-50 -ml-3">
                    <FileText size={16} className="mr-2" /> View Case Details
                  </Button>
                </div>
              )}

              {/* ★ NEW: Rate Lawyer Action */}
              {a.status === 'completed' && (
                <div className="pt-4 mt-4 border-t border-ink-100">
                  <RateActionButton 
                    interactionType="appointment" 
                    interactionId={a.id || a._id} 
                  />
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Sidebar Actions */}
        <div className="space-y-4">
          <Card className="border-ink-200 shadow-sm">
            <div className="p-5">
              <h2 className="text-sm font-bold text-ink-500 uppercase tracking-wider mb-4">Manage Appointment</h2>
              <div className="space-y-2">
                
                {canAccept && (
                  <Button className="w-full justify-start bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm" onClick={onAccept} disabled={accept.isPending}>
                    <CheckCircle2 size={16} className="mr-3" /> 
                    {accept.isPending ? 'Accepting...' : 'Accept Appointment'}
                  </Button>
                )}

                {canStart && (
                  <Button className="w-full justify-start bg-sky-600 hover:bg-sky-700 text-white shadow-sm" onClick={onStart} disabled={startAppt.isPending}>
                    <PlayCircle size={16} className="mr-3" /> 
                    {startAppt.isPending ? 'Starting...' : 'Start Session'}
                  </Button>
                )}

                {canExtend && (
                  <Button variant="ghost" className="w-full justify-start text-navy-900 bg-ink-50 hover:bg-ink-100" onClick={() => setExtendOpen(true)}>
                    <Clock size={16} className="mr-3 text-ink-500" /> Request new time
                  </Button>
                )}
                
                {canComplete && (
                  <Button className="w-full justify-start bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm" onClick={() => setConfirmAction('complete')} disabled={complete.isPending}>
                    <Check size={16} className="mr-3" /> Mark as complete
                  </Button>
                )}

                {canNoShow && (
                  <Button variant="ghost" className="w-full justify-start text-amber-700 bg-amber-50 hover:bg-amber-100" onClick={() => setConfirmAction('no_show')} disabled={noShow.isPending}>
                    <UserX size={16} className="mr-3" /> Mark No-Show
                  </Button>
                )}
                
                {canCancel && (
                  <Button variant="ghost" className="w-full justify-start text-danger-600 bg-danger-50 hover:bg-danger-100" onClick={() => setCancelOpen(true)} disabled={cancel.isPending}>
                    <XIcon size={16} className="mr-3" /> Cancel appointment
                  </Button>
                )}
                
                {!canAccept && !canStart && !canExtend && !canComplete && !canNoShow && !canCancel && !hasPendingExt && (
                  <div className="text-sm text-ink-500 italic text-center py-4">
                    No actions available for this status.
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Extension Dialog */}
      <Dialog open={extendOpen} onClose={() => setExtendOpen(false)} title="Request New Time">
        <div className="space-y-4">
          <p className="text-sm text-ink-500">Propose a new start time for this appointment. The other party must accept it.</p>
          
          <FormField label="New Date & Time">
            <Input type="datetime-local" value={newTime} onChange={(e) => setNewTime(e.target.value)} />
          </FormField>

          <FormField label="Reason for change (optional)">
            <Textarea 
              rows={3} 
              placeholder="E.g., I have an emergency hearing at this time..." 
              value={extendReason} 
              onChange={(e) => setExtendReason(e.target.value)} 
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-4">
            <Button variant="ghost" onClick={() => setExtendOpen(false)}>Cancel</Button>
            <Button onClick={onExtend} disabled={!newTime || extendReq.isPending}>
              {extendReq.isPending ? 'Sending…' : 'Send Request'}
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Cancel Dialog */}
      <Dialog open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel Appointment">
        <div className="space-y-4">
          <p className="text-sm text-ink-500">Please provide a reason for cancelling this appointment.</p>
          <FormField label="Cancellation Reason">
            <Textarea
              rows={3}
              placeholder="E.g., Schedule conflict or resolved..."
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setCancelOpen(false)}>Keep Appointment</Button>
            <Button className="bg-danger-600 hover:bg-danger-700 text-white" onClick={onCancel} disabled={!cancelReason.trim() || cancel.isPending}>
              {cancel.isPending ? 'Cancelling…' : 'Confirm Cancel'}
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Complete / No-Show Confirmation Dialog */}
      <Dialog
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        title={confirmAction === 'no_show' ? 'Mark Appointment as No-Show' : 'Complete Appointment'}
      >
        <div className="space-y-4">
          <p className="text-sm text-ink-500">
            {confirmAction === 'no_show'
              ? 'Are you sure the client did not attend this appointment? This will record a no-show.'
              : 'Mark this appointment as completed? The client will be able to leave a review.'}
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setConfirmAction(null)}>Cancel</Button>
            <Button
              className={confirmAction === 'no_show' ? 'bg-amber-600 hover:bg-amber-700 text-white' : 'bg-emerald-600 hover:bg-emerald-700 text-white'}
              onClick={onConfirmStatus}
              disabled={complete.isPending || noShow.isPending}
            >
              {complete.isPending || noShow.isPending ? 'Saving…' : 'Confirm'}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}