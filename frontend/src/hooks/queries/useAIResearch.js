import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';

export function useResearchLaw() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (query) =>
      api.post('/ai/research/search', { query }).then((r) => r.data.data),
    onSuccess: () => {
      // Refreshes the history list automatically after a search
      queryClient.invalidateQueries({ queryKey: ['ai', 'research-history'] });
    }
  });
}

export function useSearchHistory() {
  return useQuery({
    queryKey: ['ai', 'research-history'],
    queryFn: () => api.get('/ai/research/history').then((r) => r.data.data || []),
  });
}

export function useClearHistory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.delete('/ai/research/history'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai', 'research-history'] });
    }
  });
}

export function useProclamation(sourceId) {
  return useQuery({
    queryKey: ['ai', 'proclamation', sourceId],
    queryFn: () =>
      api.get(`/ai/research/proclamation/${sourceId}`).then((r) => r.data.data),
    enabled: !!sourceId,
  });
}