import { api } from '../client';
import * as pApi from './public';

/* ✅ FIXED: Use the authenticated api client for the dashboard */
export const listEvents = (params) => api.get('/events', { params }); 
export const getEvent   = (id)     => api.get(`/events/${id}`);

/* Platform mutations */
export const createEvent         = (body)         => api.post('/events', body);
export const updateEvent         = (id, body)     => api.patch(`/events/${id}`, body);
export const publishEvent        = (id)           => api.post(`/events/${id}/publish`);
export const registerForEvent    = (id, body)     => api.post(`/events/${id}/register`, body || {});
export const listMyRegistrations = ()             => api.get('/events/registrations/me');
export const listAttendees       = (id)           => api.get(`/events/${id}/attendees`);
export const markAttendance      = (id, userId)   => api.post(`/events/${id}/attendance/${userId}`);
export const listMyCertificates  = ()             => api.get('/events/certificates/me');