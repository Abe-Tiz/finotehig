import { api } from '../client';

/* Lawyer profile */
export const upsertLawyerProfile   = (body) => api.post('/lawyers/profile', body);
export const getMyLawyerProfile    = ()     => api.get('/lawyers/profile/me');
export const setLawyerLocation     = (body) => api.post('/lawyers/profile/location', body);

/* Customer profile */
export const upsertCustomerProfile = (body) => api.post('/lawyers/customer/profile', body);
export const setCustomerLocation   = (body) => api.post('/lawyers/customer/location', body);

/* Public reads */
export const getPublicLawyer       = (id)   => api.get(`/public/lawyers/${id}`);
export const getPublicLawyerExtras = (id)   => api.get(`/public/lawyers/${id}/extras`);
export const listPublicLawyers     = (p)    => api.get('/public/lawyers', { params: p });