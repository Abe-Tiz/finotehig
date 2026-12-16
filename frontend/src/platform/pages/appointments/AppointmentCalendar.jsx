// src/platform/pages/appointments/AppointmentCalendar.jsx
import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import {
  ChevronLeft, ChevronRight, Calendar as CalendarIcon, ListFilter,
} from 'lucide-react';

import { useAppointments } from '../../../hooks/queries/useAppointmentsQuery';
import { useAuthStore } from '../../../store/authStore';
import { Card } from '../../../shared/components/ui/Card';

// Modern color palette for statuses
const STATUS_STYLES = {
  pending:     { pill: 'bg-amber-50 text-amber-900 border-amber-400 hover:bg-amber-100', dot: 'bg-amber-400', label: 'Pending' },
  confirmed:   { pill: 'bg-indigo-50 text-indigo-900 border-indigo-500 hover:bg-indigo-100', dot: 'bg-indigo-500', label: 'Confirmed' },
  rescheduled: { pill: 'bg-blue-50 text-blue-900 border-blue-400 hover:bg-blue-100', dot: 'bg-blue-400', label: 'Rescheduled' },
  completed:   { pill: 'bg-emerald-50 text-emerald-900 border-emerald-500 hover:bg-emerald-100', dot: 'bg-emerald-500', label: 'Completed' },
  cancelled:   { pill: 'bg-rose-50 text-rose-900 border-rose-400 line-through opacity-70 hover:bg-rose-100', dot: 'bg-rose-400', label: 'Cancelled' },
  no_show:     { pill: 'bg-red-50 text-red-900 border-red-500 hover:bg-red-100', dot: 'bg-red-500', label: 'No Show' },
};

