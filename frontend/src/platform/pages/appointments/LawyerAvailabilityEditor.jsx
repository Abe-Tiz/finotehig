import { useState } from 'react';
import toast from 'react-hot-toast';
import { Clock, Plus, Trash2, CalendarClock } from 'lucide-react';
import { useAuthStore } from '../../../store/authStore';
import { useAvailability, useDeleteSlot } from '../../../hooks/queries/useAppointmentsQuery';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { Card } from '../../../shared/components/ui/Card';
import { Button } from '../../../shared/components/ui/Button';
import { EmptyState } from '../../../shared/components/ui/EmptyState';
import { CreateSlotDialog } from './components/CreateSlotDialog';
import { DAYS } from '../../../lib/appointments';

// Helper to format time
const formatTime = (timeStr) => {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':');
  const hour = parseInt(h, 10);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${m} ${ampm}`;
};

export default function LawyerAvailabilityEditor() {
  const user = useAuthStore((s) => s.user);
  const lawyerId = user?._id || user?.id;
  const [openCreate, setOpenCreate] = useState(false);
  const [presetDay, setPresetDay] = useState(null);
  
  const { data: slots, isLoading } = useAvailability(lawyerId);
  const remove = useDeleteSlot(lawyerId);

  const items = slots || [];
  const byDay = {};
  for (const d of DAYS) byDay[d.value] = [];
  for (const s of items) byDay[Number(s.day_of_week)]?.push(s);

  const onRemove = async (id) => {
    if (!window.confirm('Delete this weekly rule? Existing booked appointments will not be cancelled.')) return;
    try { await remove.mutateAsync(id); toast.success('Rule removed'); } catch (e) { toast.error('Failed to remove'); }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Weekly Schedule</h1>
          <p className="text-sm text-ink-500">Define your recurring availability blocks. Clients will book specific sessions inside these blocks.</p>
        </div>
        <Button onClick={() => { setPresetDay(null); setOpenCreate(true); }}>
          <Plus size={16} className="mr-2" /> Add Weekly Rule
        </Button>
      </div>

      {isLoading ? <Skeleton className="h-64" /> : items.length === 0 ? (
        <EmptyState icon={CalendarClock} title="No schedule set" description="Create your first weekly rule so clients can start booking you." action={<Button onClick={() => { setPresetDay(null); setOpenCreate(true); }}>Add Weekly Rule</Button>} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {DAYS.map((d) => {
            const daySlots = byDay[d.value].sort((a,b) => a.start_time.localeCompare(b.start_time));
            return (
              <Card key={d.value} className="flex flex-col bg-ink-50/30">
                <div className="px-4 py-3 border-b border-ink-100 bg-white flex items-center justify-between rounded-t-xl">
                  <span className="text-sm font-bold text-navy-900">{d.label}</span>
                  <button onClick={() => { setPresetDay(d.value); setOpenCreate(true); }} className="text-brand-700 hover:bg-brand-50 p-1.5 rounded-lg transition-colors" title="Add block">
                    <Plus size={16} />
                  </button>
                </div>
                
                <div className="flex-1 p-3 space-y-3 min-h-[120px]">
                  {daySlots.length === 0 ? (
                    <button onClick={() => { setPresetDay(d.value); setOpenCreate(true); }} className="w-full text-xs text-ink-500 py-6 border-2 border-dashed border-ink-200 rounded-xl hover:border-brand-300 hover:bg-white transition-all">
                      + Add block
                    </button>
                  ) : daySlots.map((s) => {
                    const startMins = parseInt(s.start_time.split(':')[0]) * 60 + parseInt(s.start_time.split(':')[1]);
                    const endMins = parseInt(s.end_time.split(':')[0]) * 60 + parseInt(s.end_time.split(':')[1]);
                    const slotsCount = Math.floor((endMins - startMins) / (s.slot_duration_min || 30));

                    return (
                      <div key={s._id || s.id} className="group relative rounded-xl border border-ink-200 bg-white p-3 shadow-sm hover:border-brand-300 transition-all">
                        <div className="flex items-center justify-between mb-1">
                          <div className="text-sm font-bold text-navy-900">{formatTime(s.start_time)} – {formatTime(s.end_time)}</div>
                          <button onClick={() => onRemove(s._id || s.id)} className="opacity-0 group-hover:opacity-100 p-1 text-ink-500 hover:text-danger-600 hover:bg-danger-50 rounded transition-all">
                            <Trash2 size={14} />
                          </button>
                        </div>
                        <div className="flex items-center gap-2 text-xs">
                          <span className="bg-ink-100 text-ink-600 px-1.5 py-0.5 rounded font-medium">{s.slot_duration_min} min sessions</span>
                          <span className="text-ink-500">•</span>
                          <span className="text-brand-700 font-medium">{slotsCount} slots</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      )}
      <CreateSlotDialog open={openCreate} onClose={() => setOpenCreate(false)} lawyerId={lawyerId} presetDay={presetDay} />
    </div>
  );
}