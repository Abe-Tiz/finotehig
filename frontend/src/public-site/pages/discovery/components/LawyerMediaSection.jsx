import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PlayCircle, Mic2, FileText, ArrowRight } from 'lucide-react';

export function LawyerMediaSection({ media = [], podcasts = [] }) {
  const { t } = useTranslation();
  if (media.length === 0 && podcasts.length === 0) return null;

  return (
    <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
      {/* Header Area */}
      <div className="px-6 sm:px-8 py-6 border-b border-slate-100">
        <h2 className="text-xl font-bold text-slate-900">{t('publicLawyer.media_title')}</h2>
        <p className="text-sm text-slate-500 mt-1">{t('publicLawyer.media_subtitle')}</p>
      </div>

      <div className="p-6 sm:p-8 space-y-8">
        {podcasts.length > 0 && (
          <div>
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest mb-4 flex items-center gap-2">
              <Mic2 className="text-brand-700" size={18} /> {t('publicLawyer.podcast_series')}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {podcasts.map(p => (
                <Link key={p._id} to={`/podcasts/${p._id}`} className="group flex items-center gap-4 p-3 rounded-2xl bg-white border border-slate-200 hover:border-brand-300 hover:shadow-md transition-all">
                  
                  {/* ✅ Default Podcast Gradient if no cover image */}
                  <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-brand-500 to-brand-900 flex items-center justify-center shrink-0 overflow-hidden shadow-sm">
                    {p.cover_image_url ? (
                      <img src={p.cover_image_url} className="w-full h-full object-cover group-hover:scale-105 transition-transform" alt={t('publicLawyer.podcast_cover', { title: p.title })} />
                    ) : (
                      <Mic2 className="text-white/50" size={24} />
                    )}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-slate-900 text-sm line-clamp-2 group-hover:text-brand-700 transition-colors">{p.title}</h4>
                    <span className="text-xs text-slate-500 mt-1 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                      {t('publicLawyer.listen_now')} <ArrowRight size={12} />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {media.length > 0 && (
          <div>
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest mb-4 flex items-center gap-2">
              <PlayCircle className="text-brand-700" size={18} /> {t('publicLawyer.videos_articles')}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {media.map(m => (
                <Link key={m._id} to={`/media/${m._id}`} className="group flex items-center gap-4 p-3 rounded-2xl bg-white border border-slate-200 hover:border-brand-300 hover:shadow-md transition-all">
                  
                  {/* ✅ Default Media Gradient if no thumbnail */}
                  <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-900 flex items-center justify-center shrink-0 overflow-hidden shadow-sm">
                    {m.thumbnail_url ? (
                      <img src={m.thumbnail_url} className="w-full h-full object-cover group-hover:scale-105 transition-transform" alt={t('publicLawyer.media_thumbnail', { title: m.title })} />
                    ) : m.content_type === 'article' ? (
                      <FileText className="text-white/50" size={24} />
                    ) : (
                      <PlayCircle className="text-white/50" size={24} />
                    )}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-slate-900 text-sm line-clamp-2 group-hover:text-brand-700 transition-colors">{m.title}</h4>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mt-1 block">
                      {t(`publicLawyer.media_type_${m.content_type}`, { defaultValue: m.content_type })}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
