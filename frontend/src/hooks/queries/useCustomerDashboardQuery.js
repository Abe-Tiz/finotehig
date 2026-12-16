// src/hooks/queries/useCustomerDashboardQuery.js
import { useQuery } from '@tanstack/react-query';
import { getCustomerAnalytics } from '../../api/endpoints/customerDashboard';

export function useCustomerDashboardAnalytics() {
  return useQuery({
    queryKey: ['customer', 'dashboard', 'analytics'],
    queryFn: async () => (await getCustomerAnalytics()).data.data,
    staleTime: 60_000,
  });
}