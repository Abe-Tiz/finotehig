import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  Star, MessageSquare, CheckCircle2, ChevronDown, ChevronUp, 
  Calendar, Briefcase, GraduationCap, Scale, ThumbsUp 
} from 'lucide-react';

function getTimeAgo(dateString, locale, t) {
  if (!dateString) return t('publicLawyer.recently');
  const seconds = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
  const formatter = new Intl.RelativeTimeFormat(locale === 'am' ? 'am-ET' : 'en', { numeric: 'auto' });
  const units = [
    ['year', 31536000], ['month', 2592000], ['day', 86400],
    ['hour', 3600], ['minute', 60], ['second', 1],
  ];
  const [unit, size] = units.find(([, secondsPerUnit]) => Math.abs(seconds) >= secondsPerUnit) || units.at(-1);
  return formatter.format(-Math.floor(seconds / size), unit);
}

export function LawyerReviewsBlock({ ratings = [], stats = {} }) {
  const { t } = useTranslation();
  const [visibleCount, setVisibleCount] = useState(5);
  const [filterType, setFilterType] = useState('all');

  const avg = stats.avg_overall || 0;
  const total = ratings.length;

  const distribution = useMemo(() => {
    const dist = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    ratings.forEach(r => {
      const score = Math.round(r.overall_score || 0);
      if (score >= 1 && score <= 5) dist[score]++;
    });
    return dist;
  }, [ratings]);

  const subScoreAverages = useMemo(() => {
    const scores = { professionalism: 0, communication: 0, expertise: 0, punctuality: 0, value: 0 };
    let count = 0;
    ratings.forEach(r => {
      let hasScore = false;
      if (r.professionalism_score) { scores.professionalism += r.professionalism_score; hasScore = true; }
      if (r.communication_score) { scores.communication += r.communication_score; hasScore = true; }
      if (r.expertise_score) { scores.expertise += r.expertise_score; hasScore = true; }
      if (r.punctuality_score) { scores.punctuality += r.punctuality_score; hasScore = true; }
      if (r.value_score) { scores.value += r.value_score; hasScore = true; }
      if (hasScore) count++;
    });
    if (count === 0) return null;
    return {
      professionalism: (scores.professionalism / count).toFixed(1),
      communication: (scores.communication / count).toFixed(1),
      expertise: (scores.expertise / count).toFixed(1),
      punctuality: (scores.punctuality / count).toFixed(1),
      value: (scores.value / count).toFixed(1),
    };
  }, [ratings]);

  const filteredRatings = useMemo(() => {
    if (filterType === 'all') return ratings;
    return ratings.filter(r => r.interaction_type?.toLowerCase() === filterType);
  }, [ratings, filterType]);

  const displayedRatings = filteredRatings.slice(0, visibleCount);

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
      
      {/* Summary Box */}
      <div className="p-6 sm:p-8 border-b border-slate-100 bg-slate-50/50">
        <h2 className="text-xl font-bold text-slate-900 mb-6">{t('publicLawyer.client_reviews')}</h2>
        
        {total > 0 && (
          <div className="flex flex-col md:flex-row gap-8 items-start md:items-center bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center gap-6 shrink-0">
              <div className="text-center">
                <div className="text-5xl font-extrabold text-slate-900">{avg.toFixed(1)}</div>
                <div className="flex text-amber-400 my-2 justify-center text-lg">
                  {'★'.repeat(Math.round(avg))}{'☆'.repeat(5 - Math.round(avg))}
                </div>
                <div className="text-sm font-semibold text-slate-500">{t('publicLawyer.review_count', { count: total })}</div>
              </div>
              
              <div className="space-y-1.5 flex-1 min-w-[140px]">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = distribution[star] || 0;
                  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                  return (
                    <div key={star} className="flex items-center gap-2 text-xs font-medium text-slate-600">
                      <span className="w-3">{star}</span>
                      <Star size={10} className="fill-slate-300 text-slate-300" />
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-amber-400 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-8 text-right text-slate-400">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {subScoreAverages && (
              <div className="flex-1 grid grid-cols-2 gap-x-8 gap-y-3 bg-slate-50 p-5 rounded-xl border border-slate-100">
                <div className="flex justify-between items-center text-sm"><span className="text-slate-500">{t('publicLawyer.score_professionalism')}</span><span className="font-bold text-slate-900">{subScoreAverages.professionalism}</span></div>
                <div className="flex justify-between items-center text-sm"><span className="text-slate-500">{t('publicLawyer.score_communication')}</span><span className="font-bold text-slate-900">{subScoreAverages.communication}</span></div>
                <div className="flex justify-between items-center text-sm"><span className="text-slate-500">{t('publicLawyer.score_expertise')}</span><span className="font-bold text-slate-900">{subScoreAverages.expertise}</span></div>
                <div className="flex justify-between items-center text-sm"><span className="text-slate-500">{t('publicLawyer.score_punctuality')}</span><span className="font-bold text-slate-900">{subScoreAverages.punctuality}</span></div>
                <div className="flex justify-between items-center text-sm"><span className="text-slate-500">{t('publicLawyer.score_value')}</span><span className="font-bold text-slate-900">{subScoreAverages.value}</span></div>
              </div>
            )}
          </div>
        )}

        {total > 0 && (
          <div className="flex flex-wrap gap-2 mt-6">
            {['all', 'appointment', 'consultation', 'case', 'service', 'course'].map((type) => {
              const count = type === 'all' ? ratings.length : ratings.filter(r => r.interaction_type?.toLowerCase() === type).length;
              if (type !== 'all' && count === 0) return null; 
              return (
                <button
                  key={type}
                  onClick={() => { setFilterType(type); setVisibleCount(5); }}
                  className={`px-4 py-2 text-sm font-bold rounded-full transition-all capitalize ${filterType === type ? 'bg-slate-900 text-white shadow-md' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                >
                  {t(`publicLawyer.review_filter.${type}`, { count })}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Individual Reviews */}
      <div className="divide-y divide-slate-100">
        {displayedRatings.length === 0 ? (
          <div className="p-12 text-center flex flex-col items-center">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4">
              <MessageSquare size={28} className="text-slate-300" />
            </div>
            <h3 className="text-slate-900 font-bold mb-1">{t('publicLawyer.no_reviews_found')}</h3>
            <p className="text-sm text-slate-500">{t('publicLawyer.no_reviews_hint')}</p>
          </div>
        ) : (
          <>
            {displayedRatings.map((review) => (
              <ReviewCard key={review._id} review={review} />
            ))}
            {filteredRatings.length > visibleCount && (
              <div className="p-6 bg-slate-50 text-center">
                <button type="button" onClick={() => setVisibleCount((prev) => prev + 5)} className="text-sm font-bold text-brand-700 hover:text-brand-700 flex items-center justify-center gap-2 mx-auto bg-white px-6 py-2 rounded-full border border-slate-200 shadow-sm transition-all hover:shadow">
                  {t('publicLawyer.load_more_reviews')} <ChevronDown size={16} />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function ReviewCard({ review }) {
  const { t, i18n } = useTranslation();
  const timeAgo = getTimeAgo(review.created_at, i18n.language, t);
  const [isReplyExpanded, setIsReplyExpanded] = useState(false);

  const raterName = review.rater_name || t('publicLawyer.reviewer');
  const initial = raterName.charAt(0).toUpperCase();

  const getInteractionMeta = (type) => {
    switch (type?.toLowerCase()) {
      case 'appointment': return { label: t('publicLawyer.interaction_appointment'), icon: Calendar, color: 'bg-blue-50 text-blue-700 border-blue-100' };
      case 'case': return { label: t('publicLawyer.interaction_case'), icon: Briefcase, color: 'bg-purple-50 text-purple-700 border-purple-100' };
      case 'service': return { label: t('publicLawyer.interaction_service'), icon: Scale, color: 'bg-orange-50 text-orange-700 border-orange-100' };
      case 'course': return { label: t('publicLawyer.interaction_course'), icon: GraduationCap, color: 'bg-teal-50 text-teal-700 border-teal-100' };
      case 'consultation':
      default: return { label: t('publicLawyer.interaction_consultation'), icon: MessageSquare, color: 'bg-emerald-50 text-emerald-700 border-emerald-100' };
    }
  };

  const meta = getInteractionMeta(review.interaction_type);
  const InteractionIcon = meta.icon;

  const subScores = [
    { label: t('publicLawyer.score_professionalism'), value: review.professionalism_score },
    { label: t('publicLawyer.score_communication'), value: review.communication_score },
    { label: t('publicLawyer.score_expertise'), value: review.expertise_score },
    { label: t('publicLawyer.score_punctuality'), value: review.punctuality_score },
    { label: t('publicLawyer.score_value'), value: review.value_score },
  ].filter(s => s.value !== undefined && s.value !== null);

  const MAX_CHARS = 150;
  const isLongReply = review.reply && review.reply.length > MAX_CHARS;
  const displayReply = isReplyExpanded || !isLongReply ? review.reply : `${review.reply?.substring(0, MAX_CHARS)}...`;

  return (
    <div className="p-6 sm:p-8 hover:bg-slate-50/50 transition-colors">
      <div className="flex gap-4">
        <div className="w-12 h-12 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 font-bold text-lg shrink-0">
          {initial}
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-slate-900 text-base">{raterName}</h4>
                {review.is_verified && (
                  <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                    <CheckCircle2 size={12} /> {t('publicLawyer.verified')}
                  </span>
                )}
              </div>
              
              <div className="text-xs font-medium text-slate-500 mt-1.5 flex flex-wrap items-center gap-2">
                <span className={`flex items-center gap-1 px-2 py-0.5 rounded-md border ${meta.color}`}>
                  <InteractionIcon size={12} /> {meta.label}
                </span>
                
                {review.interaction_title && (
                  <span className="font-semibold text-slate-700 bg-slate-200/50 px-2 py-0.5 rounded-md">
                    {review.interaction_title}
                  </span>
                )}

                <span>·</span>
                <span>{timeAgo}</span>
              </div>
            </div>
            
            <div className="flex text-amber-400 ml-4 text-lg">
              {'★'.repeat(review.overall_score || 0)}
              {'☆'.repeat(5 - (review.overall_score || 0))}
            </div>
          </div>

          <div className="mt-4 text-slate-700 leading-relaxed text-sm bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
            "{review.review_text || t('publicLawyer.no_written_feedback')}"
          </div>

          {subScores.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {subScores.map((s, idx) => (
                <div key={idx} className="flex items-center gap-1.5 bg-white border border-slate-200 px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 shadow-sm">
                  <span className="text-slate-400">{s.label}:</span>
                  <span className="text-slate-900">{s.value}/5</span>
                </div>
              ))}
            </div>
          )}

          {/* Upgraded Reply Box */}
          {review.reply && (
            <div className="mt-5 bg-slate-50 border border-slate-200 rounded-xl p-4 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-1 h-full bg-brand-500"></div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-bold text-brand-700 flex items-center gap-1">
                  <ThumbsUp size={12} /> {t('publicLawyer.lawyer_response')}
                </span>
              </div>
              <p className="text-sm text-slate-600 italic leading-relaxed">
                "{displayReply}"
              </p>
              
              {isLongReply && (
                <button onClick={() => setIsReplyExpanded(!isReplyExpanded)} className="mt-2 text-xs font-bold text-brand-700 hover:text-brand-800 flex items-center gap-1 transition-colors">
                  {isReplyExpanded ? <><ChevronUp size={14} /> {t('publicLawyer.read_less')}</> : <><ChevronDown size={14} /> {t('publicLawyer.read_more')}</>}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
