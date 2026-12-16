import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Star } from 'lucide-react';
import toast from 'react-hot-toast';
import { useSubmitRating } from '../../../hooks/queries/useRatingsQuery';
import { Button } from '../../../shared/components/ui/Button';

const StarRating = ({ label, value, onChange }) => {
  const [hover, setHover] = useState(0);
  return (
    <div className="flex items-center justify-between py-3 border-b border-slate-100 last:border-0">
      <div className="text-sm font-medium text-slate-700">{label}</div>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => onChange(star)}
            onMouseEnter={() => setHover(star)}
            onMouseLeave={() => setHover(0)}
            className="p-1 focus:outline-none transition-transform hover:scale-110"
          >
            <Star
              size={24}
              className={`${
                star <= (hover || value) ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
              } transition-colors`}
            />
          </button>
        ))}
      </div>
    </div>
  );
};

export default function RatingSubmitPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  
  const interactionType = searchParams.get('type') || 'consultation'; 
  const interactionId = searchParams.get('id');

  const submitRating = useSubmitRating();

  const [scores, setScores] = useState({
    overall_score: 0, professionalism: 0, communication: 0,
    expertise: 0, punctuality: 0, value: 0,
  });
  const [reviewText, setReviewText] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!interactionId) return toast.error('Invalid interaction ID.');
    if (scores.overall_score === 0) return toast.error('Please provide an overall rating.');

    try {
      await submitRating.mutateAsync({
        interaction_type: interactionType,
        interaction_id: interactionId,
        review_text: reviewText,
        ...scores,
      });
      toast.success('Rating submitted successfully! Thank you.');
      
      // Navigate back based on type
      if (interactionType === 'service') navigate('/app/service-offerings/requests/me');
      else if (interactionType === 'appointment') navigate('/app/appointments');
      else if (interactionType === 'case') navigate('/app/cases');
      else navigate('/app/consultations');

    } catch (err) {
      // ★ FIX: Log the exact backend error to the console for debugging
      console.error("🔍 [Rating Error]:", err.response?.data);
      
      if (err?.response?.status === 409) {
        toast.error('You have already rated this interaction.');
      } else {
        // Show the exact validation message from the backend
        const backendMsg = err?.response?.data?.error?.message || err?.message || 'Failed to submit rating.';
        toast.error(backendMsg);
      }
    }
  };

  return (
    <div className="bg-slate-50 min-h-screen -m-4 sm:-m-6 p-4 sm:p-6 lg:p-8 max-w-[600px] mx-auto flex flex-col justify-center">
      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)] p-8">
        
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <Star size={32} className="text-amber-500" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Rate Your Experience</h1>
          <p className="text-sm text-slate-500 mt-1 capitalize">
            How was your {interactionType.replace('_', ' ')}?
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
            <StarRating label="Overall Experience" value={scores.overall_score} onChange={(val) => setScores({ ...scores, overall_score: val })} />
            <StarRating label="Professionalism" value={scores.professionalism} onChange={(val) => setScores({ ...scores, professionalism: val })} />
            <StarRating label="Communication" value={scores.communication} onChange={(val) => setScores({ ...scores, communication: val })} />
            <StarRating label="Legal Expertise" value={scores.expertise} onChange={(val) => setScores({ ...scores, expertise: val })} />
            <StarRating label="Punctuality" value={scores.punctuality} onChange={(val) => setScores({ ...scores, punctuality: val })} />
            <StarRating label="Value for Money" value={scores.value} onChange={(val) => setScores({ ...scores, value: val })} />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Write a Review (Optional)</label>
            <textarea
              className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:ring-2 focus:ring-brand-500 outline-none transition-all min-h-[100px]"
              placeholder="Tell us about your experience..."
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
            />
          </div>

          <div className="flex gap-3 pt-4">
            <Button type="button" variant="ghost" onClick={() => navigate(-1)} className="flex-1 border border-slate-200">
              Cancel
            </Button>
            <Button type="submit" disabled={submitRating.isPending} className="flex-1 bg-brand-500 hover:bg-brand-600 text-white shadow-md">
              {submitRating.isPending ? 'Submitting...' : 'Submit Rating'}
            </Button>
          </div>
        </form>

      </div>
    </div>
  );
}

// import { useState } from 'react';
// import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
// import { Star, ShieldCheck, MessageSquare, Clock, Briefcase, Award } from 'lucide-react';
// import toast from 'react-hot-toast';
// import { useSubmitRating } from '../../../hooks/queries/useRatingsQuery';
// import { Button } from '../../../shared/components/ui/Button';

