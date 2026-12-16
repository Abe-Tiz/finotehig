import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';

export function usePredictDeadline() {
  return useMutation({
    mutationFn: (caseId) =>
      api.post(`/ai/cases/${caseId}/predict`).then((r) => r.data.data),
  });
}

export function useCaseDeadline(caseId) {
  return useQuery({
    queryKey: ['ai', 'deadline', caseId],
    queryFn: () => api.get(`/ai/cases/${caseId}/predict`).then((r) => r.data.data),
    enabled: !!caseId,
    retry: false,
  });
}

export function useAssessStrength() {
  return useMutation({
    mutationFn: (caseId) =>
      api.post(`/ai/cases/${caseId}/strength`).then((r) => r.data.data),
  });
}

export function useCaseStrength(caseId) {
  return useQuery({
    queryKey: ['ai', 'strength', caseId],
    queryFn: () => api.get(`/ai/cases/${caseId}/strength`).then((r) => r.data.data),
    enabled: !!caseId,
    retry: false,
  });
}