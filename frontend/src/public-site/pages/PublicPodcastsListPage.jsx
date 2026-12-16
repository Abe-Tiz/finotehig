import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { SeoHead } from '../../public-site/components/SeoHead';
import * as pApi from '../../api/endpoints/public';
import { unwrap } from '../../api/types';
import { Input } from '../../shared/components/ui/Input';
import { Search, Mic2, Sparkles } from 'lucide-react';
import { PodcastCard } from '../../platform/pages/media/components/PodcastCard';
import { PublicPageHero } from '../components/PublicPageHero';

// Custom Premium Rolling Loader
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

export default function PublicPodcastsListPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['public-podcasts-list'],
    queryFn: async () => unwrap(await pApi.listPodcastsPublic({ limit: 50 })),
  });

  const podcasts = useMemo(() => {
    let list = [];
    if (Array.isArray(data)) list = data;
    else if (Array.isArray(data?.items)) list = data.items;
    else if (Array.isArray(data?.data)) list = data.data;
    return list;
  }, [data]);

  const filteredPodcasts = useMemo(() => {
    if (!search) return podcasts;
    const lowerSearch = search.toLowerCase();
    return podcasts.filter(p => 
      p.title?.toLowerCase().includes(lowerSearch) || 
      p.description?.toLowerCase().includes(lowerSearch)
    );
  }, [podcasts, search]);

  return (
    <>
      <SeoHead title={t('publicPodcasts.seo_title')} description={t('publicPodcasts.seo_description')} />
      
      <PublicPageHero tone="dark" eyebrow={t('publicPodcasts.eyebrow')} title={t('publicPodcasts.title')} subtitle={t('publicPodcasts.subtitle')}>
        <div className="w-full max-w-2xl">
          <label htmlFor="podcast-search" className="sr-only">{t('publicPodcasts.search')}</label>
          <div className="flex items-center rounded-xl bg-white p-2 shadow-lg focus-within:ring-4 focus-within:ring-brand-500/30">
            <Search aria-hidden="true" className="ml-3 shrink-0 text-ink-500" size={20} />
            <Input
              id="podcast-search"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={t('publicPodcasts.search')}
              className="h-12 border-0 bg-transparent text-navy-900 shadow-none focus-visible:ring-0"
            />
          </div>
        </div>
      </PublicPageHero>

      {/* ✅ Podcast 3-Column Grid Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 min-h-[50vh] bg-ink-50">
        
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-32 animate-fade-up">
            <RollingLoader />
            <p role="status" className="mt-8 text-ink-500 font-bold tracking-widest text-sm uppercase animate-pulse">{t('publicPodcasts.loading')}</p>
          </div>
        ) : isError ? (
          <div role="alert" className="mx-auto max-w-2xl rounded-3xl border border-rose-200 bg-white p-10 text-center">
            <h2 className="text-xl font-bold text-navy-900">{t('publicPodcasts.load_error')}</h2>
            <button type="button" onClick={() => refetch()} className="mt-4 font-semibold text-brand-700 hover:underline">{t('publicPodcasts.retry')}</button>
          </div>
        ) : filteredPodcasts.length > 0 ? (
          <>
            <div className="mb-6 flex items-center justify-between animate-fade-up">
              <p className="text-sm font-medium text-ink-500 flex items-center gap-2">
                <Sparkles size={16} className="text-brand-700" />
                {t('publicPodcasts.results_count', { count: filteredPodcasts.length })}
              </p>
            </div>

            {/* ✅ Perfect 3-column layout */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {filteredPodcasts.map((p, idx) => (
                <div 
                  key={p._id} 
                  className="animate-fade-up h-full"
                  style={{ animationDelay: `${idx * 100}ms` }}
                >
                  <PodcastCard podcast={p} basePath="/podcasts" t={t} />
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="text-center py-32 bg-white rounded-3xl border-2 border-dashed border-ink-200 max-w-2xl mx-auto animate-fade-up">
            <div className="w-20 h-20 mx-auto bg-ink-100 rounded-full flex items-center justify-center mb-6">
              <Mic2 className="text-ink-500" size={32} />
            </div>
            <h3 className="text-2xl font-bold text-navy-900 mb-2">{t('publicPodcasts.no_results')}</h3>
            <p className="text-ink-500 max-w-md mx-auto mb-6">
              {t('publicPodcasts.no_results_hint')}
            </p>
            <button 
              onClick={() => setSearch('')}
              className="text-brand-700 font-bold hover:text-brand-700 hover:underline transition-all"
            >
              {t('publicPodcasts.clear_search')}
            </button>
          </div>
        )}
      </section>
    </>
  );
}