// const StarRating = ({ label, icon: Icon, value, onChange }) => {
//   const [hover, setHover] = useState(0);
//   return (
//     <div className="flex items-center justify-between py-3 border-b border-slate-100 last:border-0">
//       <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
//         <Icon size={16} className="text-slate-400" /> {label}
//       </div>
//       <div className="flex gap-1">
//         {[1, 2, 3, 4, 5].map((star) => (
//           <button
//             key={star}
//             type="button"
//             onClick={() => onChange(star)}
//             onMouseEnter={() => setHover(star)}
//             onMouseLeave={() => setHover(0)}
//             className="p-1 focus:outline-none transition-transform hover:scale-110"
//           >
//             <Star
//               size={24}
//               className={`${
//                 star <= (hover || value)
//                   ? 'fill-amber-400 text-amber-400'
//                   : 'text-slate-200'
//               } transition-colors`}
//             />
//           </button>
//         ))}
//       </div>
//     </div>
//   );
// };

// export default function RatingSubmitPage() {
//   const navigate = useNavigate();
//   const [searchParams] = useSearchParams();
  
//   // e.g. /app/ratings/submit?type=consultation&id=123
//   const interactionType = searchParams.get('type') || 'consultation'; 
//   const interactionId = searchParams.get('id');

//   const submitRating = useSubmitRating();

//   const [scores, setScores] = useState({
//     overall_score: 0,
//     professionalism: 0,
//     communication: 0,
//     expertise: 0,
//     punctuality: 0,
//     value: 0,
//   });
//   const [reviewText, setReviewText] = useState('');

//   const handleSubmit = async (e) => {
//     e.preventDefault();
//     if (!interactionId) return toast.error('Invalid interaction ID.');
//     if (scores.overall_score === 0) return toast.error('Please provide an overall rating.');

//     try {
//       await submitRating.mutateAsync({
//         interaction_type: interactionType,
//         interaction_id: interactionId,
//         review_text: reviewText,
//         ...scores,
//       });
//       toast.success('Rating submitted successfully! Thank you.');
//       navigate(-1); // Go back to the case/appointment/service page
//     } catch (err) {
//       if (err?.response?.status === 409) {
//         toast.error('You have already rated this interaction.');
//       } else {
//         toast.error(err?.response?.data?.error?.message || 'Failed to submit rating.');
//       }
//     }
//   };

//   return (
//     <div className="bg-slate-50 min-h-screen -m-4 sm:-m-6 p-4 sm:p-6 lg:p-8 max-w-[600px] mx-auto flex flex-col justify-center">
//       <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)] p-8">
        
//         <div className="text-center mb-8">
//           <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center mx-auto mb-4">
//             <Star size={32} className="text-amber-500" />
//           </div>
//           <h1 className="text-2xl font-bold text-slate-900">Rate Your Experience</h1>
//           <p className="text-sm text-slate-500 mt-1 capitalize">
//             How was your {interactionType.replace('_', ' ')}?
//           </p>
//         </div>

//         <form onSubmit={handleSubmit} className="space-y-6">
//           <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
//             <StarRating
//               label="Overall Experience"
//               icon={Star}
//               value={scores.overall_score}
//               onChange={(val) => setScores({ ...scores, overall_score: val })}
//             />
//             <StarRating
//               label="Professionalism"
//               icon={ShieldCheck}
//               value={scores.professionalism}
//               onChange={(val) => setScores({ ...scores, professionalism: val })}
//             />
//             <StarRating
//               label="Communication"
//               icon={MessageSquare}
//               value={scores.communication}
//               onChange={(val) => setScores({ ...scores, communication: val })}
//             />
//             <StarRating
//               label="Legal Expertise"
//               icon={Briefcase}
//               value={scores.expertise}
//               onChange={(val) => setScores({ ...scores, expertise: val })}
//             />
//             <StarRating
//               label="Punctuality"
//               icon={Clock}
//               value={scores.punctuality}
//               onChange={(val) => setScores({ ...scores, punctuality: val })}
//             />
//             <StarRating
//               label="Value for Money"
//               icon={Award}
//               value={scores.value}
//               onChange={(val) => setScores({ ...scores, value: val })}
//             />
//           </div>

//           <div>
//             <label className="block text-sm font-bold text-slate-700 mb-2">Write a Review (Optional)</label>
//             <textarea
//               className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:ring-2 focus:ring-brand-500 outline-none transition-all min-h-[100px]"
//               placeholder="Tell us about your experience..."
//               value={reviewText}
//               onChange={(e) => setReviewText(e.target.value)}
//             />
//           </div>

//           <div className="flex gap-3 pt-4">
//             <Button type="button" variant="ghost" onClick={() => navigate(-1)} className="flex-1 border border-slate-200">
//               Cancel
//             </Button>
//             <Button type="submit" disabled={submitRating.isPending} className="flex-1 bg-brand-500 hover:bg-brand-600 text-white shadow-md">
//               {submitRating.isPending ? 'Submitting...' : 'Submit Rating'}
//             </Button>
//           </div>
//         </form>

//       </div>
//     </div>
//   );
// }