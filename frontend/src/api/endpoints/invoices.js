import { api } from '../client';

export const createInvoice = (body) => api.post('/invoices', body);
export const listInvoices  = (params) => api.get('/invoices', { params });
export const getInvoice    = (id)   => api.get(`/invoices/${id}`);
export const voidInvoice   = (id, body) => api.post(`/invoices/${id}/void`, body);
export const payInvoiceWithWallet = (id, body) => api.post(`/invoices/${id}/pay-wallet`, body || {});