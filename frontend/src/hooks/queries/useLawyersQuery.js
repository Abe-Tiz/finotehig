import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as lApi from '../../api/endpoints/lawyers';
import { unwrap } from '../../api/types';
import { qk } from '../../api/queryKeys';

export const useMyLawyerProfile = () =>
  useQuery({
    queryKey: qk.lawyerProfile(),
    queryFn: async () => unwrap(await lApi.getMyLawyerProfile()),
    staleTime: 30_000,
  });

export function useUpsertLawyerProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: lApi.upsertLawyerProfile,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.lawyerProfile() });
      // Re-evaluate permissions in case verification_status changed
      qc.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
  });
}

export const useSetLawyerLocation = () =>
  useMutation({ mutationFn: lApi.setLawyerLocation });

export const useUpsertCustomerProfile = () =>
  useMutation({ mutationFn: lApi.upsertCustomerProfile });

export const useSetCustomerLocation = () =>
  useMutation({ mutationFn: lApi.setCustomerLocation });

/* Public */
export const usePublicLawyer = (id) =>
  useQuery({
    queryKey: qk.lawyerPublic(id),
    queryFn: async () => unwrap(await lApi.getPublicLawyer(id)),
    enabled: Boolean(id),
  });

export const usePublicLawyerExtras = (id) =>
  useQuery({
    queryKey: qk.lawyerPublicExtras(id),
    queryFn: async () => unwrap(await lApi.getPublicLawyerExtras(id)),
    enabled: Boolean(id),
  });

export const useListPublicLawyers = (params) =>
  useQuery({
    queryKey: ['public-lawyers', params],
    queryFn: async () => unwrap(await lApi.listPublicLawyers(params)),
  });