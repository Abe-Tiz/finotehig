import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { SeoHead } from '../../components/SeoHead';
import * as pApi from '../../../api/endpoints/public';
import { unwrap } from '../../../api/types';
import { Input } from '../../../shared/components/ui/Input';
// import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { Search, PlayCircle, Video, FileText, Headphones, Library } from 'lucide-react';
import { MediaCard } from '../../../platform/pages/media/components/MediaCard';
import { Spinner } from '../../../shared/components/ui';
import { useTranslation } from 'react-i18next';
import { PublicPageHero } from '../../components/PublicPageHero';

export default function PublicMediaPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['media', 'public', search],
    queryFn: async () => unwrap(await pApi.listMediaPublic({ search })),
  });

  // Robust array extraction
  const mediaList = useMemo(() => {
    let list = [];
    if (Array.isArray(data)) list = data;
    else if (Array.isArray(data?.items)) list = data.items;
    else if (Array.isArray(data?.data)) list = data.data;
    return list;
  }, [data]);

  //  Filter based on selected category
  const filteredMedia = useMemo(() => {
    if (activeCategory === 'all') return mediaList;
    return mediaList.filter(m => m.content_type === activeCategory);
  }, [mediaList, activeCategory]);

  // Categories definition
  const categories = [
    { id: 'all', label: t('publicMedia.all'), icon: Library },
    { id: 'video', label: t('publicMedia.videos'), icon: Video },
    { id: 'article', label: t('publicMedia.articles'), icon: FileText },
    { id: 'audio', label: t('publicMedia.audio'), icon: Headphones },
  ];

  return (
    <>
      <SeoHead title={t('publicMedia.title')} description={t('publicMedia.subtitle')} />
      
      {/*  1. Immersive Hero Section */}
      <PublicPageHero tone="dark" eyebrow={t('publicMedia.eyebrow')} title={t('publicMedia.title')} subtitle={t('publicMedia.subtitle')}>
        <div className="relative w-full max-w-2xl rounded-2xl bg-white p-2 shadow-xl">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-ink-500" size={18} aria-hidden="true" />
          <Input aria-label={t('publicMedia.search_placeholder')} value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('publicMedia.search_placeholder')} className="h-12 border-0 bg-transparent pl-11 text-base text-navy-900 shadow-none focus-visible:ring-2 focus-visible:ring-brand-500" />
        </div>
      </PublicPageHero>

      {/*  2. Sticky Filter Bar */}
      <div className="sticky top-[64px] z-30 bg-white/90 backdrop-blur-md border-b border-ink-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 overflow-x-auto py-4 scrollbar-hide">
            {categories.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  type="button"
                  aria-pressed={isActive}
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold whitespace-nowrap transition-all duration-300 ${
                    isActive 
                      ? 'bg-navy-900 text-white shadow-md' 
                      : 'bg-ink-100 text-ink-600 hover:bg-ink-200'
                  }`}
                >
                  <Icon size={16} /> {cat.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. Media Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 min-h-[50vh] bg-ink-50">
        
        {isLoading ? (
          
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <Spinner key={i} size={40} />
            ))}
          </div>
        ) : isError ? (
          <div role="alert" className="mx-auto max-w-2xl rounded-3xl border border-rose-200 bg-white p-10 text-center">
            <h2 className="text-xl font-bold text-navy-900">{t('publicMedia.load_error')}</h2>
            <button type="button" onClick={() => refetch()} className="mt-4 font-semibold text-brand-700 hover:underline">{t('publicMedia.retry')}</button>
          </div>
        ) : filteredMedia.length > 0 ? (
          <>
            {/* Optional: Results count */}
            <div className="mb-6 flex items-center justify-between">
              <p className="text-sm font-medium text-ink-500">
                {t('publicMedia.results_count', { count: filteredMedia.length })}
              </p>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {filteredMedia.map((m) => (
                <MediaCard key={m._id} media={m} basePath="/media" />
              ))}
            </div>
          </>
        ) : (
          // Beautiful Empty State
          <div className="text-center py-32 bg-white rounded-3xl border-2 border-dashed border-ink-200 max-w-2xl mx-auto">
            <div className="w-20 h-20 mx-auto bg-ink-100 rounded-full flex items-center justify-center mb-6">
              <Search className="text-ink-500" size={32} />
            </div>
            <h3 className="text-2xl font-bold text-navy-900 mb-2">{t('publicMedia.no_results')}</h3>
            <p className="text-ink-500 max-w-md mx-auto mb-6">
              {t('publicMedia.no_results_hint')}
            </p>
            <button 
              onClick={() => { setSearch(''); setActiveCategory('all'); }}
              className="text-brand-700 font-bold hover:text-brand-700 hover:underline"
            >
              {t('publicMedia.clear_filters')}
            </button>
          </div>
        )}
      </section>
    </>
  );
}
