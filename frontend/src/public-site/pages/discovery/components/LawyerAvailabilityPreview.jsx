import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Calendar, Clock, ChevronRight } from 'lucide-react';
import dayjs from 'dayjs';
import { Button } from '../../../../shared/components/ui/Button';
import { expandSlots } from '../../../../lib/appointments'; // ★ Import the helper

export function LawyerAvailabilityPreview({ availability = [], onSelectSlot }) {
  const { t, i18n } = useTranslation();
  // 1. Expand the raw rules into actual dates and times
  const expandedSlots = useMemo(() => {
    // Handle both array and { items: [...] } shapes from the backend
    const raw = Array.isArray(availability) ? availability : (availability?.items || []);
    
    // Check if it's raw rules (has day_of_week) and needs expanding
    if (raw.length > 0 && raw[0].day_of_week !== undefined) {
      return expandSlots(raw, 14); // Look ahead 14 days
    }
    return raw; // In case the backend already sent expanded slots
  }, [availability]);

  if (expandedSlots.length === 0) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-ink-200 p-5">
        <h3 className="font-bold text-navy-900 mb-2 flex items-center gap-2">
          <Calendar size={18} className="text-brand-700" /> {t('publicLawyer.availability')}
        </h3>
        <p className="text-sm text-ink-500 italic">{t('publicLawyer.no_upcoming_slots')}</p>
      </div>
    );
  }

  // 2. Group the expanded slots by Date
  const groupedByDate = expandedSlots.reduce((acc, slot) => {
    const dateStr = dayjs(slot.start).format('YYYY-MM-DD');
    if (!acc[dateStr]) acc[dateStr] = [];
    acc[dateStr].push(slot);
    return acc;
  }, {});

  // 3. Get the next 3 dates that have availability
  const upcomingDates = Object.keys(groupedByDate).sort().slice(0, 3);

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-ink-200 p-5">
      <h3 className="font-bold text-navy-900 mb-4 flex items-center gap-2">
        <Calendar size={18} className="text-brand-700" /> {t('publicLawyer.next_available')}
      </h3>
      
      <div className="space-y-3">
        {upcomingDates.map(dateStr => {
          const daySlots = groupedByDate[dateStr];
          const firstSlot = daySlots[0]; // The earliest slot on this day
          const formattedDate = new Intl.DateTimeFormat(i18n.language === 'am' ? 'am-ET' : 'en-ET', {
            weekday: 'short', month: 'short', day: 'numeric',
          }).format(new Date(firstSlot.start));
          
          return (
            <button
              type="button"
              key={dateStr} 
              onClick={() => onSelectSlot(firstSlot)}
              aria-label={t('publicLawyer.select_slot', { date: formattedDate, count: daySlots.length })}
              className="group w-full text-left flex items-center justify-between p-3 rounded-xl border border-ink-100 hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 transition-colors"
            >
              <div>
                <div className="font-semibold text-navy-900 text-sm group-hover:text-brand-700 transition-colors">
                  {formattedDate}
                </div>
                <div className="text-xs text-ink-500 flex items-center gap-1 mt-0.5">
                  <Clock size={12} /> {t('publicLawyer.slots_available', { count: daySlots.length })}
                </div>
              </div>
              <ChevronRight size={16} aria-hidden="true" className="text-ink-300 group-hover:text-brand-700 transition-colors" />
            </button>
          );
        })}
      </div>
      
      <Button 
        variant="ghost" 
        onClick={() => onSelectSlot(expandedSlots[0])} 
        className="w-full mt-4 text-brand-700 hover:bg-brand-50 text-sm font-medium"
      >
        {t('publicLawyer.full_calendar')}
      </Button>
    </div>
  );
}