const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function AppointmentCalendar() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isLawyer = user?.user_type === 'lawyer';

  const [view, setView] = useState('month'); // 'month' | 'week'
  const [currentDate, setCurrentDate] = useState(dayjs());

  // Calculate grid range
  const startOfRange = view === 'month'
    ? currentDate.startOf('month').startOf('week')
    : currentDate.startOf('week');
    
  const endOfRange = view === 'month'
    ? currentDate.endOf('month').endOf('week')
    : currentDate.endOf('week');

  // Fetch ALL appointments in this range (added limit to prevent truncation)
  const { data, isLoading } = useAppointments({
    from: startOfRange.toISOString(),
    to: endOfRange.toISOString(),
    limit: 200, 
    page_size: 200
  });

  const items = data?.items ?? [];

  // Navigation
  const prev = () => setCurrentDate(currentDate.subtract(1, view === 'month' ? 'month' : 'week'));
  const next = () => setCurrentDate(currentDate.add(1, view === 'month' ? 'month' : 'week'));
  const today = () => setCurrentDate(dayjs());

  // Generate days for Month View grid (includes padding days from prev/next month)
  const monthDays = useMemo(() => {
    const days = [];
    let day = startOfRange;
    while (day.isBefore(endOfRange) || day.isSame(endOfRange, 'day')) {
      days.push(day);
      day = day.add(1, 'day');
    }
    return days;
  }, [startOfRange, endOfRange]);

  // Generate days for Week View
  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }).map((_, i) => startOfRange.add(i, 'day'));
  }, [startOfRange]);

  // Filter and sort events chronologically for a specific day
  const getEventsForDay = (day) => {
    return items
      .filter((a) => dayjs(a.scheduled_start).isSame(day, 'day'))
      .sort((a, b) => dayjs(a.scheduled_start).diff(dayjs(b.scheduled_start)));
  };

  const renderEventPill = (a) => {
    const status = STATUS_STYLES[a.status] || STATUS_STYLES.pending;
    const counterpart = isLawyer ? (a.customer_name || 'Client') : (a.lawyer_name || 'Lawyer');
    const time = dayjs(a.scheduled_start).format('h:mm A');
    const id = a._id || a.id;

    return (
      <div
        key={id}
        onClick={(e) => { e.stopPropagation(); navigate(`/app/appointments/${id}`); }}
        className={`group flex flex-col gap-0.5 px-2 py-1.5 rounded-md border-l-2 text-xs cursor-pointer transition-all duration-200 shadow-sm ${status.pill}`}
        title={`${time} - ${counterpart} (${a.status})`}
      >
        <div className="flex items-center justify-between font-semibold">
          <span>{time}</span>
        </div>
        <span className="truncate font-medium opacity-90">{counterpart}</span>
      </div>
    );
  };

  return (
    <Card className="border-ink-200 shadow-sm overflow-hidden">
      <div className="p-4 sm:p-6 bg-white">
        
        {/* ── Header & Controls ─────────────────────────────── */}
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 mb-6">
          
          <div className="flex items-center gap-4">
            <h2 className="text-2xl font-bold text-navy-900 min-w-[160px]">
              {currentDate.format('MMMM YYYY')}
            </h2>
            
            {/* Navigation */}
            <div className="flex items-center bg-ink-50 border border-ink-200 rounded-lg p-1">
              <button onClick={prev} className="p-1.5 hover:bg-white rounded-md text-ink-600 transition-colors shadow-sm">
                <ChevronLeft size={18} />
              </button>
              <button
                onClick={today}
                className="px-3 py-1 text-sm font-semibold text-navy-900 hover:bg-white rounded-md transition-colors"
              >
                Today
              </button>
              <button onClick={next} className="p-1.5 hover:bg-white rounded-md text-ink-600 transition-colors shadow-sm">
                <ChevronRight size={18} />
              </button>
            </div>
            {isLoading && <span className="text-xs text-brand-700 font-medium animate-pulse">Updating…</span>}
          </div>

          <div className="flex flex-wrap items-center gap-6">
            {/* Legend */}
            <div className="hidden lg:flex items-center gap-3">
              {Object.values(STATUS_STYLES).map((s) => (
                <div key={s.label} className="flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${s.dot}`} />
                  <span className="text-[11px] font-medium text-ink-500 uppercase tracking-wider">{s.label}</span>
                </div>
              ))}
            </div>

            {/* View Toggle */}
            <div className="flex bg-ink-100 p-1 rounded-lg">
              <button
                onClick={() => setView('month')}
                className={`px-4 py-1.5 text-sm font-semibold rounded-md transition-all ${
                  view === 'month' ? 'bg-white text-navy-900 shadow-sm' : 'text-ink-500 hover:text-navy-900'
                }`}
              >
                Month
              </button>
              <button
                onClick={() => setView('week')}
                className={`px-4 py-1.5 text-sm font-semibold rounded-md transition-all ${
                  view === 'week' ? 'bg-white text-navy-900 shadow-sm' : 'text-ink-500 hover:text-navy-900'
                }`}
              >
                Week
              </button>
            </div>
          </div>
        </div>

        {/* ── MONTH VIEW ────────────────────────────────────── */}
        {view === 'month' && (
          <div className="border border-ink-200 rounded-xl overflow-hidden bg-white shadow-sm">
            {/* Days Header */}
            <div className="grid grid-cols-7 border-b border-ink-200 bg-ink-50/80">
              {DAYS_OF_WEEK.map((d) => (
                <div key={d} className="py-3 text-center text-xs font-bold text-ink-500 uppercase tracking-widest">
                  {d}
                </div>
              ))}
            </div>
            
            {/* Grid */}
            <div className="grid grid-cols-7 auto-rows-fr">
              {monthDays.map((day, i) => {
                const isCurrentMonth = day.month() === currentDate.month();
                const isToday = day.isSame(dayjs(), 'day');
                const dayEvents = getEventsForDay(day);

                return (
                  <div
                    key={day.toString()}
                    className={`min-h-[140px] p-1.5 sm:p-2 border-r border-b border-ink-100 flex flex-col group transition-colors hover:bg-ink-50/30 ${
                      !isCurrentMonth ? 'bg-gray-50/60 opacity-50' : 'bg-white'
                    } ${i % 7 === 6 ? 'border-r-0' : ''}`}
                  >
                    <div className="flex justify-between items-start mb-1.5 px-1">
                      <span
                        className={`text-sm font-bold w-7 h-7 flex items-center justify-center rounded-full transition-all ${
                          isToday 
                            ? 'bg-brand-500 text-white shadow-md' 
                            : 'text-ink-600 group-hover:bg-ink-100'
                        }`}
                      >
                        {day.date()}
                      </span>
                      {dayEvents.length > 0 && (
                        <span className="text-[10px] text-ink-500 font-bold bg-ink-100 px-1.5 py-0.5 rounded-full mt-1">
                          {dayEvents.length}
                        </span>
                      )}
                    </div>
                    
                    {/* Event List with Custom Scrollbar */}
                    <div className="flex-1 overflow-y-auto space-y-1.5 custom-scrollbar pr-1">
                      {dayEvents.map(renderEventPill)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── WEEK VIEW ─────────────────────────────────────── */}
        {view === 'week' && (
          <div className="border border-ink-200 rounded-xl overflow-hidden bg-white shadow-sm">
            {/* Days Header */}
            <div className="grid grid-cols-7 border-b border-ink-200 bg-ink-50/80">
              {weekDays.map((day) => {
                const isToday = day.isSame(dayjs(), 'day');
                return (
                  <div key={day.toString()} className="py-4 text-center border-r border-ink-100 last:border-r-0">
                    <div className="text-[11px] font-bold text-ink-500 uppercase tracking-widest">{day.format('ddd')}</div>
                    <div
                      className={`text-xl font-black mt-1 w-10 h-10 mx-auto flex items-center justify-center rounded-full transition-all ${
                        isToday ? 'bg-brand-500 text-white shadow-lg' : 'text-navy-900'
                      }`}
                    >
                      {day.format('D')}
                    </div>
                  </div>
                );
              })}
            </div>
            
            {/* Grid Columns */}
            <div className="grid grid-cols-7 auto-rows-fr min-h-[500px]">
              {weekDays.map((day) => {
                const dayEvents = getEventsForDay(day);
                const isToday = day.isSame(dayjs(), 'day');
                
                return (
                  <div 
                    key={day.toString()} 
                    className={`border-r border-ink-100 last:border-r-0 p-2 space-y-2 flex flex-col ${
                      isToday ? 'bg-brand-50/20' : ''
                    }`}
                  >
                    {dayEvents.length === 0 ? (
                      <div className="h-full flex items-center justify-center">
                        <span className="text-xs font-medium text-ink-300">No events</span>
                      </div>
                    ) : (
                      <div className="space-y-2 overflow-y-auto custom-scrollbar h-full pr-1">
                        {dayEvents.map(renderEventPill)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

      </div>
    </Card>
  );
}