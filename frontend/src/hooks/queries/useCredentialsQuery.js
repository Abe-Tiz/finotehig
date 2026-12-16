import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as crApi from '../../api/endpoints/credentials';
import { qk } from '../../api/queryKeys';
import { extractPaginated } from './_pagination';
import { debug } from '../../lib/debug';

const log = debug('credentials');

export const useMyCredentials = (params) =>
  useQuery({
    queryKey: [...qk.credentials(), params],
    queryFn: async () => {
      const res = await crApi.listMyCredentials(params);
      const body = res?.data ?? {};
      return Array.isArray(body.data)
        ? { items: body.data, meta: body.meta || {} }
        : { items: [], meta: {} };
    },
  });

export function useVerifyQueue(params) {
  return useQuery({
    queryKey: qk.credentialVerifyQueue(params),
    queryFn: async () => {
      log.info('fetching verify queue', params);
      const res = await crApi.verifyQueue(params);
      const result = extractPaginated(res);
      log.info('received', result.items.length, '| meta', result.meta.pagination);
      return result;
    },
  });
}

export function useUploadCredential() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: crApi.uploadCredential,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.credentials() });
      qc.invalidateQueries({ queryKey: qk.lawyerProfile() });
    },
  });
}

export function useLinkCredential() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: crApi.linkCredential,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.credentials() });
      qc.invalidateQueries({ queryKey: qk.lawyerProfile() });
    },
  });
}

export function useVerifyCredential() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => crApi.verifyCredential(id, body),
    onSuccess: () => {
      log.info('verified — invalidating queues');
      qc.invalidateQueries({ queryKey: ['credential-verify-queue'] });
      qc.invalidateQueries({ queryKey: qk.lawyerProfile() });
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: ['public-lawyers'] });
    },
    onError: (e) => log.err('verify failed', e),
  });
}

export function useDeleteCredential() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => crApi.deleteCredential(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.credentials() }),
  });
}

export const useMyPublications = () =>
  useQuery({
    queryKey: qk.publications(),
    queryFn: () => crApi.listMyPublications().then((r) => r.data?.data ?? []),
  });

export function useAddPublication() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: crApi.addPublication,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.publications() }),
  });
}