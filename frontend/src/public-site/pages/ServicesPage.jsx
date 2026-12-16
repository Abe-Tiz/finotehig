import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { SeoHead } from '../components/SeoHead';
import { ServiceOfferingCard } from '../components/ServiceOfferingCard';
import { ServiceCategoryFilter } from '../components/ServiceCategoryFilter';
import * as oApi from '../../api/endpoints/serviceOfferings';
import { unwrap } from '../../api/types';
import { Spinner } from '../../shared/components/ui';
import { Search, Briefcase, Filter } from 'lucide-react';
import { PublicPageHero } from '../components/PublicPageHero';

export default function ServicesPage() {
  const { t } = useTranslation();
  const [category, setCategory] = useState('');
  const [q, setQ] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['public-offerings', { q }],
    queryFn: async () => unwrap(await oApi.listOfferings(q ? { search: q } : {})),
  });

  // 1. Robust array extraction
  const offerings = useMemo(() => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.items)) return data.items;
    if (Array.isArray(data?.data)) return data.data;
    return [];
  }, [data]);

  // 2. Filter offerings based on category
  const filteredOfferings = useMemo(() => {
    if (!category) return offerings;
    
    const lowerCat = category.toLowerCase();
    return offerings.filter(o => 
      o.title?.toLowerCase().includes(lowerCat) || 
      o.description?.toLowerCase().includes(lowerCat)
    );
  }, [offerings, category]);

  return (
    <>
      <SeoHead title={t('services.title')} description={t('services.subtitle')} />
      
      <PublicPageHero tone="dark" eyebrow={t('services.eyebrow')} title={t('services.title')} subtitle={t('services.subtitle')}>
        <div className="relative w-full max-w-2xl rounded-2xl bg-white p-2 shadow-xl">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-ink-500" size={19} aria-hidden="true" />
          <input
            aria-label={t('services.search_placeholder')}
            className="h-12 w-full rounded-xl border-0 bg-transparent pl-11 pr-4 text-base text-navy-900 outline-none placeholder:text-ink-500 focus:ring-2 focus:ring-brand-500"
            placeholder={t('services.search_placeholder')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </PublicPageHero>

      {/* 2. Filter Bar */}
      <div className="sticky top-[64px] z-30 bg-white/90 backdrop-blur-md border-b border-ink-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center gap-4 overflow-x-auto scrollbar-hide">
          <div id="service-category-label" className="flex items-center gap-2 text-ink-500 font-bold text-sm shrink-0">
            <Filter size={16} /> {t('services.filter_by', 'Filter by:')}
          </div>
          <div className="flex-1">
            <ServiceCategoryFilter 
              value={category} 
              onChange={setCategory}
              categories={[
                'Contract Drafting', 'Legal Opinion', 'Business Registration', 
                'Document Review', 'Representation', 'Mediation', 
                'Land & Property', 'Labor Dispute'
              ]} 
            />
          </div>
        </div>
      </div>

      {/* 3. Services Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 min-h-[50vh] bg-ink-50">
        
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-32">
            <Spinner size={48} />
            <p className="mt-4 text-ink-500 font-bold tracking-wide">{t('services.loading', 'Loading services…')}</p>
          </div>
        ) : isError ? (
          <div role="alert" className="mx-auto max-w-2xl rounded-3xl border border-rose-200 bg-white p-10 text-center">
            <h2 className="text-xl font-bold text-navy-900">{t('services.load_error')}</h2>
            <button type="button" onClick={() => refetch()} className="mt-4 font-semibold text-brand-700 hover:underline">{t('services.retry')}</button>
          </div>
        ) : filteredOfferings.length === 0 ? (
          <div className="text-center py-32 bg-white rounded-3xl border-2 border-dashed border-ink-200 max-w-2xl mx-auto">
            <div className="w-20 h-20 mx-auto bg-ink-100 rounded-full flex items-center justify-center mb-6">
              <Briefcase className="text-ink-500" size={32} />
            </div>
            <h3 className="text-2xl font-bold text-navy-900 mb-2">{t('services.no_results')}</h3>
            <p className="text-ink-500 max-w-md mx-auto mb-6">
              {q || category 
                ? t('services.no_results_hint')
                : t('services.empty')}
            </p>
            {(q || category) && (
              <button 
                onClick={() => { setQ(''); setCategory(''); }}
                className="text-brand-700 font-bold hover:text-brand-700 hover:underline"
              >
                {t('services.clear_filters')}
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="mb-6 flex items-center justify-between">
              <p className="text-sm font-medium text-ink-500">
                {t('services.result_count', { count: filteredOfferings.length, defaultValue: `Showing ${filteredOfferings.length} services` })}
              </p>
            </div>
            
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredOfferings.map((o) => (
                <ServiceOfferingCard key={o._id} offering={o} />
              ))}
            </div>
          </>
        )}
      </section>
    </>
  );
}
