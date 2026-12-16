// src/hooks/queries/useAIModules.js
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';

export function useAIModules() {
  return useQuery({
    queryKey: ['ai', 'modules'],
    queryFn: async () => {
      const res = await api.get('/ai/modules');
      return res.data?.data || { role: '', modules: [] };
    },
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });
}