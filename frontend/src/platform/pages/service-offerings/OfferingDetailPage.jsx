import { useParams, useNavigate } from 'react-router-dom';
import { useOffering } from '../../../hooks/queries/useServiceOfferingsQuery';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { PricingBadge } from './components/PricingBadge';
import { Button } from '../../../shared/components/ui/Button';

export default function OfferingDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: offering, isLoading } = useOffering(id);

  if (isLoading) return <Skeleton className="h-64 m-8" />;
  if (!offering) return <div className="p-8 text-center text-slate-500">Offering not found.</div>;

  return (
    <div className="bg-slate-50 min-h-screen -m-4 sm:-m-6 p-4 sm:p-6 lg:p-8 max-w-[800px] mx-auto">
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-8">
        <div className="flex justify-between items-start mb-4">
          <h1 className="text-2xl font-bold text-slate-900">{offering.title}</h1>
          <PricingBadge amountMinor={offering.price_minor} pricingType={offering.pricing_type} />
        </div>
        <p className="text-slate-600 mb-6">{offering.description}</p>
        
        <div className="bg-slate-50 p-4 rounded-xl border text-sm text-slate-700">
          <div className="font-bold mb-1">Terms of Service</div>
          <p>{offering.terms_of_service || 'Standard delivery applies.'}</p>
        </div>

        <div className="flex gap-3 mt-8">
          <Button onClick={() => navigate('/app/service-offerings')} variant="ghost">Back to List</Button>
        </div>
      </div>
    </div>
  );
}