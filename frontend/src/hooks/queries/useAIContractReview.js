import { useMutation } from '@tanstack/react-query';
import { api } from '../../api/client';

export function useReviewContract() {
  return useMutation({
    mutationFn: (documentId) =>
      api.post(`/ai/documents/${documentId}/contract-review`).then((r) => r.data.data),
  });
}