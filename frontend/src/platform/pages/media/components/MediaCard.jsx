import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PlayCircle, Eye, Headphones, FileText, ArrowRight, Video } from 'lucide-react';

export function MediaCard({ media, basePath = '/app/media' }) {
  const { t, i18n } = useTranslation();
  if (!media) return null;

  const getIcon = () => {
    if (media.content_type === 'video') return <PlayCircle size={24} />;
    if (media.content_type === 'audio') return <Headphones size={24} />;
    return <FileText size={24} />;
  };

  const getLargeIcon = () => {
    if (media.content_type === 'video') return <PlayCircle size={32} />;
    if (media.content_type === 'audio') return <Headphones size={32} />;
    return <FileText size={32} />;
  };

  const linkTo = `${basePath}/${media._id || media.id}`;

  return (
    <Link to={linkTo} className="group block bg-white rounded-2xl border border-ink-200 shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden h-full flex flex-col">
      
      {/* ✅ FIXED: Default theme now uses the brand gradient (orange to dark brown) */}
      <div className="h-40 bg-gradient-to-br from-brand-500 to-brand-900 flex flex-col items-center justify-center p-6 text-center relative overflow-hidden shrink-0">
        {media.thumbnail_url ? (
          <img 
            src={media.thumbnail_url} 
            alt={media.title} 
            className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
          />
        ) : (
          <div className="relative z-10 flex flex-col items-center">
            <div className="text-white/50 mb-2">
              {getLargeIcon()}
            </div>
            <h3 className="font-extrabold text-white text-lg leading-tight line-clamp-2">
              {media.title}
            </h3>
          </div>
        )}
        
        {/* Type Badge */}
        <div className="absolute top-3 left-3 bg-black/60 backdrop-blur-md text-white text-[10px] font-bold px-2 py-1 rounded-md uppercase tracking-wider flex items-center gap-1 z-10">
          {media.content_type === 'article' ? <FileText size={12} /> : <Video size={12} />} {t(`publicMedia.${media.content_type === 'video' ? 'videos' : media.content_type === 'article' ? 'articles' : media.content_type === 'audio' ? 'audio' : 'all'}`)}
        </div>
      </div>

      {/* Card Body */}
      <div className="p-5 flex flex-col flex-1">
        <h3 className="font-bold text-navy-900 line-clamp-2 group-hover:text-brand-700 transition-colors mb-3">
          {media.title}
        </h3>
        
        <div className="mt-auto flex items-center justify-between text-xs text-ink-500 font-medium">
          <span className="flex items-center gap-1">
            <Eye size={14} /> {t('publicMediaDetail.views', { count: media.view_count || 0 })}
          </span>
          <span>{new Intl.DateTimeFormat(i18n.language === 'am' ? 'am-ET' : 'en-ET', { dateStyle: 'medium' }).format(new Date(media.created_at))}</span>
        </div>
      </div>
    </Link>
  );
}
