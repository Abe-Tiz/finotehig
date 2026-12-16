import { api } from '../client';

export const listSettings = (params) => api.get('/settings', { params });
export const getSetting   = (key)    => api.get(`/settings/${key}`);
export const upsertSetting= (key, body) => api.put(`/settings/${key}`, body);
export const deleteSetting= (key)    => api.delete(`/settings/${key}`);


export const getPaymentToggle = () => api.get('/admin/payment-toggle');
export const getPublicPaymentToggle = () => api.get('/public/payment-toggle');
export const updatePaymentToggle = (body) => api.post('/admin/payment-toggle', body);
export const getSystemToggle  = () => api.get('/settings/system/toggle');
export const getGlobalPaymentSetting = () => api.get('/settings/payment_toggle:global');
