import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import {  Video, Clock, PlayCircle, Mic2, ArrowRight,MapPin } from 'lucide-react';

import { SeoHead } from '../components/SeoHead';
import { Hero } from '../components/Hero';
import { PlatformStats } from '../components/PlatformStats';
import { WhyChooseGrid } from '../components/WhyChooseGrid';
import { SpecialtyTiles } from '../components/SpecialtyTiles';
import { StepList } from '../components/StepList';
import { LawyerPublicCard } from './discovery/components/LawyerPublicCard';
import { CtaBanner } from '../layouts/CtaBanner';
import { useFeaturedLawyers } from '../../hooks/queries/useSearchQuery';

import * as pApi from '../../api/endpoints/public';
import * as oApi from '../../api/endpoints/serviceOfferings';
import { usePublicMedia, usePublicPodcasts } from '../../hooks/queries/usePublicQuery';
import { ServiceOfferingCard } from '../components/ServiceOfferingCard';
import { CourseHighlightCard } from '../components/CourseHighlightCard';
import * as cApi from '../../api/endpoints/courses';
import { unwrap } from '../../api/types';

import { Skeleton } from '../../shared/components/ui/Skeleton';
import { Button } from '../../shared/components/ui/Button'; 
import { track } from '../../lib/analytics';
import { MediaCard } from '../../platform/pages/media/components/MediaCard';

// ✅ Reusable Section Header for that clean SaaS look
const SectionHeader = ({ title, subtitle, linkTo, linkText }) => (
  <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
    <div className="max-w-2xl">
      <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">{title}</h2>
      <p className="text-slate-500 mt-2 text-lg">{subtitle}</p>
    </div>
    {linkTo && (
      <Link to={linkTo}>
        <Button variant="outline" className="rounded-full shadow-sm bg-white hover:bg-slate-50 font-bold text-sm h-10 px-6">
          {linkText} <ArrowRight size={16} className="ml-2" />
        </Button>
      </Link>
    )}
  </div>
);

