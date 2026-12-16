import { api } from '../client';

/* Lawyer writes */
export const uploadCredential = (formData) =>
  api.post('/credentials/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
export const linkCredential     = (body)   => api.post('/credentials/link', body);
export const listMyCredentials  = (params) => api.get('/credentials/me', { params });
export const getCredential      = (id)     => api.get(`/credentials/${id}`);
export const downloadCredential = (id)     =>
  api.get(`/credentials/${id}/download`, { responseType: 'blob' });
export const editCredential     = (id, b)  => api.patch(`/credentials/${id}`, b);
export const deleteCredential   = (id)     => api.delete(`/credentials/${id}`);

/* Admin */
export const verifyQueue       = (params)   => api.get('/credentials/verify-queue', { params });
export const verifyCredential  = (id, body) => api.post(`/credentials/${id}/verify`, body);

/* Publications */
export const addPublication     = (body) => api.post('/credentials/publications', body);
export const listMyPublications = ()     => api.get('/credentials/publications/me');