import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as wApi from '../../api/endpoints/wallets';
import { unwrap } from '../../api/types';
import { qk } from '../../api/queryKeys';

export const useMyWallet = () =>
  useQuery({ queryKey: qk.wallet(), queryFn: async () => unwrap(await wApi.getMyWallet()) });

export const useMyTransactions = (params) =>
  useQuery({
    queryKey: qk.walletTxns(params || {}),
    queryFn: async () => unwrap(await wApi.getMyTransactions(params)),
  });

export function useTopupWallet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body) => unwrap(await wApi.topupWallet(body)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['wallet'] }),
  });
}

export function useTransferWallet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body) => unwrap(await wApi.transferWallet(body)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wallet'] });
    },
  });
}

export const useAllWallets = (params = {}) =>
  useQuery({
    queryKey: ['wallet', 'admin-list', params],
    queryFn: async () => unwrap(await wApi.listAllWallets(params)),
    staleTime: 20_000,
  });

export const useWalletByUser = (userId) =>
  useQuery({
    queryKey: qk.walletByUser(userId),
    queryFn: async () => unwrap(await wApi.getWalletByUser(userId)),
    enabled: Boolean(userId),
  });

export const useUserTransactions = (userId, params) =>
  useQuery({
    queryKey: ['wallet', 'user-txns', userId, params || {}],
    queryFn: async () => unwrap(await wApi.getUserTransactions(userId, params)),
    enabled: Boolean(userId),
  });

export function useAdminAdjustWallet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body) => unwrap(await wApi.adminAdjustWallet(body)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['wallet'] }),
  });
}

export function useFreezeWallet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body) => unwrap(await wApi.freezeWallet(body)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['wallet'] }),
  });
}

export function useUnfreezeWallet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body) => unwrap(await wApi.unfreezeWallet(body)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['wallet'] }),
  });
}

export function useReconcileWallet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ walletId, auto_correct = false }) =>
      unwrap(await wApi.reconcileWallet(walletId, { auto_correct })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['wallet'] }),
  });
}

export function useReconcileAllWallets() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body) => unwrap(await wApi.reconcileAllWallets(body)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['wallet'] }),
  });
}
