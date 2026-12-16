import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { SeoHead } from '../../components/SeoHead';
import * as pApi from '../../../api/endpoints/public';
import { unwrap } from '../../../api/types';
import { Spinner } from '../../../shared/components/ui/Spinner';
import { ArrowLeft, Clock, Mic2, Share2, PlayCircle } from 'lucide-react';
import toast from 'react-hot-toast';

export default function PublicPodcastPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  
  const { data, isLoading, isError } = useQuery({
    queryKey: ['podcast', id],
    queryFn: async () => unwrap(await pApi.getPodcastPublic(id)),
    enabled: Boolean(id),
  });

  if (isError) {
    return <div role="alert" className="mx-auto max-w-2xl px-4 py-20 text-center text-rose-600">{t('publicPodcasts.load_error')}</div>;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-ink-50 flex items-center justify-center">
        <Spinner size={48} />
      </div>
    );
  }
  
  const podcast = data?.podcast || data;
  const episodes = data?.episodes || podcast?.episodes || [];
  
  if (!podcast) return <div className="mx-auto max-w-2xl px-4 py-20 text-center text-ink-500">{t('publicPodcasts.not_found')}</div>;

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success(t('publicPodcasts.link_copied'));
    } catch {
      toast.error(t('publicPodcasts.share_failed'));
    }
  };

  return (
    <>
      <SeoHead title={podcast.title} description={podcast.description} />
      
      {/*✅ 1. Immersive Hero Section (Consistent Theme) */}
      <section className="relative bg-navy-900 pt-12 pb-24 overflow-hidden">
        {/* Blurred Cover Background */}
        <div className="absolute inset-0 opacity-20">
          {podcast.cover_image_url && (
            <img src={podcast.cover_image_url} className="w-full h-full object-cover blur-3xl scale-110" alt="" aria-hidden="true" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-navy-900 via-navy-900/80 to-transparent" />
        </div>

        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 animate-fade-up">
          <div className="flex justify-between items-center mb-8">
            <Link to="/podcasts" className="text-sm font-bold text-ink-200 hover:text-white flex items-center gap-2 transition-colors">
              <ArrowLeft size={16} /> {t('publicPodcasts.back')}
            </Link>
            <button type="button" onClick={handleShare} className="text-sm font-bold text-ink-200 hover:text-white flex items-center gap-2 transition-colors bg-white/10 hover:bg-white/20 px-4 py-2 rounded-full backdrop-blur-md">
              <Share2 size={16} /> {t('publicPodcasts.share')}
            </button>
          </div>

          <div className="flex flex-col md:flex-row items-center md:items-end gap-8 md:gap-12">
            {/* Cover Art */}
            <div className="w-56 h-56 md:w-64 md:h-64 rounded-2xl overflow-hidden shrink-0 shadow-2xl border border-white/10 group">
              {podcast.cover_image_url ? (
                <img src={podcast.cover_image_url} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out" alt={t('publicPodcasts.cover_alt', { title: podcast.title })} />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-brand-500 to-brand-900 flex items-center justify-center transition-transform duration-700 group-hover:scale-105">
                  <Mic2 size={64} className="text-white/50" />
                </div>
              )}
            </div>

            {/* Podcast Info */}
            <div className="text-center md:text-left flex-1 text-white">
              <span className="inline-block px-3 py-1 bg-brand-500/20 text-brand-300 text-xs font-bold rounded-full uppercase tracking-widest mb-4 border border-brand-500/30">
                {t('publicPodcasts.series')}
              </span>
              <h1 className="text-4xl md:text-6xl font-extrabold mb-4 leading-tight tracking-tight">{podcast.title}</h1>
              <p className="text-ink-200 text-lg max-w-2xl line-clamp-3 mb-6">{podcast.description}</p>
              
              <div className="flex items-center justify-center md:justify-start gap-4 text-sm font-bold">
                <span className="text-white">{t('publicPodcasts.episode_count', { count: episodes.length })}</span>
                <span className="text-ink-500">•</span>
                <span className="text-brand-400">{t('publicPodcasts.episode_library')}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/*  2. Episodes List Section (Upgraded UI) */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 relative z-20 pb-20">
        <div className="bg-white rounded-3xl shadow-xl border border-ink-200 overflow-hidden animate-fade-up" style={{ animationDelay: '100ms' }}>
          
          <div className="p-6 sm:p-8 border-b border-ink-100 bg-ink-50/50 flex items-center justify-between">
            <h2 className="text-xl font-bold text-navy-900 flex items-center gap-2">
              <PlayCircle className="text-brand-700" /> {t('publicPodcasts.all_episodes')}
            </h2>
            <span className="text-sm font-bold text-ink-500 bg-white px-3 py-1 rounded-lg border border-ink-200 shadow-sm">
              {t('publicPodcasts.episode_total', { count: episodes.length })}
            </span>
          </div>

          <div className="divide-y divide-ink-100">
            {episodes.length > 0 ? (
              episodes.map((e, idx) => (
                <div 
                  key={e._id || idx} 
                  //  Premium Hover State for Episode Cards
                  className="group p-6 sm:p-8 hover:bg-ink-50/80 transition-all duration-300 flex flex-col md:flex-row gap-6 items-center animate-fade-up"
                  style={{ animationDelay: `${150 + (idx * 50)}ms` }}
                >
                  
                  {/* Episode Info */}
                  <div className="flex gap-5 items-start flex-1 w-full">
                    <div className="text-3xl font-black text-ink-200 w-10 shrink-0 mt-1 group-hover:text-brand-300 transition-colors">
                      {String(e.episode_number || (idx + 1)).padStart(2, '0')}
                    </div>
                    <div>
                      <h3 className="font-bold text-navy-900 text-lg leading-snug group-hover:text-brand-700 transition-colors">{e.title}</h3>
                      <p className="text-sm text-ink-500 mt-2 line-clamp-2 leading-relaxed">{e.description}</p>
                      <div className="text-xs font-bold text-ink-500 mt-3 flex items-center gap-1.5">
                        <Clock size={14} className="group-hover:rotate-180 transition-transform duration-500" aria-hidden="true" /> 
                        {t('publicPodcasts.duration_minutes', { count: Math.floor((e.duration_seconds || 0) / 60) })}
                      </div>
                    </div>
                  </div>

                  {/* Audio Player (Glassmorphism styled) */}
                  {e.audio_url && (
                    <div className="w-full md:w-80 shrink-0 bg-white p-2.5 rounded-2xl border border-ink-200 shadow-sm group-hover:border-brand-300 group-hover:shadow-md transition-all">
                      <audio controls aria-label={t('publicPodcasts.play_episode', { title: e.title })} className="w-full h-10 outline-none" src={e.audio_url} />
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="text-center py-24 bg-white animate-fade-up">
                <Mic2 size={48} className="mx-auto text-ink-300 mb-4 animate-pulse" />
                <h3 className="text-lg font-bold text-navy-900">{t('publicPodcasts.no_episodes')}</h3>
                <p className="text-ink-500 mt-1">{t('publicPodcasts.no_episodes_hint')}</p>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
