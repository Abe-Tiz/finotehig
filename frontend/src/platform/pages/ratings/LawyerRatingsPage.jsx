import { useState, useMemo } from 'react';
import { Star, MessageSquare, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useLawyerRatings, useReplyToRating } from '../../../hooks/queries/useRatingsQuery';
import { useAuthStore } from '../../../store/authStore';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { EmptyState } from '../../../shared/components/ui/EmptyState';
import { Button } from '../../../shared/components/ui/Button';
import { ReplyDialog } from './components/ReplyDialog';
import { RatingDistribution } from './components/RatingDistribution';

export default function LawyerRatingsPage() {
  const user = useAuthStore((s) => s.user);
  const { data: ratingsData, isLoading } = useLawyerRatings(user?.id);
  const replyMutation = useReplyToRating();
  
  const [replyTo, setReplyTo] = useState(null);
  const [replyText, setReplyText] = useState('');

  // Safely extract array
  const items = useMemo(() => {
    if (!ratingsData) return [];
    if (Array.isArray(ratingsData)) return ratingsData;
    return ratingsData.ratings || ratingsData.items || [];
  }, [ratingsData]);

  const total = items.length;
  const avg = useMemo(() => {
    if (total === 0) return 0;
    return items.reduce((acc, r) => acc + (r.overall_score || 0), 0) / total;
  }, [items, total]);

  const dist = useMemo(() => {
    const d = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    items.forEach(r => {
      const score = Math.round(r.overall_score || 0);
      if (score >= 1 && score <= 5) d[score]++;
    });
    return d;
  }, [items]);

  if (isLoading) return <Skeleton className="h-64 rounded-2xl m-8" />;

  const handleReplySubmit = async () => {
    if (!replyText.trim()) return;
    try {
      // ★ API expects { response_text: "..." } based on your backend schema
      await replyMutation.mutateAsync({ 
        id: replyTo._id || replyTo.id, 
        body: { response_text: replyText.trim() } 
      });
      toast.success('Reply posted successfully');
      setReplyTo(null);
      setReplyText('');
    } catch (e) { 
      toast.error(e?.response?.data?.error?.message || 'Failed to post reply'); 
    }
  };

  return (
    <div className="bg-slate-50 min-h-screen -m-4 sm:-m-6 p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1000px] mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 rounded-2xl bg-amber-100 flex items-center justify-center">
          <Star size={24} className="text-amber-600" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Client Ratings</h1>
          <p className="text-sm text-slate-500 font-medium">Manage your reputation and reply to client feedback.</p>
        </div>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
        <div className="flex flex-col items-center justify-center border-b md:border-b-0 md:border-r border-slate-100 pb-6 md:pb-0 md:pr-6">
          <div className="text-5xl font-extrabold text-slate-900">{avg.toFixed(1)}</div>
          <div className="flex text-amber-400 my-2 text-xl">
            {'★'.repeat(Math.round(avg))}{'☆'.repeat(5 - Math.round(avg))}
          </div>
          <div className="text-sm font-bold text-slate-500 uppercase tracking-wide">Based on {total} reviews</div>
        </div>
        <div className="md:col-span-2 pt-6 md:pt-0 md:pl-6 flex flex-col justify-center">
          <RatingDistribution distribution={dist} total={total} />
        </div>
      </div>

      {/* Reviews List */}
      {items.length === 0 ? (
        <EmptyState title="No reviews yet" description="Clients can rate you after a completed consultation, appointment, or case." />
      ) : (
        <div className="space-y-4 mt-6">
          {items.map((r) => (
            <div key={r._id} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <div className="font-bold text-slate-900 text-lg">{r.rater_name || 'Verified Client'}</div>
                    {r.is_verified && (
                      <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                        <CheckCircle2 size={12} /> Verified
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-semibold text-slate-400 mt-1 uppercase tracking-wide">
                    {r.interaction_type || 'Consultation'} · {r.created_at ? new Date(r.created_at).toLocaleDateString() : ''}
                  </div>
                </div>
                <div className="flex text-amber-400 text-lg">
                  {'★'.repeat(r.overall_score || 0)}{'☆'.repeat(5 - (r.overall_score || 0))}
                </div>
              </div>
              
              <p className="mt-4 text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
                "{r.review_text || 'No comment provided.'}"
              </p>

              {/* Reply Logic */}
              {r.reply ? (
                <div className="mt-4 ml-6 pl-4 border-l-2 border-brand-300">
                  <div className="text-xs font-bold text-brand-700 uppercase tracking-wide flex items-center gap-1 mb-1">
                    <MessageSquare size={12} /> Your Reply
                  </div>
                  <p className="text-sm text-slate-700">{r.reply}</p>
                </div>
              ) : (
                <div className="mt-4">
                  <Button variant="ghost" onClick={() => setReplyTo(r)} className="border border-slate-200 text-slate-600">
                    Reply to Review
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Reply Modal */}
      <ReplyDialog
        open={Boolean(replyTo)}
        onClose={() => setReplyTo(null)}
        rating={replyTo}
        text={replyText}
        onTextChange={setReplyText}
        onSubmit={handleReplySubmit}
        loading={replyMutation.isPending}
      />
    </div>
  );
}