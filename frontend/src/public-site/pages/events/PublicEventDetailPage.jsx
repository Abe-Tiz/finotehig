import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { SeoHead } from '../../components/SeoHead';
import * as pApi from '../../../api/endpoints/public'; 
import { unwrap } from '../../../api/types';
import { Button } from '../../../shared/components/ui/Button';
import { fmtDateTimeLocalized } from '../../../lib/date';
import { useAuthStore } from '../../../store/authStore';
// import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { Calendar, MapPin, Video, Users, CheckCircle, Share2, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { Spinner } from '../../../shared/components/ui';

export default function PublicEventDetailPage() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const accessToken = useAuthStore((s) => s.accessToken);
  
  const { data: ev, isLoading, isError, refetch } = useQuery({
    queryKey: ['event', id],
    queryFn: async () => unwrap(await pApi.getEventPublic(id)),
    enabled: Boolean(id),
  });

  if (isLoading) return <div className="p-10 max-w-5xl mx-auto"><Spinner size={40} /></div>;
  if (isError) return <div role="alert" className="mx-auto max-w-2xl px-4 py-20 text-center"><h1 className="text-xl font-bold text-navy-900">{t('publicEvents.load_error')}</h1><button type="button" onClick={() => refetch()} className="mt-4 font-semibold text-brand-700 hover:underline">{t('publicEvents.retry')}</button></div>;
  if (!ev) return <div className="mx-auto max-w-2xl px-4 py-20 text-center"><h1 className="text-2xl font-bold text-navy-900">{t('publicEvents.not_found')}</h1><Link to="/events" className="mt-4 inline-flex text-brand-700 hover:underline">{t('publicEvents.back_to_events')}</Link></div>;

  const registerHref = accessToken
    ? `/app/events/${id}`
    : `/login?next=${encodeURIComponent(`/app/events/${id}`)}`;

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success(t('publicEvents.link_copied'));
    } catch {
      toast.error(t('publicEvents.share_failed'));
    }
  };

  const isAlmostFull = typeof ev.available_seats === 'number' && ev.available_seats > 0 && ev.available_seats <= 10;
  const isSoldOut = ev.available_seats === 0;
  const fillPercentage = ev.capacity ? (ev.registered_count / ev.capacity) * 100 : 0;

  return (
    <>
      <SeoHead
        title={ev.title}
        description={ev.description}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Event',
          name: ev.title,
          description: ev.description,
          startDate: ev.start_at,
          endDate: ev.end_at,
          eventAttendanceMode: ev.mode === 'virtual'
            ? 'https://schema.org/OnlineEventAttendanceMode'
            : 'https://schema.org/OfflineEventAttendanceMode',
          eventStatus: 'https://schema.org/EventScheduled',
          location: ev.mode === 'virtual'
            ? { '@type': 'VirtualLocation', url: ev.meeting_link }
            : { '@type': 'Place', name: ev.mode },
        }}
      />
      
      <section className="max-w-6xl mx-auto px-4 py-12">
        <div className="flex justify-between items-center mb-6">
          <Link to="/events" className="text-sm font-bold text-brand-700 hover:text-brand-700 flex items-center gap-1">
            ← {t('learn.events_title')}
          </Link>
          <Button variant="secondary" size="sm" onClick={handleShare} className="rounded-full" title={t('publicEvents.share_help')}>
            <Share2 size={16} className="mr-2"/> {t('publicEvents.share')}
          </Button>
        </div>

        <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
          {/* Hero Banner */}
          <div className="h-64 sm:h-80 relative flex items-center justify-center bg-slate-900"
               style={ev.cover_image_url ? { backgroundImage: `url(${ev.cover_image_url})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}>
            {!ev.cover_image_url && (
              <div className="absolute inset-0 bg-gradient-to-r from-brand-600 to-brand-900 opacity-90" />
            )}
            <span className="relative z-10 text-white/30 text-6xl font-black uppercase tracking-widest drop-shadow-lg">
              {t(`publicEvents.types.${ev.event_type}`, { defaultValue: ev.event_type })}
            </span>
          </div>

          {/* Main Content Grid */}
          <div className="p-6 sm:p-10 flex flex-col lg:flex-row gap-12">
            
            {/* Left Column: Details */}
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-4">
                <span className="px-3 py-1 text-xs font-bold rounded-full bg-emerald-50 text-emerald-700 uppercase tracking-wider">
                  {t(`publicEvents.statuses.${ev.status}`, { defaultValue: ev.status })}
                </span>
                {ev.is_free ? (
                   <span className="px-3 py-1 text-xs font-bold rounded-full bg-slate-100 text-slate-600 uppercase tracking-wider">{t('publicEvents.free')}</span>
                ) : (
                   <span className="px-3 py-1 text-xs font-bold rounded-full bg-brand-50 text-brand-700 uppercase tracking-wider">{(ev.price_minor/100).toFixed(2)} ETB</span>
                )}
              </div>
              
              <h1 className="text-3xl sm:text-4xl font-extrabold text-navy-900 leading-tight mb-6">
                {ev.title}
              </h1>
              
              <div className="flex flex-wrap items-center gap-6 text-sm font-medium text-slate-600 mb-8 pb-8 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Calendar size={18} className="text-brand-700"/> 
                  {fmtDateTimeLocalized(ev.start_at, i18n.language)}
                </div>
                <div className="flex items-center gap-2">
                  {ev.mode === 'virtual' ? <Video size={18} className="text-brand-700" /> : <MapPin size={18} className="text-brand-700" />} 
                  {ev.mode === 'virtual' ? t('publicEvents.online_event') : ev.venue?.address || t('publicEvents.venue_tba')}
                </div>
              </div>

              <div className="prose prose-slate max-w-none">
                <h3 className="text-lg font-bold text-navy-900 mb-3">{t('publicEvents.about_event')}</h3>
                <p className="text-slate-600 leading-relaxed whitespace-pre-wrap">{ev.description}</p>
              </div>
            </div>

            {/* Right Column: Sticky Action Card */}
            <div className="lg:w-80 shrink-0">
              <div className="bg-white rounded-3xl border border-slate-200 shadow-xl shadow-slate-200/50 p-6 sticky top-24">
                
                <div className="mb-6">
                  <div className="text-3xl font-extrabold text-navy-900">
                    {ev.is_free ? t('publicEvents.free') : `${(ev.price_minor/100).toFixed(2)} ETB`}
                  </div>
                  <p className="text-sm text-slate-500 mt-1">{t('publicEvents.registration_required')}</p>
                </div>

                {/* Seat Tracker inside the card */}
                {ev.capacity && ev.available_seats !== 'Unlimited' && (
                  <div className="mb-6 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <div className="flex justify-between text-xs font-bold mb-2">
                      <span className={isSoldOut ? 'text-rose-600' : 'text-slate-700'}>
                        {isSoldOut ? t('publicEvents.sold_out') : t('publicEvents.seats_left', { count: ev.available_seats })}
                      </span>
                      <span className="text-slate-500">{t('publicEvents.registered_count', { count: ev.registered_count })}</span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                      <div 
                        className={`h-full rounded-full ${isSoldOut ? 'bg-rose-500' : isAlmostFull ? 'bg-amber-500' : 'bg-brand-500'}`}
                        style={{ width: `${Math.min(100, fillPercentage)}%` }}
                      />
                    </div>
                    {isAlmostFull && !isSoldOut && (
                      <p className="text-[10px] text-amber-600 font-bold mt-2 flex items-center gap-1 uppercase tracking-wider">
                        <AlertCircle size={12}/> {t('publicEvents.almost_full')}
                      </p>
                    )}
                  </div>
                )}

                {isSoldOut ? (
                  <Button disabled className="w-full h-14 rounded-xl text-lg font-bold bg-slate-100 text-slate-500 border border-slate-200">
                    {t('publicEvents.sold_out')}
                  </Button>
                ) : (
                  <Link to={registerHref} className="block w-full">
                    <Button className="w-full h-14 rounded-xl text-lg font-bold shadow-lg shadow-brand-500/30 bg-brand-500 hover:bg-brand-600 text-white">
                      {t('publicEvents.register_now')}
                    </Button>
                  </Link>
                )}

                <div className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-400 font-medium">
                  <CheckCircle size={14} /> {t('publicEvents.secure_spot')}
                </div>

              </div>
            </div>

          </div>
        </div>
      </section>
    </>
  );
}
