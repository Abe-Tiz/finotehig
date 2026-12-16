import { useMutation } from '@tanstack/react-query';
import { screenRequest } from '../../api/endpoints/ai';

export function useScreenRequest() {
  return useMutation({
    mutationFn: (requestId) => screenRequest(requestId),
  });
}