import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import * as sApi from '../../api/endpoints/settings';
import { unwrap } from '../../api/types';
import { qk } from '../../api/queryKeys';

export const useSettings = (category) =>
  useQuery({
    queryKey: qk.settings(category),
    queryFn: async () => unwrap(await sApi.listSettings(category ? { category } : undefined)),
  });

export const useSetting = (key) =>
  useQuery({
    queryKey: qk.setting(key),
    queryFn: async () => unwrap(await sApi.getSetting(key)),
    enabled: Boolean(key),
  });

export const useGlobalPaymentSetting = () =>
  useQuery({
    queryKey: ['setting', 'payment_toggle:global'],
    queryFn: async () => {
      try {
        return unwrap(await sApi.getGlobalPaymentSetting());
      } catch {
        try {
          return unwrap(await sApi.getSystemToggle());
        } catch {
          return unwrap(await sApi.getPaymentToggle());
        }
      }
    },
    staleTime: 30_000,
  });

export const usePaymentToggle = () =>
  useQuery({
    queryKey: ['payment-toggle'],
    queryFn: async () => {
      try {
        return unwrap(await sApi.getPublicPaymentToggle());
      } catch {
        return unwrap(await sApi.getPaymentToggle());
      }
    },
  });

//  Hook to POST to the Admin route
export function useUpdatePaymentToggle() {
  const qc = useQueryClient();
  
  return useMutation({
    // The Admin route expects { scope, enabled, reason }
    mutationFn: (body) => sApi.updatePaymentToggle(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payment-toggle'] });
      qc.invalidateQueries({ queryKey: ['settings'] });
      qc.invalidateQueries({ queryKey: ['setting', 'payment_toggle:global'] });
      toast.success('Platform payment mode updated successfully');
    },
    onError: (err) => {
      toast.error(err?.response?.data?.error?.message || 'Failed to update payment toggle');
    }
  });
}


export function useUpsertSetting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, body }) => sApi.upsertSetting(key, body),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['settings'] });
      qc.invalidateQueries({ queryKey: qk.setting(variables?.key) });
      qc.invalidateQueries({ queryKey: qk.publicConfig() });
    },
  });
}

export function useDeleteSetting() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: sApi.deleteSetting, onSuccess: () => qc.invalidateQueries({ queryKey: ['settings'] }) });
}
