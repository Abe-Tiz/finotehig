// src/api/endpoints/appointments.js
import { api } from '../client';

/* ---------- Availability (Authenticated) ---------- */
export const getAvailability = (lawyerId) => 
  api.get(`/appointments/availability/${lawyerId}`);

export const setAvailability = (body) =>
  api.put('/appointments/availability', body);

export const addSlot = (body) =>
  api.post('/appointments/availability/slot', body);

export const editSlot = (id, body) =>
  api.patch(`/appointments/availability/slot/${id}`, body);

export const deleteSlot = (id) =>
  api.delete(`/appointments/availability/slot/${id}`);

/* ---------- Availability (Public) ---------- */
export const getLawyerPublicSlots = (lawyerId) =>
  api.get(`/public/lawyers/${lawyerId}/slots`);

/* ---------- Appointments ---------- */
export const bookAppointment = (body) =>
  api.post('/appointments', body);

export const listAppointments = (params) =>
  api.get('/appointments', { params });

export const getAppointment = (id) =>
  api.get(`/appointments/${id}`);

export const reschedule = (id, body) =>
  api.post(`/appointments/${id}/reschedule`, body);

export const cancelAppointment = (id, body) =>
  api.post(`/appointments/${id}/cancel`, body);

export const completeAppt = (id, body) =>
  api.post(`/appointments/${id}/complete`, body);

/* ---------- Extensions ---------- */
export const requestExtension = (id, body) => 
  api.post(`/appointments/${id}/extend`, body);

export const respondToExtension = (id, body) => 
  api.post(`/appointments/${id}/extension-response`, body);

export const markNoShow = (id) => 
  api.post(`/appointments/${id}/no-show`);

export const acceptAppointment = (id) => 
  api.post(`/appointments/${id}/accept`);

export const startAppointment = (id) =>
  api.post(`/appointments/${id}/start`);