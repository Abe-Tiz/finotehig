import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as adminApi from '../../api/endpoints/admin';
import { unwrap } from '../../api/types';
import { qk } from '../../api/queryKeys';
import { extractPaginated } from './_pagination';

/* ── Payment toggle ─────────────────────────────────────────── */
export const usePaymentToggleState = () =>
  useQuery({
    queryKey: qk.paymentToggle(),
    queryFn: async () => unwrap(await adminApi.getPaymentToggle()),
  });

export function useFlipPaymentToggle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => adminApi.flipPaymentToggle(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.paymentToggle() });
      qc.invalidateQueries({ queryKey: ['payment-toggle-logs'] });
    },
  });
}

export const useToggleLogs = (params) =>
  useQuery({
    queryKey: qk.paymentToggleLogs(params || {}),
    queryFn: async () => {
      const res = await adminApi.getToggleLogs(params);
      return extractPaginated(res);
    },
  });

/* ── Notifications ──────────────────────────────────────────── */
export const useAdminNotifications = (params) =>
  useQuery({
    queryKey: qk.adminNotifs(params || {}),
    queryFn: async () => {
      const res = await adminApi.getAllNotifications(params);
      return extractPaginated(res);
    },
  });

/* ── Audit logs ─────────────────────────────────────────────── */
export const useAuditLogs = (params) =>
  useQuery({
    queryKey: qk.auditLogs(params || {}),
    queryFn: async () => {
      const res = await adminApi.getAuditLogs(params);
      return extractPaginated(res);
    },
  });

export const useActivityLogs = (params) =>
  useQuery({
    queryKey: ['admin-activity-logs', params || {}],
    queryFn: async () => extractPaginated(await adminApi.getActivityLogs(params)),
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });

/* ── AI status & query logs ─────────────────────────────────── */
export const useAiStatus = () =>
  useQuery({
    queryKey: ['admin-ai-status'],
    queryFn: async () => unwrap(await adminApi.getAiStatus()),
  });

export const useAiQueryLogs = (params) =>
  useQuery({
    queryKey: qk.aiQueryLogs(params || {}),
    queryFn: async () => {
      const res = await adminApi.getAiQueryLogs(params);
      return extractPaginated(res);
    },
  });

/* ── Dashboard analytics ────────────────────────────────────── */
export const useDashboardAnalytics = () =>
  useQuery({
    queryKey: ['admin-analytics'],
    queryFn: async () => unwrap(await adminApi.getDashboardAnalytics()),
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });

/* ── Trace & Investigation logs ─────────────────────────────── */
export const useTraceLogsConfig = () =>
  useQuery({
    queryKey: ['admin-trace-config'],
    queryFn: async () => unwrap(await adminApi.getTraceLogsConfig()),
  });

export function useUpdateTraceLogsConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body) => unwrap(await adminApi.updateTraceLogsConfig(body)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-trace-config'] });
      qc.invalidateQueries({ queryKey: ['admin-trace-logs'] });
    },
  });
}

export const useTraceLogs = (params, { enabled = true } = {}) =>
  useQuery({
    queryKey: ['admin-trace-logs', params || {}],
    queryFn: async () => unwrap(await adminApi.getTraceLogs(params)),
    enabled,
  });

export const useSystemMonitoring = () =>
  useQuery({
    queryKey: ['admin-system-monitoring'],
    queryFn: async () => unwrap(await adminApi.getSystemMonitoring()),
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });
