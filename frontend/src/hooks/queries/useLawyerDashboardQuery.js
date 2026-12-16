// src/hooks/queries/useLawyerDashboardQuery.js
import { useQuery } from '@tanstack/react-query';
import { getLawyerAnalytics } from '../../api/endpoints/lawyerDashboard';

export function useLawyerDashboardAnalytics() {
  return useQuery({
    queryKey: ['lawyer', 'dashboard', 'analytics'],
    queryFn: async () => (await getLawyerAnalytics()).data.data,
    staleTime: 60_000,
  });
}