export default function HomePage() {
  const { t, i18n } = useTranslation();
  
  const { data: featured = [], isLoading } = useFeaturedLawyers(3);

  const { data: eventsData, isLoading: eventsLoading } = useQuery({
    queryKey: ['events', 'public', 'home'],
    queryFn: async () => unwrap(await pApi.listEventsPublic({ limit: 3 })),
  });
  const events = Array.isArray(eventsData) ? eventsData : eventsData?.items || [];

  const { data: servicesData, isLoading: servicesLoading } = useQuery({
    queryKey: ['public-offerings', 'home'],
    queryFn: async () => unwrap(await oApi.listOfferings({ limit: 3 })),
  });
  const services = Array.isArray(servicesData) ? servicesData : servicesData?.items || [];

  const { data: coursesData, isLoading: coursesLoading } = useQuery({
    queryKey: ['courses', 'home'],
    queryFn: async () => unwrap(await cApi.listPublicCourses({ limit: 3 })),
  });
  const courses = Array.isArray(coursesData) ? coursesData : coursesData?.items || [];

  const { data: mediaData, isLoading: mediaLoading } = usePublicMedia({ limit: 3 });
  const mediaList = Array.isArray(mediaData) ? mediaData : mediaData?.items || [];

  const { data: podcastsData, isLoading: podcastsLoading } = usePublicPodcasts({ limit: 3 });
  const podcastsList = Array.isArray(podcastsData) ? podcastsData : podcastsData?.items || [];

  useEffect(() => { track('view_home'); }, []);

  const steps = [
    { title: t('home.steps.search_title'),  text: t('home.steps.search_text') },
    { title: t('home.steps.choose_title'),  text: t('home.steps.choose_text') },
    { title: t('home.steps.connect_title'), text: t('home.steps.connect_text') },
    { title: t('home.steps.track_title'),   text: t('home.steps.track_text') },
  ];

  return (
    <>
      <SeoHead title={t('app.tagline')} description={t('home.hero_subtitle')} jsonLd={{ '@context': 'https://schema.org', '@type': 'Organization', name: t('app.name'), url: 'https://catchyfinote.com', description: t('about.mission_text'), logo: 'https://catchyfinote.com/logo.svg' }} />
      
      {/* 1. Hero & Social Proof */}
      <Hero />
      <PlatformStats />

      {/* 2. Featured Lawyers */}
      {featured.length > 0 && (
        <section className="py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <SectionHeader 
              title={t('home.featured_title')} 
              subtitle={t('home.featured_subtitle')} 
              linkTo="/find-lawyer" 
              linkText={t('common.findMore')} 
            />
            
            {isLoading ? (
              <div className="grid gap-6 md:grid-cols-3">{[1,2,3].map(i => <Skeleton key={i} className="h-[380px] rounded-3xl" />)}</div>
            ) : (
              <div className="grid gap-6 md:grid-cols-3">{featured.map((l) => <LawyerPublicCard key={l.id || l._id} lawyer={l} />)}</div>
            )}
          </div>
        </section>
      )}

      {/* 3. Fixed-Price Legal Services */}
      {services.length > 0 && (
        <section className="py-20 bg-slate-50 border-t border-slate-200/60">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <SectionHeader 
              title={t('home.services_title')} 
              subtitle={t('home.services_subtitle')} 
              linkTo="/services" 
              linkText={t('home.view_all_services')} 
            />

            {servicesLoading ? (
              <div className="grid gap-6 md:grid-cols-3">{[1,2,3].map(i => <Skeleton key={i} className="h-72 rounded-3xl" />)}</div>
            ) : (
              <div className="grid gap-6 md:grid-cols-3">{services.map((s) => <ServiceOfferingCard key={s._id} offering={s} />)}</div>
            )}
          </div>
        </section>
      )}

      {/* 4. Legal Courses */}
      {courses.length > 0 && (
        <section className="py-20 bg-white border-t border-slate-200/60">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <SectionHeader
              title={t('home.courses_title')}
              subtitle={t('home.courses_subtitle')}
              linkTo="/courses"
              linkText={t('home.view_all_courses')}
            />

            {coursesLoading ? (
              <div className="grid gap-6 md:grid-cols-3">{[1,2,3].map(i => <Skeleton key={i} className="h-80 rounded-3xl" />)}</div>
            ) : (
              <div className="grid gap-6 md:grid-cols-3">
                {courses.map((c) => <CourseHighlightCard key={c._id || c.id} course={c} />)}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 5. Common Legal Needs */}
      <SpecialtyTiles />

      {/* 5. Why Choose Us */}
      <WhyChooseGrid />

      {/* 6. How It Works */}
      <section className="py-20 bg-slate-50 border-t border-slate-200/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">{t('home.how_title')}</h2>
            <p className="text-slate-500 mt-2 text-lg">{t('home.how_subtitle')}</p>
          </div>
          <StepList steps={steps} />
        </div>
      </section>

      {/* 7. Upcoming Events (Redesigned) */}
      {events.length > 0 && (
        <section className="py-20 bg-white border-t border-slate-200/60">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <SectionHeader 
              title={t('home.events_title')} 
              subtitle={t('home.events_subtitle')} 
              linkTo="/events" 
              linkText={t('home.view_all_events')} 
            />
            
            {eventsLoading ? (
              <div className="grid gap-6 md:grid-cols-3">{[1,2,3].map(i => <Skeleton key={i} className="h-64 rounded-3xl" />)}</div>
            ) : (
              <div className="grid gap-6 md:grid-cols-3">
                {events.map((ev) => {
                  const eventDate = new Date(ev.start_at);
                  const locale = i18n.language === 'am' ? 'am-ET' : 'en-ET';
                  return (
                    <Link key={ev._id} to={`/events/${ev._id}`} className="group flex flex-col bg-white rounded-3xl border border-slate-200 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden">
                      
                      {/* Image / Banner Area */}
                      <div className="h-40 bg-slate-900 relative flex items-center justify-center overflow-hidden">
                        <div className="absolute inset-0 bg-gradient-to-br from-indigo-600 to-violet-800 opacity-90 group-hover:scale-105 transition-transform duration-500" />
                        <span className="relative z-10 text-white/20 text-4xl font-black uppercase tracking-widest">{t(`publicEvents.types.${ev.event_type}`, { defaultValue: ev.event_type })}</span>
                        
                        {/* Floating Date Badge */}
                        <div className="absolute top-4 right-4 bg-white/95 backdrop-blur-md rounded-xl p-2 text-center shadow-lg border border-white/20 min-w-[60px]">
                          <div className="text-[10px] font-extrabold text-rose-500 uppercase tracking-wider">{new Intl.DateTimeFormat(locale, { month: 'short' }).format(eventDate)}</div>
                          <div className="text-xl font-black text-slate-900 leading-none">{new Intl.DateTimeFormat(locale, { day: 'numeric' }).format(eventDate)}</div>
                        </div>
                      </div>

                      {/* Content Area */}
                      <div className="p-6 flex-1 flex flex-col">
                        <div className="flex items-center gap-2 text-xs text-indigo-600 font-bold mb-3 uppercase tracking-wider">
                          <Clock size={14} />
                          {new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(eventDate)}
                        </div>
                        <h3 className="font-bold text-lg text-slate-900 leading-snug group-hover:text-indigo-600 transition-colors line-clamp-2 mb-4">
                          {ev.title}
                        </h3>
                        
                        <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4">
                          <div className="flex items-center gap-2 text-sm text-slate-500 font-medium truncate pr-2">
                            {ev.mode === 'virtual' ? <Video size={16} className="text-slate-400 shrink-0" /> : <MapPin size={16} className="text-slate-400 shrink-0" />}
                            <span className="truncate">{ev.mode === 'virtual' ? t('publicEvents.online_event') : ev.venue?.address || t('publicEvents.venue_tba')}</span>
                          </div>
                          <span className="shrink-0 text-xs font-bold text-slate-700 bg-slate-100 px-3 py-1 rounded-full">
                            {ev.is_free ? t('publicEvents.free') : `${(ev.price_minor/100).toFixed(0)} ETB`}
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 8. Legal Media Hub */}
      {mediaList.length > 0 && (
        <section className="py-20 bg-slate-50 border-t border-slate-200/60">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <SectionHeader 
              title={t('home.media_title')} 
              subtitle={t('home.media_subtitle')} 
              linkTo="/media" 
              linkText={t('home.view_all_media')} 
            />

            {mediaLoading ? (
              <div className="grid gap-6 md:grid-cols-3">{[1,2,3].map(i => <Skeleton key={i} className="h-64 rounded-3xl" />)}</div>
            ) : (
              <div className="grid gap-6 md:grid-cols-3">
                {mediaList.map((m) => (
                  <MediaCard key={m._id} media={m} basePath="/media" />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 9. Legal Podcasts (Redesigned) */}
      {podcastsList.length > 0 && (
        <section className="py-20 bg-white border-t border-slate-200/60">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <SectionHeader 
              title={t('home.podcasts_title')} 
              subtitle={t('home.podcasts_subtitle')} 
              linkTo="/podcasts" 
              linkText={t('home.view_all_podcasts')} 
            />

            {podcastsLoading ? (
              <div className="grid gap-6 md:grid-cols-3">{[1,2,3].map(i => <Skeleton key={i} className="h-64 rounded-3xl" />)}</div>
            ) : (
              <div className="grid gap-6 md:grid-cols-3">
                {podcastsList.map((p) => (
                  <Link 
                    key={p._id} 
                    to={`/podcasts/${p._id}`} 
                    className="group relative flex flex-col bg-slate-900 rounded-3xl overflow-hidden shadow-md hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 h-72"
                  >
                    {/* Background Image / Gradient */}
                    {p.cover_image_url ? (
                      <img src={p.cover_image_url} alt={p.title} className="absolute inset-0 w-full h-full object-cover opacity-60 group-hover:opacity-40 group-hover:scale-105 transition-all duration-700" />
                    ) : (
                      <div className="absolute inset-0 bg-gradient-to-br from-slate-800 to-slate-950" />
                    )}
                    
                    {/* Overlay Gradient for Text Legibility */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />

                    {/* Play Button Overlay */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/30 opacity-0 group-hover:opacity-100 scale-75 group-hover:scale-100 transition-all duration-300 shadow-xl">
                        <PlayCircle size={32} className="text-white fill-white/20" />
                      </div>
                    </div>

                    {/* Content */}
                    <div className="relative z-10 mt-auto p-6">
                      <div className="flex items-center gap-2 text-[10px] font-bold text-amber-400 uppercase tracking-wider mb-2">
                        <Mic2 size={12} /> Legal Podcast
                      </div>
                      <h3 className="font-extrabold text-white text-xl leading-tight line-clamp-2">
                        {p.title}
                      </h3>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 10. Final CTA */}
      <CtaBanner title={t('home.cta_title')} ctaLabel={t('home.cta_button')} />
    </>
  );
}
