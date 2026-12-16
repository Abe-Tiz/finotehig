import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as rApi from '../../api/endpoints/ratings';
import { unwrap } from '../../api/types';
import { qk } from '../../api/queryKeys';

export const useLawyerRatings = (lawyerId) =>
  useQuery({
    queryKey: qk.lawyerRatings(lawyerId),
    queryFn: async () => unwrap(await rApi.getLawyerRatings(lawyerId)),
    enabled: Boolean(lawyerId),
  });

export function useSubmitRating() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: rApi.submitRating, onSuccess: () => qc.invalidateQueries({ queryKey: ['lawyer-ratings'] }) });
}

export function useEditRating() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ id, body }) => rApi.editRating(id, body), onSuccess: () => qc.invalidateQueries({ queryKey: ['lawyer-ratings'] }) });
}

export function useReplyToRating() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ id, body }) => rApi.replyToRating(id, body), onSuccess: () => qc.invalidateQueries({ queryKey: ['lawyer-ratings'] }) });
}

export function useReportRating() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ id, body }) => rApi.reportRating(id, body), onSuccess: () => qc.invalidateQueries({ queryKey: ['rating-reports'] }) });
}

export function useModerateRating() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ id, body }) => rApi.moderateRating(id, body), onSuccess: () => qc.invalidateQueries({ queryKey: ['lawyer-ratings'] }) });
}

export const useRatingReports = (params) =>
  useQuery({
    queryKey: qk.ratingReports(params || {}),
    queryFn: async () => unwrap(await rApi.listReports(params)),
  });