import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useEvents } from '../../../hooks/queries/useEventsQuery';
import { useAuthStore } from '../../../store/authStore';
import { Button } from '../../../shared/components/ui/Button';
import { Plus, Calendar, Search, Filter } from 'lucide-react';
import { EventCard } from './components/EventCard';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { Input } from '../../../shared/components/ui/Input';
import { Spinner } from '../../../shared/components/ui';

export default function EventsPage() {
  const user = useAuthStore((s) => s.user);
  const isLawyer = user?.user_type === 'lawyer';
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all'); // 'all', 'webinar', 'workshop'

  const { data: events, isLoading } = useEvents();

  // Filter events locally for a snappy UI
  const filteredEvents = events?.filter(e => {
    const matchesSearch = e.title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = filterType === 'all' || e.event_type === filterType;
    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Discover Legal Events</h1>
          <p className="text-slate-500 mt-1">Learn from top legal professionals and expand your network.</p>
        </div>
        {isLawyer && (
          <Link to="/app/events/new">
            <Button className="bg-brand-500 hover:bg-brand-600 text-white shadow-sm">
              <Plus size={16} className="mr-2" /> Host Event
            </Button>
          </Link>
        )}
      </header>

      {/* Global Trend: Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-4 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <Input 
            value={searchTerm} 
            onChange={e => setSearchTerm(e.target.value)} 
            placeholder="Search events by title..." 
            className="pl-10 border-0 shadow-none focus-visible:ring-0" 
          />
        </div>
        <div className="flex gap-2 border-l border-slate-200 pl-2">
          <select 
            className="h-10 rounded-md border-none bg-transparent text-sm font-medium text-slate-700 outline-none px-3 cursor-pointer"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
          >
            <option value="all">All Categories</option>
            <option value="webinar">Webinars</option>
            <option value="workshop">Workshops</option>
            <option value="seminar">Seminars</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1,2,3].map(i =>  <Spinner size={40} />)}
        </div>
      ) : filteredEvents?.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredEvents.map((event) => <EventCard key={event._id} event={event} />)}
        </div>
      ) : (
        <div className="text-center py-24 bg-slate-50 rounded-3xl border border-dashed border-slate-200">
          <Calendar className="mx-auto text-slate-300 mb-4" size={48} />
          <h3 className="text-lg font-bold text-slate-700">No events found</h3>
          <p className="text-slate-500 mt-1 max-w-md mx-auto">Try adjusting your search or filters.</p>
        </div>
      )}
    </div>
  );
}