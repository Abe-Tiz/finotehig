// src/platform/pages/events/components/EventCard.jsx
import { Link } from 'react-router-dom';
import { Calendar, MapPin, Video, Users, User, Clock, AlertCircle } from 'lucide-react';
import { Badge } from '../../../../shared/components/ui/Badge';

export function EventCard({ event }) {
  const isPast = new Date(event.start_at) < new Date();
  
  // Use a fallback gradient if no cover image is uploaded
  const coverStyle = event.cover_image_url 
    ? { backgroundImage: `url(${event.cover_image_url})`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : {};

  // Logic for "Almost Full" warning
  const isAlmostFull = typeof event.available_seats === 'number' && event.available_seats > 0 && event.available_seats <= 10;
  const isSoldOut = event.available_seats === 0;

  return (
    <Link to={`/app/events/${event._id}`} className="block group h-full">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-xl transition-all duration-300 h-full flex flex-col overflow-hidden">
        
        {/* Cover Header */}
        <div className="h-40 bg-slate-900 relative flex items-center justify-center overflow-hidden" style={coverStyle}>
          {!event.cover_image_url && (
             <div className="absolute inset-0 bg-gradient-to-br from-brand-500 to-brand-800 opacity-90" />
          )}
          <span className="relative z-10 text-white/50 text-4xl font-black uppercase tracking-widest drop-shadow-md">
            {event.event_type}
          </span>
          
          <div className="absolute top-3 left-3 flex gap-2">
            <Badge className="bg-black/50 backdrop-blur-md text-white border-none text-[10px] font-bold uppercase">
              {event.mode.replace('_', ' ')}
            </Badge>
            {isSoldOut && <Badge className="bg-rose-600 text-white border-none text-[10px] font-bold uppercase">Sold Out</Badge>}
          </div>
          <div className="absolute bottom-3 right-3 px-3 py-1 bg-white text-slate-900 font-bold text-xs rounded-full shadow-lg">
            {event.is_free ? 'Free' : `${(event.price_minor/100).toFixed(2)} ETB`}
          </div>
        </div>
        
        {/* Body */}
        <div className="p-5 flex-1 flex flex-col">
          <div className="flex items-center gap-1.5 text-xs text-brand-700 font-bold mb-2 uppercase tracking-wide">
            <Clock size={12} />
            {new Date(event.start_at).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })} • {new Date(event.start_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
          </div>
          
          <h3 className="font-bold text-slate-900 text-lg leading-snug group-hover:text-brand-700 transition-colors line-clamp-2 mb-3">
            {event.title}
          </h3>
          
          <div className="mt-auto space-y-2 text-sm text-slate-600">
            <div className="flex items-center gap-2">
              {event.mode === 'virtual' ? <Video size={14} className="text-slate-400" /> : <MapPin size={14} className="text-slate-400" />}
              <span className="truncate">{event.mode === 'virtual' ? 'Online Event' : (event.venue?.address || 'TBA')}</span>
            </div>
          </div>

          {/* ✅ Seat Availability Indicator */}
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold">
            <span className={`flex items-center gap-1 ${isSoldOut ? 'text-rose-600' : isAlmostFull ? 'text-amber-600' : 'text-slate-500'}`}>
              <Users size={14} /> 
              {event.available_seats === 'Unlimited' 
                ? 'Unlimited Seats' 
                : isSoldOut 
                  ? 'Sold Out' 
                  : `${event.available_seats} Seats Left`}
            </span>
            {isAlmostFull && <AlertCircle size={14} className="text-amber-500 animate-pulse" />}
          </div>
        </div>
      </div>
    </Link>
  );
}