import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { SeoHead } from '../../public-site/components/SeoHead';
import * as pApi from '../../api/endpoints/public';
import { unwrap } from '../../api/types';
import { Spinner } from '../../shared/components/ui/Spinner';
import { ArrowLeft, Play, Eye, Calendar, Clock, FileText, Headphones } from 'lucide-react';

export default function PublicMediaDetailPage() {
  const { t, i18n } = useTranslation();
  const { id } = useParams();
  const [isPlaying, setIsPlaying] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['media', id],
    queryFn: async () => unwrap(await pApi.getMediaPublic(id)),
    enabled: Boolean(id),
  });

  const media = data?.media || data;
  
  if (isLoading) return <div className="p-10 flex justify-center"><Spinner size={48} /></div>;
  if (isError) return <div role="alert" className="mx-auto max-w-3xl px-4 py-20 text-center text-slate-600">{t('publicMediaDetail.load_error')} <button type="button" onClick={() => refetch()} className="ml-2 font-semibold text-brand-700 hover:underline">{t('publicMediaDetail.retry')}</button></div>;
  if (!media) return <div className="mx-auto max-w-3xl px-4 py-20 text-center text-slate-500">{t('publicMediaDetail.not_found')}</div>;

  const getYouTubeEmbedUrl = (url) => {
    if (!url) return null;
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? `https://www.youtube.com/embed/${match[2]}?autoplay=1&rel=0&modestbranding=1` : null;
  };

  const youtubeUrl = getYouTubeEmbedUrl(media.url);
  const isDirectVideo = media.url && !youtubeUrl && (media.url.includes('.mp4') || media.url.includes('.webm'));

  return (
    <>
      <SeoHead title={media.title} description={media.description} />
      <section className="max-w-6xl mx-auto px-4 py-12">
        <Link to="/media" className="text-sm font-bold text-brand-700 hover:underline flex items-center gap-2 mb-6">
          <ArrowLeft size={16} /> {t('publicMediaDetail.back')}
        </Link>

        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          {/* MEDIA PLAYER */}
          <div className="w-full aspect-video bg-slate-900 relative">
            {media.content_type === 'video' && (
              isPlaying ? (
                <div className="relative w-full h-full">
                  {youtubeUrl ? (
                    <>
                  <iframe title={t('publicMediaDetail.video_title', { title: media.title })} src={youtubeUrl} className="w-full h-full border-0" allowFullScreen />
                      <div className="absolute bottom-2 right-2 w-32 h-10 bg-black/80 cursor-default z-10" />
                    </>
                  ) : isDirectVideo ? (
                    <video controls autoPlay aria-label={t('publicMediaDetail.video_title', { title: media.title })} src={media.url} className="w-full h-full" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-white">{t('publicMediaDetail.invalid_video')}</div>
                  )}
                </div>
              ) : (
                <button type="button" aria-label={t('publicMediaDetail.play_video', { title: media.title })} className="absolute inset-0 flex flex-col items-center justify-center cursor-pointer bg-slate-900 group" onClick={() => setIsPlaying(true)}>
                  {media.thumbnail_url && <img src={media.thumbnail_url} className="absolute inset-0 w-full h-full object-cover opacity-40" alt="" aria-hidden="true" />}
                  <div className="relative z-10 w-20 h-20 bg-brand-500 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform shadow-[0_0_30px_rgba(249,115,22,0.6)]">
                    <Play size={36} aria-hidden="true" className="text-white ml-2" fill="currentColor" />
                  </div>
                </button>
              )
            )}

            {media.content_type === 'audio' && (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 to-black p-8">
                <Headphones size={48} className="text-white/20 mb-6" />
                <audio controls aria-label={t('publicMediaDetail.audio_title', { title: media.title })} src={media.url} className="w-full max-w-md relative z-20" />
              </div>
            )}

            {media.content_type === 'article' && (
              <div className="w-full h-full bg-slate-100 flex flex-col items-center justify-center border-b border-slate-200">
                <FileText size={64} className="text-slate-300" />
              </div>
            )}
          </div>

          {/* INFO SECTION */}
          <div className="p-6 sm:p-8">
            <span className="px-3 py-1 bg-brand-50 text-brand-700 text-xs font-bold rounded-full uppercase tracking-wider mb-3 inline-block">
              {t(`publicMedia.${media.content_type === 'video' ? 'videos' : media.content_type === 'article' ? 'articles' : media.content_type === 'audio' ? 'audio' : 'all'}`)}
            </span>
            <h1 className="text-3xl font-extrabold text-navy-900">{media.title}</h1>
            <div className="flex items-center gap-4 mt-3 text-sm text-slate-500">
              <span className="flex items-center gap-1"><Eye size={16} aria-hidden="true" /> {t('publicMediaDetail.views', { count: media.view_count || 0 })}</span>
              <span className="flex items-center gap-1"><Calendar size={16} aria-hidden="true" /> {new Intl.DateTimeFormat(i18n.language === 'am' ? 'am-ET' : 'en-ET', { dateStyle: 'medium' }).format(new Date(media.created_at))}</span>
            </div>

            <div className="prose prose-slate max-w-none mt-8 pt-8 border-t border-slate-100">
              <h3 className="text-lg font-bold text-navy-900 mb-2">{t('publicMediaDetail.about')}</h3>
              <p className="text-slate-700 whitespace-pre-wrap">{media.description}</p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
