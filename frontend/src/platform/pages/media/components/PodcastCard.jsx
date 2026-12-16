import { Link } from 'react-router-dom';
import { Mic2, Globe, ArrowRight } from 'lucide-react';

export function PodcastCard({ podcast, basePath = '/app/media/podcasts', t }) {
  if (!podcast) return null;

  return (
    <Link 
      to={`${basePath}/${podcast._id}`} 
      className="group flex flex-col h-full bg-white rounded-3xl border border-ink-200 shadow-sm hover:shadow-2xl hover:border-brand-300 hover:-translate-y-1 transition-all duration-500 overflow-hidden"
    >
      {/* Cover Image Area */}
      <div className="relative aspect-square bg-gradient-to-br from-brand-500 to-brand-900 flex items-center justify-center p-6 text-center overflow-hidden shrink-0">
        {podcast?.cover_image_url ? (
          <img 
            src={podcast.cover_image_url} 
            alt={podcast.title} 
            className="absolute inset-0 w-full h-full object-cover opacity-60 group-hover:opacity-80 group-hover:scale-105 transition-all duration-700" 
          />
        ) : null}
        
        <div className="relative z-10 flex flex-col items-center">
          <Mic2 size={40} className="text-white/50 mb-3 group-hover:scale-110 transition-transform duration-500" />
          <h3 className="font-extrabold text-white text-xl leading-tight line-clamp-2 drop-shadow-md">
            {podcast?.title}
          </h3>
        </div>
      </div>

      {/* Body & Description Area */}
      <div className="p-5 flex flex-col flex-1 bg-white">
        {podcast?.cover_image_url && (
          <h3 className="font-bold text-navy-900 text-lg leading-tight line-clamp-2 mb-2 group-hover:text-brand-700 transition-colors">
            {podcast.title}
          </h3>
        )}
        
        <p className="text-sm text-ink-500 line-clamp-2 leading-relaxed mb-4 flex-1">
          {podcast.description || t?.('publicPodcasts.card_fallback') || 'Listen to this podcast series for legal information and learning.'}
        </p>

        {/* Footer Area */}
        <div className="mt-auto flex items-center justify-between text-xs font-bold pt-4 border-t border-ink-100">
          <span className="flex items-center gap-1.5 capitalize text-ink-500 bg-ink-50 px-2.5 py-1 rounded-md">
            <Globe size={14} /> {podcast?.language || 'en'}
          </span>
          <span className="text-brand-700 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
            {t?.('publicPodcasts.listen') || 'Listen'} <ArrowRight size={14} />
          </span>
        </div>
      </div>
    </Link>
  );
}
