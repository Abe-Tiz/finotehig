import { useParams, useNavigate } from 'react-router-dom';
import { useEvent, useRegisterForEvent, usePublishEvent } from '../../../hooks/queries/useEventsQuery';
import { useAuthStore } from '../../../store/authStore';
import { Button } from '../../../shared/components/ui/Button';
import { 
  Calendar, MapPin, Video, Users, CheckCircle, ArrowLeft, 
  Share2, Edit, AlertCircle, Clock, ShieldAlert
} from 'lucide-react';
import { Spinner } from '../../../shared/components/ui';
import toast from 'react-hot-toast';

export default function EventDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  
  const { data: event, isLoading } = useEvent(id);
  const registerMutation = useRegisterForEvent();
  const publishMutation = usePublishEvent();

  if (isLoading || !event) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center">
        <Spinner size={48} />
        <p className="mt-4 text-slate-500 font-bold">Loading event details...</p>
      </div>
    );
  }

  const isOrganizer = String(user?.id) === String(event.organizer_id);
  const isCustomer = user?.user_type === 'customer';
  const isRegistered = event.is_registered || false; 
  const isCompleted = event.status === 'completed' || new Date(event.end_at) < new Date();
  const isSoldOut = event.available_seats === 0;
  const isAlmostFull = typeof event.available_seats === 'number' && event.available_seats > 0 && event.available_seats <= 10;
  
  const venueText = event.venue?.address || event.venue || 'TBA';
  const backPath = isOrganizer ? '/app/lawyer/events' : '/app/events';

  const handleAddToCalendar = () => {
    const start = new Date(event.start_at).toISOString().replace(/-|:|\.\d+/g, '');
    const end = new Date(event.end_at).toISOString().replace(/-|:|\.\d+/g, '');
    const title = encodeURIComponent(event.title);
    const details = encodeURIComponent(event.description);
    const location = encodeURIComponent(event.mode === 'virtual' ? event.meeting_link : venueText);
    
    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${start}/${end}&details=${details}&location=${location}`;
    window.open(url, '_blank');
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    toast.success('Event link copied to clipboard!');
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Header Actions */}
      <div className="flex justify-between items-center">
        <Button variant="ghost" onClick={() => navigate(backPath)} className="mb-2">
          <ArrowLeft size={16} className="mr-2" /> Back to Events
        </Button>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={handleShare}>
            <Share2 size={16} className="mr-2"/> Share
          </Button>
          {isOrganizer && !isCompleted && (
            <Button variant="secondary" size="sm" onClick={() => navigate(`/app/events/${id}/edit`)}>
              <Edit size={16} className="mr-2"/> Edit
            </Button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
        {/* Cover Banner */}
        <div className="h-64 sm:h-80 bg-slate-900 relative flex items-center justify-center"
             style={event.cover_image_url ? { backgroundImage: `url(${event.cover_image_url})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}>
           {!event.cover_image_url && <div className="absolute inset-0 bg-gradient-to-r from-brand-600 to-brand-900 opacity-90" />}
           <span className="relative z-10 text-white/30 text-7xl font-black uppercase tracking-widest drop-shadow-lg">{event.event_type}</span>
        </div>

        <div className="p-6 sm:p-10">
          <div className="flex flex-col lg:flex-row gap-10">
            
            {/* Left Column: Main Details */}
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-4">
                <span className={`px-3 py-1 text-xs font-bold rounded-full uppercase tracking-wider ${
                  event.status === 'published' ? 'bg-emerald-50 text-emerald-700' : 
                  event.status === 'completed' ? 'bg-slate-100 text-slate-600' : 
                  'bg-amber-50 text-amber-700'
                }`}>
                  {event.status}
                </span>
                {isCompleted && (
                  <span className="px-3 py-1 text-xs font-bold rounded-full bg-rose-50 text-rose-700 uppercase tracking-wider flex items-center gap-1">
                    <ShieldAlert size={12} /> Ended
                  </span>
                )}
                {event.tags?.map(tag => <span key={tag} className="text-xs font-medium text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md">#{tag}</span>)}
              </div>
              
              <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 leading-tight mb-4">{event.title}</h1>
              
              <div className="flex flex-wrap items-center gap-6 text-sm font-medium text-slate-600 mb-8 pb-8 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Calendar size={18} className="text-brand-700"/> 
                  {new Date(event.start_at).toLocaleString()}
                </div>
                <div className="flex items-center gap-2">
                  {event.mode === 'virtual' ? <Video size={18} className="text-brand-700" /> : <MapPin size={18} className="text-brand-700" />} 
                  {event.mode === 'virtual' ? 'Online Event' : venueText}
                </div>
              </div>

              <div className="prose prose-slate max-w-none mb-8">
                <h3 className="text-lg font-bold text-slate-900 mb-2">About this event</h3>
                <p className="text-slate-600 leading-relaxed whitespace-pre-wrap">{event.description}</p>
              </div>

              {/* Action: Add to Calendar (Only if not completed) */}
              {!isCompleted && (
                <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">Save the date</h4>
                    <p className="text-xs text-slate-500">Don't miss out. Add this event to your calendar.</p>
                  </div>
                  <Button variant="white" onClick={handleAddToCalendar} className="shrink-0">
                    <Calendar size={16} className="mr-2"/> Add to Calendar
                  </Button>
                </div>
              )}
            </div>

            {/* Right Column: Sticky Registration Card */}
            <div className="lg:w-80 shrink-0">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xl shadow-slate-200/50 p-6 sticky top-24">
                
                <div className="text-3xl font-extrabold text-slate-900 mb-1">
                  {event.is_free ? 'Free' : `${(event.price_minor/100).toFixed(2)} ETB`}
                </div>
                <p className="text-sm text-slate-500 mb-6">
                  {isCompleted ? 'This event has concluded' : 'Registration required'}
                </p>

                {/* 1. Customer View */}
                {isCustomer && event.status === 'published' && (
                  isCompleted ? (
                    <Button disabled className="w-full h-12 bg-slate-100 text-slate-500 border border-slate-200 text-base font-bold">
                      Event has ended
                    </Button>
                  ) : isRegistered ? (
                    <Button disabled className="w-full h-12 bg-emerald-50 text-emerald-700 border border-emerald-200 text-base font-bold">
                      <CheckCircle size={18} className="mr-2" /> You are registered
                    </Button>
                  ) : isSoldOut ? (
                    <Button disabled className="w-full h-12 bg-rose-50 text-rose-600 border border-rose-200 text-base font-bold">
                      Sold Out
                    </Button>
                  ) : (
                    <Button onClick={() => registerMutation.mutate({ id })} disabled={registerMutation.isPending} className="w-full h-12 text-base font-bold shadow-md">
                      {event.is_free ? 'Register for Free' : 'Register & Pay'}
                    </Button>
                  )
                )}

                {/* 2. Organizer View */}
                {isOrganizer && event.status === 'draft' && (
                  <Button onClick={() => publishMutation.mutate(id)} disabled={publishMutation.isPending} className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 shadow-md text-white">
                    Publish Event Now
                  </Button>
                )}
                
                {isOrganizer && (
                  <div className="mt-4 pt-4 border-t border-slate-100">
                    <Button onClick={() => navigate(`/app/events/${id}/attendees`)} variant="secondary" className="w-full h-11">
                      <Users size={18} className="mr-2" /> Manage Attendees
                    </Button>
                  </div>
                )}
                
                {/* 3. Visual Seat Tracker (Hidden if completed) */}
                {event.capacity && event.available_seats !== 'Unlimited' && !isCompleted && (
                  <div className="mt-6 pt-6 border-t border-slate-100">
                    <div className="flex justify-between text-xs font-bold mb-2">
                      <span className="text-slate-600">{event.registered_count} registered</span>
                      <span className={event.available_seats <= 10 ? 'text-rose-600' : 'text-brand-700'}>
                        {event.available_seats} seats left
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div 
                        className={`h-2 rounded-full ${event.available_seats <= 10 ? 'bg-rose-500' : 'bg-brand-500'}`} 
                        style={{ width: `${Math.min(100, (event.registered_count / event.capacity) * 100)}%` }}
                      />
                    </div>
                    {isAlmostFull && (
                      <p className="text-[10px] text-rose-500 font-bold mt-2 text-center uppercase tracking-wider animate-pulse flex items-center justify-center gap-1">
                        <AlertCircle size={12}/> Almost full! Register now.
                      </p>
                    )}
                  </div>
                )}
                
                {/* Meeting Link for Registered Users (If event is happening or completed) */}
                {isRegistered && event.meeting_link && !event.meeting_link.includes("Register to see") && (
                  <div className="mt-6 pt-6 border-t border-slate-100">
                     <a href={event.meeting_link} target="_blank" rel="noreferrer" className="w-full block">
                        <Button className="w-full bg-brand-500 hover:bg-brand-600 text-white">
                           <Video size={16} className="mr-2"/> Join Meeting
                        </Button>
                     </a>
                  </div>
                )}

              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}