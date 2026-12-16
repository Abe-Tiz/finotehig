import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';

export function useAIAction(url) {
  return useMutation({
    mutationFn: (payload) => api.post(url, payload).then((r) => r.data.data),
  });
}

export function useAIActionBy(buildUrl) {
  return useMutation({
    mutationFn: (payload) => {
      const { url, body } = buildUrl(payload);
      return api.post(url, body).then((r) => r.data.data);
    },
  });
}

export function useAIResult(queryKey, url, options = {}) {
  return useQuery({
    queryKey,
    queryFn: () => api.get(url).then((r) => r.data.data),
    ...options,
  });
}