import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../../api/client';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { RequestStatusStepper } from './components/RequestStatusStepper';
import { Badge } from '../../../shared/components/ui/Badge';

export default function ServiceRequestDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  
  const { data: request, isLoading } = useQuery({
    queryKey: ['service-request', id],
    queryFn: async () => {
      const res = await api.get(`/service-offerings/requests/${id}`);
      return res.data.data;
    }
  });

  if (isLoading) return <Skeleton className="h-64 m-8" />;

  return (
    <div className="bg-slate-50 min-h-screen -m-4 sm:-m-6 p-4 sm:p-6 lg:p-8 max-w-[800px] mx-auto">
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-8">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-slate-900">{request.offering_title || t('serviceRequests.title')}</h1>
          <Badge tone={request.status === 'accepted' ? 'success' : 'warning'} className="capitalize">{request.status}</Badge>
        </div>

        <RequestStatusStepper currentStatus={request.status} />

        <div className="mt-8">
          <h3 className="text-sm font-bold text-slate-900 mb-2">{t('serviceRequests.requirements')}</h3>
          <div className="bg-slate-50 p-4 rounded-xl text-slate-700 text-sm border">
            {request.requirements}
          </div>
        </div>
      </div>
    </div>
  );
}
