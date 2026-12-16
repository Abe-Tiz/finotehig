import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useCreateEvent, useEvent, useUpdateEvent } from '../../../hooks/queries/useEventsQuery';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { Textarea } from '../../../shared/components/ui/Textarea';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { Spinner } from '../../../shared/components/ui';

export default function EventEditorPage() {
  const { id } = useParams(); // If id exists, we are editing
  const navigate = useNavigate();
  const isEditing = Boolean(id);

  const { data: existingEvent, isLoading } = useEvent(id);
  const createEvent = useCreateEvent();
  const updateEvent = useUpdateEvent();

  const [form, setForm] = useState({
    title: '', description: '', event_type: 'webinar', mode: 'virtual',
    start_at: '', end_at: '', venue: '', meeting_link: '',
    is_free: true, price_minor: 0, capacity: 100
  });

  // Load existing data if editing
  useEffect(() => {
    if (existingEvent) {
      setForm({
        ...existingEvent,
        start_at: existingEvent.start_at ? new Date(existingEvent.start_at).toISOString().slice(0, 16) : '',
        end_at: existingEvent.end_at ? new Date(existingEvent.end_at).toISOString().slice(0, 16) : '',
        venue: existingEvent.venue?.address || existingEvent.venue || '',
        price_minor: existingEvent.price_minor || 0,
      });
    }
  }, [existingEvent]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      start_at: new Date(form.start_at).toISOString(),
      end_at: new Date(form.end_at).toISOString(),
      price_minor: form.is_free ? 0 : Number(form.price_minor),
      capacity: Number(form.capacity),
      venue: form.mode === 'in_person' && form.venue ? { address: form.venue } : null, 
      meeting_link: form.mode === 'virtual' && form.meeting_link ? form.meeting_link : null
    };

    if (isEditing) {
      updateEvent.mutate({ id, body: payload }, { onSuccess: () => navigate(`/app/events/${id}`) });
    } else {
      createEvent.mutate(payload, { onSuccess: () => navigate('/app/events') });
    }
  };

  if (isEditing && isLoading) return <div className="max-w-3xl mx-auto"> <Spinner size={40} /></div>;

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">{isEditing ? 'Edit Event' : 'Create New Event'}</h1>
      <form onSubmit={handleSubmit} className="space-y-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        {/* ... Keep all the form inputs exactly as they were ... */}
        <div>
          <label className="label">Event Title</label>
          <Input value={form.title} onChange={e => setForm({...form, title: e.target.value})} required />
        </div>
        
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Event Type</label><select className="w-full h-10 rounded-md border border-slate-300 px-3" value={form.event_type} onChange={e => setForm({...form, event_type: e.target.value})}><option value="webinar">Webinar</option><option value="workshop">Workshop</option><option value="seminar">Seminar</option></select></div>
          <div><label className="label">Mode</label><select className="w-full h-10 rounded-md border border-slate-300 px-3" value={form.mode} onChange={e => setForm({...form, mode: e.target.value})}><option value="virtual">Virtual</option><option value="in_person">In Person</option></select></div>
        </div>

        <div><label className="label">Description</label><Textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} rows={4} required /></div>

        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Start Time</label><Input type="datetime-local" value={form.start_at} onChange={e => setForm({...form, start_at: e.target.value})} required /></div>
          <div><label className="label">End Time</label><Input type="datetime-local" value={form.end_at} onChange={e => setForm({...form, end_at: e.target.value})} required /></div>
        </div>

        <div className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-4">
           <div>
             <label className="label">Ticket Price (ETB)</label>
             <Input type="number" min="0" disabled={form.is_free} value={form.is_free ? 0 : form.price_minor / 100} onChange={e => setForm({...form, price_minor: Number(e.target.value) * 100})} />
             <label className="flex items-center gap-2 mt-2 text-sm"><input type="checkbox" checked={form.is_free} onChange={e => setForm({...form, is_free: e.target.checked})} /> This is a free event</label>
           </div>
           <div><label className="label">Capacity (Max Attendees)</label><Input type="number" value={form.capacity} onChange={e => setForm({...form, capacity: Number(e.target.value)})} /></div>
        </div>

        {form.mode === 'virtual' ? (
          <div><label className="label">Meeting Link</label><Input value={form.meeting_link} onChange={e => setForm({...form, meeting_link: e.target.value})} placeholder="https://zoom.us/..." /></div>
        ) : (
          <div><label className="label">Venue Address</label><Input value={form.venue} onChange={e => setForm({...form, venue: e.target.value})} placeholder="e.g. Skylight Hotel, Addis Ababa" /></div>
        )}

        <div className="pt-4 flex justify-end">
          <Button type="submit" disabled={createEvent.isPending || updateEvent.isPending}>
            {isEditing ? 'Save Changes' : 'Create Event'}
          </Button>
        </div>
      </form>
    </div>
  );
}