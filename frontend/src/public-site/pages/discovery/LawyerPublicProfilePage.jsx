import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';

import { SeoHead } from '../../components/SeoHead';
import { LawyerProfileHeader } from './components/LawyerProfileHeader';
import { LawyerAboutSection } from './components/LawyerAboutSection';
import { LawyerServicesList } from './components/LawyerServicesList';
import { LawyerReviewsBlock } from './components/LawyerReviewsBlock';
import { LawyerAvailabilityPreview } from './components/LawyerAvailabilityPreview';
import { LawyerProfileActions } from './components/LawyerProfileActions';
import { LawyerMediaSection } from './components/LawyerMediaSection'; 
import { GuestBookingPrompt } from './GuestBookingPrompt';

import * as pApi from '../../../api/endpoints/public';
import * as sApi from '../../../api/endpoints/search';
import * as rApi from '../../../api/endpoints/ratings'; 
import * as oApi from '../../../api/endpoints/serviceOfferings';
import { usePublicMedia, usePublicPodcasts } from '../../../hooks/queries/usePublicQuery'; 
import { unwrap } from '../../../api/types';
import { ErrorState } from '../../../shared/components/ui/ErrorState';
import { useAuthStore } from '../../../store/authStore';
import { handleApiError } from '../../../lib/error';
import { track } from '../../../lib/analytics';
import { Spinner } from '../../../shared/components/ui';

const getArray = (res) => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.items)) return res.items;
  if (Array.isArray(res.data)) return res.data;
  return [];
};

