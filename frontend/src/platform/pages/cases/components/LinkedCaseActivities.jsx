import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MessageSquare, Clock, Video, MapPin, ChevronRight } from 'lucide-react';
import dayjs from 'dayjs';

import { useAppointments } from '../../../../hooks/queries/useAppointmentsQuery';
// Assuming you have this hook for consultations:
import { useConsultations } from '../../../../hooks/queries/useConsultationsQuery'; 
import { Card } from '../../../../shared/components/ui/Card';
import { Badge } from '../../../../shared/components/ui/Badge';
import { Button } from '../../../../shared/components/ui/Button';
import { Skeleton } from '../../../../shared/components/ui/Skeleton';
import { STATUS_TONE } from '../../../../lib/appointments';

export function LinkedCaseActivities({ caseId }) {
  const [tab, setTab] = useState('appointments');

  // Fetch linked data
  const { data: apptsData, isLoading: apptsLoading } = useAppointments({ case_id: caseId });
  const { data: consData, isLoading: consLoading } = useConsultations({ case_id: caseId });

  const appointments = apptsData?.items || [];
  const consultations = consData?.items || [];

  return (
    <Card className="overflow-hidden border border-ink-200 shadow-sm mt-6">
      {/* Header & Tabs */}
      <div className="flex items-center justify-between border-b border-ink-200 bg-ink-50/50 px-4 pt-4">
        <div className="flex gap-4">
          <button
            onClick={() => setTab('appointments')}
            className={`pb-3 text-sm font-semibold flex items-center gap-2 border-b-2 transition-colors ${
              tab === 'appointments' 
                ? 'border-brand-500 text-brand-700' 
                : 'border-transparent text-ink-500 hover:text-navy-900'
            }`}
          >
            <Calendar size={16} /> Appointments ({appointments.length})
          </button>
          <button
            onClick={() => setTab('consultations')}
            className={`pb-3 text-sm font-semibold flex items-center gap-2 border-b-2 transition-colors ${
              tab === 'consultations' 
                ? 'border-brand-500 text-brand-700' 
                : 'border-transparent text-ink-500 hover:text-navy-900'
            }`}
          >
            <MessageSquare size={16} /> Consultations ({consultations.length})
          </button>
        </div>
      </div>

      {/* Content Area */}
      <div className="p-4">
        {/* APPOINTMENTS TAB */}
        {tab === 'appointments' && (
          <div className="space-y-3">
            {apptsLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : appointments.length === 0 ? (
              <div className="text-center py-6 text-ink-500 text-sm italic">
                No appointments linked to this case yet.
              </div>
            ) : (
              appointments.map((a) => {
                const date = dayjs(a.scheduled_start);
                return (
                  <div key={a._id || a.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-lg border border-ink-100 hover:border-brand-200 transition-colors bg-white">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-lg bg-brand-50 flex flex-col items-center justify-center shrink-0 text-brand-700">
                        <span className="text-[10px] font-bold uppercase">{date.format('MMM')}</span>
                        <span className="text-sm font-black leading-none">{date.format('D')}</span>
                      </div>
                      <div>
                        <div className="font-semibold text-navy-900 text-sm">
                          {date.format('h:mm A')} - {dayjs(a.scheduled_end).format('h:mm A')}
                        </div>
                        <div className="flex items-center gap-3 text-xs text-ink-500 mt-1">
                          <span className="capitalize flex items-center gap-1">
                            {a.appointment_type === 'remote' ? <Video size={12}/> : <MapPin size={12}/>}
                            {a.appointment_type?.replace('_', ' ')}
                          </span>
                          <Badge tone={STATUS_TONE[a.status] || 'default'}>
                            {a.status?.replace('_', ' ')}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    <Link to={`/app/appointments/${a._id || a.id}`}>
                      <Button variant="ghost" size="sm" className="mt-3 sm:mt-0 w-full sm:w-auto">
                        View <ChevronRight size={14} className="ml-1" />
                      </Button>
                    </Link>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* CONSULTATIONS TAB */}
        {tab === 'consultations' && (
          <div className="space-y-3">
            {consLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : consultations.length === 0 ? (
              <div className="text-center py-6 text-ink-500 text-sm italic">
                No consultations linked to this case yet.
              </div>
            ) : (
              consultations.map((c) => {
                const date = dayjs(c.created_at);
                return (
                  <div key={c._id || c.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-lg border border-ink-100 hover:border-brand-200 transition-colors bg-white">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-lg bg-indigo-50 flex items-center justify-center shrink-0 text-indigo-600">
                        <MessageSquare size={20} />
                      </div>
                      <div>
                        <div className="font-semibold text-navy-900 text-sm">
                          {c.topic || 'Consultation Session'}
                        </div>
                        <div className="flex items-center gap-3 text-xs text-ink-500 mt-1">
                          <span className="flex items-center gap-1">
                            <Clock size={12} /> {date.format('MMM D, YYYY')}
                          </span>
                          <span className="capitalize px-1.5 py-0.5 bg-ink-100 rounded text-[10px] font-medium">
                            {c.mode}
                          </span>
                          <Badge tone={STATUS_TONE[c.status] || 'default'}>
                            {c.status?.replace('_', ' ')}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    <Link to={`/app/consultations/${c._id || c.id}`}>
                      <Button variant="ghost" size="sm" className="mt-3 sm:mt-0 w-full sm:w-auto">
                        Open Room <ChevronRight size={14} className="ml-1" />
                      </Button>
                    </Link>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </Card>
  );
}