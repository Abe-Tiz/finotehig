import { api } from '../client';

export const initiatePayment = (body) => api.post('/payments/initiate', body);
export const listPayments    = (params) => api.get('/payments', { params });
export const getPayment      = (id)   => api.get(`/payments/${id}`);
export const getAddisPayDetails = (id) => api.get(`/payments/${id}/addispay/details`);
export const getAddisPayReceipt = (id) => api.get(`/payments/${id}/addispay/receipt`);
export const getPaymentsByInvoice = (invoiceId) => api.get(`/payments/invoice/${invoiceId}`);

export const listRefunds     = (params) => api.get('/payments/refunds', { params });
export const requestRefund   = (body) => api.post('/payments/refunds', body);
export const approveRefund   = (id)   => api.post(`/payments/refunds/${id}/approve`);
export const rejectRefund    = (id, body) => api.post(`/payments/refunds/${id}/reject`, body || {});
