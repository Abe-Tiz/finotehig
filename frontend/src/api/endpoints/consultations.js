import { api } from '../client';

export const listConsultations = (params) => api.get('/consultations', { params });
export const getConsultation = (id) => api.get(`/consultations/${id}`);
export const requestConsultation = (body) => api.post('/consultations', body);

export const acceptConsultation = (id) => api.post(`/consultations/${id}/accept`);
export const declineConsultation = (id) => api.post(`/consultations/${id}/decline`);
export const cancelConsultation = (id, body = {}) => api.post(`/consultations/${id}/cancel`, body);
export const joinConsultation = (id) => api.post(`/consultations/${id}/join`);
export const completeConsultation = (id) => api.post(`/consultations/${id}/complete`);
export const getMessages = (id) => api.get(`/consultations/${id}/messages`);
export const sendMessage = (id, body) => api.post(`/consultations/${id}/messages`, body);   