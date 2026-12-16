import { useParams, useNavigate } from 'react-router-dom';
import { useEventAttendees, useMarkAttendance } from '../../../hooks/queries/useEventsQuery';
import { Button } from '../../../shared/components/ui/Button';
import { Check, ArrowLeft, ShieldCheck } from 'lucide-react';
import { Spinner } from '../../../shared/components/ui';

export default function EventAttendeesPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: attendees, isLoading } = useEventAttendees(id);
  const markAttendance = useMarkAttendance();

  if (isLoading) return <div className="max-w-5xl mx-auto mt-8 flex justify-center"> <Spinner size={40} /></div>;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <Button variant="ghost" onClick={() => navigate(`/app/events/${id}`)} className="mb-2">
        <ArrowLeft size={16} className="mr-2" /> Back to Event
      </Button>
      
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Manage Attendees</h1>
        <p className="text-sm text-slate-500 mt-1">Mark users as attended to generate and issue their certificates.</p>
      </div>
      
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {/* ✅ Updated Headers */}
              <th className="p-4 font-bold text-slate-700">Attendee</th>
              <th className="p-4 font-bold text-slate-700">Status</th>
              <th className="p-4 font-bold text-slate-700 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {attendees?.map((reg) => (
              <tr key={reg._id} className="hover:bg-slate-50">
                {/* ✅ Updated Data Cell */}
                <td className="p-4">
                  <div className="font-bold text-slate-900">{reg.full_name}</div>
                  <div className="text-xs text-slate-500">{reg.email}</div>
                </td>
                <td className="p-4">
                   <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${reg.status === 'attended' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                     {reg.status || 'registered'}
                   </span>
                </td>
                <td className="p-4 text-right">
                  {reg.status !== 'attended' ? (
                    <Button size="sm" onClick={() => markAttendance.mutate({ id, userId: reg.user_id })} disabled={markAttendance.isPending}>
                      <Check size={14} className="mr-1.5" /> Mark Attended
                    </Button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                      <ShieldCheck size={16} /> Certified
                    </span>
                  )}
                </td>
              </tr>
            ))}
            {attendees?.length === 0 && (
              <tr><td colSpan={3} className="p-8 text-center text-slate-500">No registrations yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}