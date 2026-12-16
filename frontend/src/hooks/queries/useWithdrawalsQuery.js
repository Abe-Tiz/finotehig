import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as wApi from '../../api/endpoints/withdrawals';
import { unwrap } from '../../api/types';
import { qk } from '../../api/queryKeys';

export const useWithdrawals = (params) =>
  useQuery({
    queryKey: qk.withdrawals(params || {}),
    queryFn: async () => {
      const res = await wApi.listWithdrawals(params);
      return { items: res.data.data, meta: res.data.meta };
    },
  });

export const useWithdrawal = (id) =>
  useQuery({
    queryKey: qk.withdrawal(id),
    queryFn: async () => unwrap(await wApi.getWithdrawal(id)),
    enabled: Boolean(id),
  });

export function useRequestWithdrawal() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: wApi.requestWithdrawal, onSuccess: () => qc.invalidateQueries({ queryKey: ['withdrawals'] }) });
}

export function useApproveWithdrawal() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: wApi.approveWithdrawal, onSuccess: () => qc.invalidateQueries({ queryKey: ['withdrawals'] }) });
}

export function useRejectWithdrawal() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ id, body }) => wApi.rejectWithdrawal(id, body), onSuccess: () => qc.invalidateQueries({ queryKey: ['withdrawals'] }) });
}

export function useProcessWithdrawal() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: wApi.processWithdrawal, onSuccess: () => qc.invalidateQueries({ queryKey: ['withdrawals'] }) });
}