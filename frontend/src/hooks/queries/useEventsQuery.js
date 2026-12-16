import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as eApi from '../../api/endpoints/events';
import { unwrap } from '../../api/types';
import { qk } from '../../api/queryKeys';
import toast from 'react-hot-toast';

export const useEvents = (params) => 
  useQuery({ 
    queryKey: qk.events(params || {}), 
    queryFn: async () => unwrap(await eApi.listEvents(params)) 
  });

export const useEvent = (id) => 
  useQuery({ 
    queryKey: qk.event(id), 
    queryFn: async () => unwrap(await eApi.getEvent(id)), 
    enabled: Boolean(id) 
  });

export function useCreateEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => eApi.createEvent(body),
    onSuccess: () => { 
      qc.invalidateQueries({ queryKey: ['events'] }); 
      toast.success('Event created successfully!'); 
    },
    onError: (err) => {
      toast.error(err?.response?.data?.error?.message || 'Failed to create event');
    }
  });
}

export function usePublishEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => eApi.publishEvent(id),
    onSuccess: () => { 
      qc.invalidateQueries({ queryKey: ['events'] }); 
      toast.success('Event published successfully!'); 
    },
  });
}

export function useRegisterForEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => eApi.registerForEvent(id, body),
    onSuccess: (data, variables) => {
      // ✅ Invalidate BOTH lists and the specific event detail
      qc.invalidateQueries({ queryKey: ['event-registrations'] });
      qc.invalidateQueries({ queryKey: qk.event(variables.id) }); 
      qc.invalidateQueries({ queryKey: ['events'] }); 
      
      if (data?.invoice_id) toast.success('Registered! Please complete payment.');
      else toast.success('Successfully registered for event!');
    },
    onError: (err) => {
      // ✅ Show the exact backend error (e.g., "You are already registered")
      const msg = err?.response?.data?.error?.message || 'Registration failed';
      toast.error(msg);
    }
  });
}

export function useUpdateEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => eApi.updateEvent(id, body),
    onSuccess: (data, variables) => {
      qc.invalidateQueries({ queryKey: qk.event(variables.id) });
      qc.invalidateQueries({ queryKey: ['events'] });
      toast.success('Event updated successfully!');
    },
  });
}

export const useMyRegistrations = () => 
  useQuery({ 
    queryKey: qk.eventMyRegs(), 
    queryFn: async () => unwrap(await eApi.listMyRegistrations()) 
  });
  
export const useEventAttendees = (id) => 
  useQuery({ 
    queryKey: ['event-attendees', id], // ✅ Make sure 'id' is in the key
    queryFn: async () => unwrap(await eApi.listAttendees(id)), 
    enabled: Boolean(id) 
  });
export function useMarkAttendance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, userId }) => eApi.markAttendance(id, userId),
    onSuccess: () => { 
      qc.invalidateQueries({ queryKey: ['event-attendees'] }); 
      toast.success('Attendance marked & certificate issued!'); 
    },
  });
}

export const useMyEventCertificates = () => 
  useQuery({ 
    queryKey: qk.eventCertificates(), 
    queryFn: async () => unwrap(await eApi.listMyCertificates()) 
  });