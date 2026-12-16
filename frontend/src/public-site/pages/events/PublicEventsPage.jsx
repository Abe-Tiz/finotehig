import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarDays, MapPin, Users, Video, Clock, AlertCircle, Search, Filter, Calendar } from 'lucide-react';
import { SeoHead } from '../../components/SeoHead';
import * as pApi from '../../../api/endpoints/public'; 
import { unwrap } from '../../../api/types';
import { fmtDateTimeLocalized } from '../../../lib/date';
import { EmptyState } from '../../../shared/components/ui/EmptyState';
import { PublicPageHero } from '../../components/PublicPageHero';

//  Custom Premium Rolling Loader
function RollingLoader() {
  return (
    <div className="relative w-20 h-20 flex items-center justify-center">
      <div className="absolute inset-0 rounded-full border-4 border-brand-500/20 animate-ping" style={{ animationDuration: '2s' }} />
      <div className="absolute w-16 h-16 rounded-full border-4 border-transparent border-t-brand-500 border-r-brand-500 animate-spin" style={{ animationDuration: '1s' }} />
      <div className="absolute w-10 h-10 rounded-full border-4 border-transparent border-b-amber-500 border-l-amber-500 animate-spin" style={{ animationDuration: '1.5s', animationDirection: 'reverse' }} />
      <div className="w-3 h-3 bg-brand-500 rounded-full animate-pulse" />
    </div>
  );
}

