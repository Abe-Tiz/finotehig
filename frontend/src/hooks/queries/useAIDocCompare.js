import { useMutation } from '@tanstack/react-query';
import { api } from '../../api/client';

export function useCompareDocs() {
  return useMutation({
    mutationFn: ({ document_a, document_b }) =>
      api.post('/ai/documents/compare', { document_a, document_b })
        .then((r) => r.data.data),
  });
}