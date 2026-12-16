import { useState } from 'react';
import { usePublicPodcasts, useMediaCategories } from '../../../hooks/queries/useMediaQuery';
import { PodcastCard } from './components/PodcastCard';
import { Spinner } from '../../../shared/components/ui/Spinner';
import { Input } from '../../../shared/components/ui/Input';
import { Mic2, Search, Filter, X } from 'lucide-react';

export default function PodcastsPage() {
  // Filter States
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [language, setLanguage] = useState('');

  // Fetch categories for the dropdown
  const { data: categories, isLoading: isLoadingCategories } = useMediaCategories();

  // ✅ Pass filters to the hook
  const { data: rawPodcasts, isLoading } = usePublicPodcasts({ 
    search, 
    category_id: categoryId, 
    language 
  });

  const podcasts = Array.isArray(rawPodcasts) ? rawPodcasts : rawPodcasts?.items || [];
  const categoryList = Array.isArray(categories) ? categories : categories?.items || [];

  // Helper to check if any filter is active
  const hasActiveFilters = search || categoryId || language;
  
  const clearFilters = () => {
    setSearch('');
    setCategoryId('');
    setLanguage('');
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* HEADER */}
      <header className="bg-gradient-to-r from-brand-900 to-brand-600 rounded-3xl p-10 text-white relative overflow-hidden">
        <div className="relative z-10 max-w-xl">
          <Mic2 size={48} className="text-white/50 mb-4" />
          <h1 className="text-4xl font-extrabold mb-4">Legal Podcasts</h1>
          <p className="text-lg text-brand-100">Listen to expert legal analysis, interviews, and case studies on the go.</p>
        </div>
        <Mic2 size={300} className="absolute -right-10 -bottom-20 text-white/5 pointer-events-none" />
      </header>

      {/* FILTER BAR */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
        
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <Input 
            value={search} 
            onChange={e => setSearch(e.target.value)} 
            placeholder="Search podcasts..." 
            className="pl-9 h-10 bg-slate-50 border-transparent focus:bg-white focus:border-brand-500" 
          />
        </div>

        {/* Category Dropdown */}
        <div className="w-full sm:w-48 relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <select 
            className="w-full h-10 pl-9 pr-8 rounded-md border-transparent bg-slate-50 focus:bg-white focus:border-brand-500 text-sm font-medium text-slate-700 outline-none cursor-pointer appearance-none"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            disabled={isLoadingCategories}
          >
            <option value="">All Categories</option>
            {categoryList.map(c => (
              <option key={c._id || c.id} value={c._id || c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">▼</div>
        </div>

        {/* Language Dropdown */}
        <div className="w-full sm:w-40">
          <select 
            className="w-full h-10 px-3 rounded-md border-transparent bg-slate-50 focus:bg-white focus:border-brand-500 text-sm font-medium text-slate-700 outline-none cursor-pointer appearance-none"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option value="">All Languages</option>
            <option value="en">English</option>
            <option value="am">Amharic</option>
            {/* Add more languages as needed */}
          </select>
        </div>

        {/* Clear Filters Button */}
        {hasActiveFilters && (
          <button 
            onClick={clearFilters}
            className="flex items-center justify-center gap-1 h-10 px-3 text-sm font-bold text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
            title="Clear all filters"
          >
            <X size={16} /> Clear
          </button>
        )}
      </div>

      {/* RESULTS */}
      {isLoading ? (
        <div className="py-20 flex justify-center"><Spinner size={48} /></div>
      ) : podcasts.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {podcasts.map((p, i) => <PodcastCard key={p?._id || i} podcast={p} />)}
        </div>
      ) : (
        <div className="text-center py-20 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
          <Mic2 className="mx-auto text-slate-300 mb-4" size={48} />
          <h3 className="text-lg font-bold text-slate-700">No podcasts found</h3>
          <p className="text-slate-500 mt-1">
            {hasActiveFilters 
              ? "No podcasts match your current filters. Try adjusting your search."
              : "No podcasts have been published yet. Check back later!"}
          </p>
          {hasActiveFilters && (
            <button onClick={clearFilters} className="inline-block mt-4 text-brand-700 font-bold hover:underline">
              Clear Filters →
            </button>
          )}
        </div>
      )}
    </div>
  );
}