export default function PublicEventsPage() {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('all'); 
  
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['events', 'public'],
    queryFn: async () => unwrap(await pApi.listEventsPublic()), 
  });
  
  const items = Array.isArray(data) ? data : data?.items || [];

  //  Filter Logic
  const filteredItems = useMemo(() => {
    return items.filter(ev => {
      const matchesSearch = ev.title.toLowerCase().includes(search.toLowerCase());
      const matchesFilter = activeFilter === 'all' || ev.mode === activeFilter;
      return matchesSearch && matchesFilter;
    });
  }, [items, search, activeFilter]);

  const filters = [
    { id: 'all', label: t('publicEvents.all'), icon: Calendar },
    { id: 'virtual', label: t('publicEvents.virtual'), icon: Video },
    { id: 'in_person', label: t('publicEvents.in_person'), icon: MapPin },
  ];

  return (
    <>
      <SeoHead title={t('learn.events_title')} description={t('learn.events_subtitle')} />
      
      <PublicPageHero tone="dark" eyebrow={t('publicEvents.eyebrow')} title={t('learn.events_title')} subtitle={t('learn.events_subtitle')}>
        <div className="relative w-full max-w-2xl rounded-2xl bg-white p-2 shadow-xl">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-ink-500" size={18} aria-hidden="true" />
          <input aria-label={t('publicEvents.search')} className="h-12 w-full rounded-xl border-0 bg-transparent pl-11 pr-4 text-base text-navy-900 outline-none placeholder:text-ink-500 focus:ring-2 focus:ring-brand-500" placeholder={t('publicEvents.search')} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </PublicPageHero>

      {/*  Filter Bar */}
      <div className="sticky top-[64px] z-30 bg-white/90 backdrop-blur-md border-b border-ink-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center gap-4 overflow-x-auto scrollbar-hide">
          <div className="flex items-center gap-2 text-ink-500 font-bold text-sm shrink-0">
            <Filter size={16} /> {t('publicEvents.filter_by')}
          </div>
          <div className="flex gap-2">
            {filters.map((f) => {
              const Icon = f.icon;
              const isActive = activeFilter === f.id;
              return (
                <button
                  key={f.id}
                  onClick={() => setActiveFilter(f.id)}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold whitespace-nowrap transition-all duration-300 ease-in-out ${
                    isActive 
                      ? 'bg-navy-900 text-white shadow-md scale-105' 
                      : 'bg-ink-100 text-ink-600 hover:bg-ink-200 hover:scale-105'
                  }`}
                >
                  <Icon size={16} className={`transition-transform duration-500 ${isActive ? 'rotate-180' : ''}`} /> 
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/*  Events Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 min-h-[50vh] bg-ink-50">
        
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-32 animate-fade-up">
            <RollingLoader />
            <p role="status" className="mt-8 text-ink-500 font-bold tracking-widest text-sm uppercase animate-pulse">{t('publicEvents.loading')}</p>
          </div>
        ) : isError ? (
          <div role="alert" className="mx-auto max-w-2xl rounded-3xl border border-rose-200 bg-white p-10 text-center">
            <h2 className="text-xl font-bold text-navy-900">{t('publicEvents.load_error')}</h2>
            <button type="button" onClick={() => refetch()} className="mt-4 font-semibold text-brand-700 hover:underline">{t('publicEvents.retry')}</button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="text-center py-32 bg-white rounded-3xl border-2 border-dashed border-ink-200 max-w-2xl mx-auto animate-fade-up">
            <div className="w-20 h-20 mx-auto bg-ink-100 rounded-full flex items-center justify-center mb-6">
              <Calendar className="text-ink-500" size={32} />
            </div>
            <h3 className="text-2xl font-bold text-navy-900 mb-2">{t('publicEvents.no_results')}</h3>
            <p className="text-ink-500 max-w-md mx-auto mb-6">
              {search || activeFilter !== 'all' 
                ? t('publicEvents.no_results_hint')
                : t('learn.events_empty')}
            </p>
            {(search || activeFilter !== 'all') && (
              <button 
                onClick={() => { setSearch(''); setActiveFilter('all'); }}
                className="text-brand-700 font-bold hover:text-brand-700 hover:underline transition-all"
              >
                {t('publicEvents.clear_filters')}
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="mb-6 flex items-center justify-between">
              <p className="text-sm font-medium text-ink-500 animate-fade-up">
                {t('publicEvents.showing_count', { count: filteredItems.length })}
              </p>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredItems.map((ev, idx) => {
                const isAlmostFull = typeof ev.available_seats === 'number' && ev.available_seats > 0 && ev.available_seats <= 10;
                const isSoldOut = ev.available_seats === 0;
                const fillPercentage = ev.capacity ? (ev.registered_count / ev.capacity) * 100 : 0;
                
                const coverStyle = ev.cover_image_url 
                  ? { backgroundImage: `url(${ev.cover_image_url})`, backgroundSize: 'cover', backgroundPosition: 'center' }
                  : {};

                return (
                  <Link 
                    key={ev._id} 
                    to={`/events/${ev._id}`} 
                    // Using custom animate-fade-up + standard Tailwind hover transitions
                    className="group flex flex-col bg-white rounded-3xl border border-ink-200 shadow-sm transition-all duration-500 ease-out hover:shadow-2xl hover:-translate-y-2 hover:border-brand-300 overflow-hidden h-full animate-fade-up"
                    style={{ animationDelay: `${idx * 100}ms` }} // Stagger effect
                  >
                    {/* Card Header / Cover */}
                    <div className="h-40 relative flex items-center justify-center bg-navy-900 overflow-hidden shrink-0">
                      {/* Image Zoom on Hover */}
                      <div 
                        className="absolute inset-0 transition-transform duration-700 group-hover:scale-110"
                        style={coverStyle}
                      />
                      
                      {!ev.cover_image_url && (
                        <div className="absolute inset-0 bg-gradient-to-br from-brand-500 to-brand-900 opacity-90 transition-transform duration-700 group-hover:scale-110" />
                      )}
                      
                      <span className="relative z-10 text-white/50 text-4xl font-black uppercase tracking-widest drop-shadow-md transition-transform duration-500 group-hover:scale-110">
                        {t(`publicEvents.types.${ev.event_type}`, { defaultValue: ev.event_type })}
                      </span>
                      
                      <div className="absolute top-3 left-3 flex gap-2 z-10">
                        <span className="px-2.5 py-1 bg-black/60 backdrop-blur-md text-white text-[10px] font-bold rounded-full uppercase tracking-wider">
                          {t(`publicEvents.${ev.mode}`, { defaultValue: ev.mode?.replace('_', ' ') })}
                        </span>
                      </div>
                      <div className="absolute bottom-3 right-3 px-3 py-1 bg-white text-navy-900 font-bold text-xs rounded-full shadow-lg z-10 group-hover:scale-110 group-hover:bg-brand-50 transition-all duration-300">
                        {ev.is_free ? t('publicEvents.free') : `${(ev.price_minor/100).toFixed(2)} ETB`}
                      </div>
                    </div>

                    {/* Card Body */}
                    <div className="p-6 flex-1 flex flex-col relative z-10 bg-white">
                      <div className="flex items-center gap-2 text-xs font-bold text-brand-700 mb-2 uppercase tracking-wider">
                        <Clock size={14} className="group-hover:rotate-[360deg] transition-transform duration-700" />
                        {fmtDateTimeLocalized(ev.start_at, i18n.language)}
                      </div>
                      
                      <h3 className="font-bold text-xl text-navy-900 leading-tight group-hover:text-brand-700 transition-colors mb-3 line-clamp-2">
                        {ev.title}
                      </h3>

                      <div className="mt-auto space-y-2 text-sm text-ink-500">
                        <div className="flex items-center gap-2">
                          {ev.mode === 'virtual' ? <Video size={16} className="group-hover:-translate-y-1 transition-transform" /> : <MapPin size={16} className="group-hover:-translate-y-1 transition-transform" />}
                          <span className="truncate">{ev.mode === 'virtual' ? t('publicEvents.online_event') : ev.venue?.address || t('publicEvents.venue_tba')}</span>
                        </div>
                      </div>

                      {/* Seat Tracker */}
                      {ev.capacity && ev.available_seats !== 'Unlimited' && (
                        <div className="mt-5 pt-4 border-t border-ink-100">
                          <div className="flex justify-between text-xs font-bold mb-1.5">
                            <span className={isSoldOut ? 'text-rose-600' : 'text-ink-600'}>
                              {isSoldOut ? t('publicEvents.sold_out') : t('publicEvents.seats_left', { count: ev.available_seats })}
                            </span>
                            <span className="text-ink-500">{t('publicEvents.registered_count', { count: ev.registered_count })}</span>
                          </div>
                          <div className="w-full bg-ink-100 rounded-full h-1.5 overflow-hidden">
                            <div 
                              className={`h-full rounded-full transition-all duration-1000 ${isSoldOut ? 'bg-rose-500' : isAlmostFull ? 'bg-amber-500' : 'bg-brand-500'}`}
                              style={{ width: `${Math.min(100, fillPercentage)}%` }}
                            />
                          </div>
                          {isAlmostFull && !isSoldOut && (
                            <p className="text-[10px] text-amber-600 font-bold mt-1.5 flex items-center gap-1 animate-pulse">
                              <AlertCircle size={12} className="animate-bounce" /> {t('publicEvents.almost_full')}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </section>
    </>
  );
}
