import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as aApi from '../../api/endpoints/appointments';
import { unwrap } from '../../api/types';
import { qk } from '../../api/queryKeys';

/* ================= AVAILABILITY ================= */
export const useAvailability = (lawyerId) =>
  useQuery({
    queryKey: qk.availability(lawyerId),
    queryFn: async () => {
      const payload = unwrap(await aApi.getAvailability(lawyerId));
      return Array.isArray(payload) ? payload : (payload?.items ?? []);
    },
    enabled: Boolean(lawyerId),
  });

export const usePublicLawyerSlots = (lawyerId) =>
  useQuery({
    queryKey: ['public-lawyer-slots', lawyerId],
    queryFn: async () => {
      const payload = unwrap(await aApi.getAvailability(lawyerId));
      return Array.isArray(payload) ? payload : (payload?.items ?? []);
    },
    enabled: Boolean(lawyerId),
  });

export function useAddSlot(lawyerId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: aApi.addSlot,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.availability(lawyerId) });
      qc.invalidateQueries({ queryKey: ['public-lawyer-slots', lawyerId] });
    },
  });
}

export function useDeleteSlot(lawyerId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: aApi.deleteSlot,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.availability(lawyerId) });
      qc.invalidateQueries({ queryKey: ['public-lawyer-slots', lawyerId] });
    },
  });
}


/* ================= APPOINTMENTS ================= */
export function useAppointments(params) {
  return useQuery({
    queryKey: qk.appointments(params || {}),
    queryFn: async () => {
      const res = await aApi.listAppointments(params);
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
export const useAppointment = (id) =>
  useQuery({
    queryKey: qk.appointment(id),
    queryFn: async () => unwrap(await aApi.getAppointment(id)),
    enabled: Boolean(id),
  });

export function useBookAppointment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: aApi.bookAppointment,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['appointments'] });
      qc.invalidateQueries({ queryKey: ['public-lawyer-slots'] });
    },
  });
}

// ★ UPDATED: Now invalidates the specific detail page too
export function useCancelAppointment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => aApi.cancelAppointment(id, body),
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ['appointments'] });
      if (variables?.id) qc.invalidateQueries({ queryKey: qk.appointment(variables.id) });
    },
  });
}

// ★ UPDATED
export function useCompleteAppointment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id }) => aApi.completeAppt(id),
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ['appointments'] });
      if (variables?.id) qc.invalidateQueries({ queryKey: qk.appointment(variables.id) });
    },
  });
}

// ★ UPDATED
export function useMarkNoShow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id }) => aApi.markNoShow(id),
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ['appointments'] });
      if (variables?.id) qc.invalidateQueries({ queryKey: qk.appointment(variables.id) });
    },
  });
}

// ★ UPDATED
export function useAcceptAppointment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id }) => aApi.acceptAppointment(id),
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ['appointments'] });
      if (variables?.id) qc.invalidateQueries({ queryKey: qk.appointment(variables.id) });
    },
  });
}

export function useStartAppointment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id }) => aApi.startAppointment(id),
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ['appointments'] });
      if (variables?.id) qc.invalidateQueries({ queryKey: qk.appointment(variables.id) });
    },
  });
}

// ★ UPDATED
export function useRescheduleAppointment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => aApi.reschedule(id, body),
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ['appointments'] });
      if (variables?.id) qc.invalidateQueries({ queryKey: qk.appointment(variables.id) });
    },
  });
}

/* ================= EXTENSIONS ================= */
// ★ UPDATED
export function useRequestExtension() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => aApi.requestExtension(id, body),
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ['appointments'] });
      if (variables?.id) qc.invalidateQueries({ queryKey: qk.appointment(variables.id) });
    },
  });
}

// ★ UPDATED
export function useRespondExtension() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => aApi.respondToExtension(id, body),
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ['appointments'] });
      if (variables?.id) qc.invalidateQueries({ queryKey: qk.appointment(variables.id) });
    },
  });
}