export default function LawyerPublicProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  
  const [showPrompt, setShowPrompt] = useState(false);
  const [promptNext, setPromptNext] = useState(`/app/appointments/book/${id}`);

  useEffect(() => { track('view_lawyer_profile', { lawyer_id: id }); }, [id]);

  const profileQ = useQuery({
    queryKey: ['public-lawyer', id],
    queryFn: async () => unwrap(await pApi.getLawyerPublic(id)),
    enabled: Boolean(id),
  });

  const profile = useMemo(() => profileQ.data || null, [profileQ.data]);
  const targetUserId = profile?.user_id || id;

  const reviewsQ = useQuery({
    queryKey: ['lawyer-ratings', targetUserId],
    queryFn: async () => {
      try { return unwrap(await rApi.getLawyerRatings(targetUserId)); } 
      catch (err) { if (err?.response?.status === 401) return null; throw err; }
    },
    enabled: Boolean(targetUserId),
    retry: false, 
  });

  const availabilityQ = useQuery({
    queryKey: ['appointment-availability', id],
    queryFn: async () => unwrap(await pApi.getLawyerSlots(id)),
    enabled: Boolean(id),
  });

  // ✅ This fetches the public offerings (which includes the is_free_pilot flag)
  const allOfferingsQ = useQuery({
    queryKey: ['all-public-offerings'],
    queryFn: async () => unwrap(await oApi.listOfferings()), 
  });

  const lawyerMediaQ = usePublicMedia({ publisher_id: targetUserId });
  const lawyerPodcastsQ = usePublicPodcasts({ publisher_id: targetUserId });

  const lawyerMedia = getArray(lawyerMediaQ.data);
  const lawyerPodcasts = getArray(lawyerPodcastsQ.data);

  const lawyerServices = useMemo(() => {
    const allServices = getArray(allOfferingsQ.data);
    if (allServices.length === 0) return [];
    return allServices.filter(service => {
      const sLawyerId = service.lawyer_id ? String(service.lawyer_id) : null;
      return sLawyerId === String(targetUserId) || sLawyerId === String(id);
    });
  }, [allOfferingsQ.data, targetUserId, id]);

  const computedReviews = useMemo(() => {
    if (!reviewsQ.data) {
      return { ratings: [], stats: { count: profile?.rating_count || 0, avg_overall: profile?.rating_avg || 0 } };
    }
    let list = [];
    if (Array.isArray(reviewsQ.data)) {
      list = reviewsQ.data;
    } else if (reviewsQ.data.ratings && Array.isArray(reviewsQ.data.ratings)) {
      list = reviewsQ.data.ratings;
    } else if (reviewsQ.data.items && Array.isArray(reviewsQ.data.items)) {
      list = reviewsQ.data.items;
    } else if (reviewsQ.data.data && Array.isArray(reviewsQ.data.data)) {
      list = reviewsQ.data.data;
    }
    if (list.length === 0) {
      return { ratings: [], stats: { count: profile?.rating_count || 0, avg_overall: profile?.rating_avg || 0 } };
    }
    const sum = list.reduce((acc, r) => acc + (r.overall_score || 0), 0);
    const avg = sum / list.length;
    const backendStats = reviewsQ.data.stats || {};
    return {
      ratings: list,
      stats: { count: backendStats.count || list.length, avg_overall: backendStats.avg_overall || avg }
    };
  }, [reviewsQ.data, profile?.rating_avg, profile?.rating_count]);

  const ensureAuth = (targetPath) => {
    if (!accessToken) {
      setPromptNext(targetPath);
      setShowPrompt(true);
      return false;
    }
    if (user?.user_type === 'lawyer') {
      toast.error(t('publicLawyer.lawyers_cannot_book'));
      return false;
    }
    return true;
  };

  const onBook = () => { if (ensureAuth(`/app/appointments/book/${id}`)) navigate(`/app/appointments/book/${id}`); };
  const onConsult = () => { if (ensureAuth(`/app/consultations/new?lawyer_id=${id}`)) navigate(`/app/consultations/new?lawyer_id=${id}`); };
  const onSave = async () => {
    if (!ensureAuth(`/app/search/${id}`)) return;
    try { await sApi.addFavorite(id); toast.success(t('lawyerProfile.saved')); } 
    catch (e) { handleApiError(e); }
  };
  
  const onRequestService = (service) => { 
    const target = `/app/service-offerings?lawyer_id=${targetUserId}&request=${service._id || ''}`;
    if (ensureAuth(target)) navigate(target); 
  };

  if (profileQ.isError) return <div className="max-w-3xl mx-auto px-4 py-20"><ErrorState title={t('lawyerProfile.not_found')} /></div>;
  if (profileQ.isLoading) return <div className="max-w-6xl mx-auto px-4 py-10"><Spinner size={40} /></div>;

  return (
    <>
      <SeoHead title={profile?.full_name ? `${profile.full_name} — ${t('publicLawyer.lawyer')}` : t('publicLawyer.lawyer_profile')} description={profile?.bio?.slice(0, 140) || ''} type="profile" />

      <div className="bg-[#f8fafc] min-h-screen py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          
          <LawyerProfileHeader profile={profile} />

          <div className="grid gap-8 lg:grid-cols-[1fr_360px] mt-8">
            
            <div className="space-y-8">
              
              <LawyerAboutSection profile={profile} />

              {/* ✅ Pass the services (which contain the is_free_pilot flag) to the list */}
              <LawyerServicesList offerings={lawyerServices} onRequestService={onRequestService} />

              <LawyerMediaSection media={lawyerMedia} podcasts={lawyerPodcasts} />

              <LawyerReviewsBlock ratings={computedReviews.ratings} stats={computedReviews.stats} />
              
            </div>

            <aside className="space-y-6 lg:sticky lg:top-24 h-fit">
              <LawyerProfileActions onBook={onBook} onConsult={onConsult} onSave={onSave} onRequestService={onRequestService} />
              <LawyerAvailabilityPreview availability={availabilityQ.data} onSelectSlot={onBook} />
            </aside>
            
          </div>
        </div>
      </div>

      <GuestBookingPrompt open={showPrompt} onClose={() => setShowPrompt(false)} nextPath={promptNext} />
    </>
  );
}
