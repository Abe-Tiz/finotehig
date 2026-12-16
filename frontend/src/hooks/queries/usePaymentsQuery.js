
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import { unwrap } from '../../api/types';

// ── List payments (paginated) ───────────────────────────────────────────────
export const usePayments = (params = {}) =>
  useQuery({
    queryKey: ['payments', params],
    queryFn: async () => {
      const res = await api.get('/payments', { params });
      const d = unwrap(res);
      return Array.isArray(d) ? { items: d, total: d.length } : d;
    },
    staleTime: 30_000,
  });

// ── Single payment ──────────────────────────────────────────────────────────
export const usePayment = (id) =>
  useQuery({
    queryKey: ['payments', id],
    queryFn: async () => {
      const res = await api.get(`/payments/${id}`);
      return unwrap(res);
    },
    enabled: !!id,
  });

// ── Create order (gateway redirect) ────────────────────────────────────────
export const useCreatePaymentOrder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body) => {
      const res = await api.post('/payments/create-order', body);
      return unwrap(res);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payments'] }),
  });
};

// ── Initiate payment (push / USSD) ─────────────────────────────────────────
export const useInitiatePayment = () => {
  return useMutation({
    mutationFn: async (body) => {
      const res = await api.post('/payments/initiate-payment', body);
      return unwrap(res);
    },
  });
};

// ── Refunds (FR-40) ────────────────────────────────────────────────────────
export const useRefunds = (params = {}) =>
  useQuery({
    queryKey: ['payments', 'refunds', params],
    queryFn: async () => {
      const res = await api.get('/payments/refunds', { params });
      return unwrap(res);
    },
    staleTime: 20_000,
  });

export const useRequestRefund = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body) => unwrap(await api.post('/payments/refunds', body)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payments'] }),
  });
};

export const useApproveRefund = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id) => unwrap(await api.post(`/payments/refunds/${id}/approve`)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payments'] });
      qc.invalidateQueries({ queryKey: ['wallet'] });
      qc.invalidateQueries({ queryKey: ['invoices'] });
    },
  });
};

export const useRejectRefund = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, reason }) =>
      unwrap(await api.post(`/payments/refunds/${id}/reject`, { reason })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payments'] }),
  });
};