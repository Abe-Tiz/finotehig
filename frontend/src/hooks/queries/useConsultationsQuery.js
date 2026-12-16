import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as cApi from '../../api/endpoints/consultations';
import { api } from '../../api/client';
import { unwrap } from '../../api/types';

export const consultationKeys = {
  all: ['consultations'],
  detail: (id) => ['consultations', id],
  messages: (id) => ['consultations', id, 'messages'],
  audit: (id) => ['consultations', id, 'audit'],
};

const PAGE_SIZE = 50;

export function useConsultationMessages(id, { enabled = true } = {}) {
  return useInfiniteQuery({
    queryKey: consultationKeys.messages(id),
    queryFn: async ({ pageParam }) => {
      const params = { limit: PAGE_SIZE };
      if (pageParam) params.before = pageParam;
      const res = await api.get(`/consultations/${id}/messages`, { params });
      const payload = res.data?.data;
      return Array.isArray(payload) ? payload : [];
    },
    getNextPageParam: (lastPage) => {
      if (!lastPage || lastPage.length < PAGE_SIZE) return undefined;
      return lastPage[0]?.created_at;
    },
    initialPageParam: undefined,
    enabled: !!id && enabled,
    staleTime: 0,
  });
}

export function useConsultationAudit(id, { enabled = true } = {}) {
  return useQuery({
    queryKey: consultationKeys.audit(id),
    queryFn: async () => {
      const res = await api.get(`/consultations/${id}/audit`);
      return res.data?.data || [];
    },
    enabled: !!id && enabled,
  });
}

export function useConsultations(params) {
  return useQuery({
    queryKey: ['consultations', params || {}],
    queryFn: async () => {
      const res = await cApi.listConsultations(params);
      const payload = res?.data?.data ?? res?.data ?? res;
      
      // ★ Parse the custom envelope from the backend
      return {
        items: Array.isArray(payload) ? payload : (payload?.items ?? []),
        meta: payload?.meta ?? {},
      };
    },
    keepPreviousData: true,
  });
}

// Shared detail key — sits under `['consultations']` so mutations invalidate it
export const useConsultation = (id) =>
  useQuery({
    queryKey: consultationKeys.detail(id),
    queryFn: async () => unwrap(await cApi.getConsultation(id)),
    enabled: Boolean(id),
  });

export function useRequestConsultation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: cApi.requestConsultation,
    onSuccess: () => qc.invalidateQueries({ queryKey: consultationKeys.all }),
  });
}

export function useAcceptConsultation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: cApi.acceptConsultation,
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: consultationKeys.all });
      if (id) qc.invalidateQueries({ queryKey: consultationKeys.detail(id) });
    },
  });
}

export function useDeclineConsultation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: cApi.declineConsultation,
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: consultationKeys.all });
      if (id) qc.invalidateQueries({ queryKey: consultationKeys.detail(id) });
    },
  });
}

export function useCancelConsultation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars) => {
      const id = typeof vars === 'string' ? vars : vars?.id;
      const body = typeof vars === 'string' ? {} : (vars?.body || {});
      return cApi.cancelConsultation(id, body);
    },
    onSuccess: (_data, vars) => {
      const cid = typeof vars === 'string' ? vars : vars?.id;
      qc.invalidateQueries({ queryKey: consultationKeys.all });
      if (cid) qc.invalidateQueries({ queryKey: consultationKeys.detail(cid) });
    },
  });
}

export function useJoinConsultation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: cApi.joinConsultation,
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: consultationKeys.all });
      if (id) qc.invalidateQueries({ queryKey: consultationKeys.detail(id) });
    },
  });
}

export function useCompleteConsultation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: cApi.completeConsultation,
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: consultationKeys.all });
      if (id) qc.invalidateQueries({ queryKey: consultationKeys.detail(id) });
    },
  });
}