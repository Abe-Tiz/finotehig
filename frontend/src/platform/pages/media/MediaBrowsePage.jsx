import { useState } from 'react';
import { Link } from 'react-router-dom';
// ✅ Imported useMediaCategories
import { usePublicMedia, useMediaCategories } from '../../../hooks/queries/useMediaQuery';
import { useAuthStore } from '../../../store/authStore'; 
import { MediaCard } from './components/MediaCard';
import { Spinner } from '../../../shared/components/ui/Spinner';
import { Input } from '../../../shared/components/ui/Input';
import { Search, PlayCircle, Video, Filter, X } from 'lucide-react';

export default function MediaBrowsePage() {
  // Filter States
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [contentType, setContentType] = useState('');

  // ✅ Fetch categories for the dropdown
  const { data: categories, isLoading: isLoadingCategories } = useMediaCategories();

  // ✅ Pass all filters to the API hook
  const { data: rawMedia, isLoading } = usePublicMedia({ 
    search, 
    category_id: categoryId, 
    content_type: contentType 
  });

  const roles = useAuthStore((state) => state.roles);
  const isLawyer = roles?.includes('lawyer') || roles?.includes('admin');

  console.log("[PAGE] Raw Media:", rawMedia);
  console.log("[PAGE] Categories:", categories);

  const mediaList = Array.isArray(rawMedia) ? rawMedia : rawMedia?.items || [];
  const categoryList = Array.isArray(categories) ? categories : categories?.items || [];

  // Helper to check if any filter is active
  const hasActiveFilters = search || categoryId || contentType;
  
  const clearFilters = () => {
    setSearch('');
    setCategoryId('');
    setContentType('');
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <header className="flex justify-between items-center">
        <h1 className="text-3xl font-extrabold text-navy-900 flex items-center gap-3">
          <PlayCircle className="text-brand-700" size={32} /> Legal Media Hub
        </h1>
        
        {isLawyer && (
          <Link to="/app/media/new">
            <button className="bg-brand-500 hover:bg-brand-600 text-white px-4 py-2 rounded-lg font-bold text-sm">
              Upload Media
            </button>
          </Link>
        )}
      </header>
      
      {/*  FILTER BAR */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
        
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <Input 
            value={search} 
            onChange={e => setSearch(e.target.value)} 
            placeholder="Search titles or keywords..." 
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
          {/* Custom dropdown arrow */}
          <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
            ▼
          </div>
        </div>

        {/* Content Type Dropdown */}
        <div className="w-full sm:w-40">
          <select 
            className="w-full h-10 px-3 rounded-md border-transparent bg-slate-50 focus:bg-white focus:border-brand-500 text-sm font-medium text-slate-700 outline-none cursor-pointer appearance-none"
            value={contentType}
            onChange={(e) => setContentType(e.target.value)}
          >
            <option value="">All Types</option>
            <option value="video">Videos</option>
            <option value="audio">Audio</option>
            <option value="article">Articles</option>
          </select>
        </div>

        {/* Clear Filters Button (Only shows if a filter is active) */}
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

      {isLoading ? (
        <div className="py-20 flex justify-center"><Spinner size={48} /></div>
      ) : mediaList.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {mediaList.map((m, i) => <MediaCard key={m?._id || i} media={m} />)}
        </div>
      ) : (
        <div className="text-center py-24 bg-slate-50 rounded-3xl border border-dashed border-slate-200">
          <Video className="mx-auto text-slate-300 mb-4" size={48} />
          <h3 className="text-lg font-bold text-slate-700">No results found</h3>
          
          <p className="text-slate-500 mt-1 max-w-md mx-auto">
            {hasActiveFilters 
              ? "No media matches your current filters. Try adjusting your search or category."
              : isLawyer 
                ? "You haven't uploaded any videos, audio, or articles. Create your first piece of content to see it here!"
                : "There are no videos, audio, or articles available at the moment. Please check back later."}
          </p>

          {/* Show clear filters button in empty state */}
          {hasActiveFilters ? (
            <button onClick={clearFilters} className="inline-block mt-6 text-brand-700 font-bold hover:underline">
              Clear Filters →
            </button>
          ) : isLawyer ? (
            <Link to="/app/media/new" className="inline-block mt-6">
               <span className="text-brand-700 font-bold hover:underline">Create Media Now →</span>
            </Link>
          ) : null}
        </div>
      )}
    </div>
  );
}