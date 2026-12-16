import { api } from '../client';

export const requestWithdrawal  = (body) => api.post('/withdrawals', body);
export const listWithdrawals    = (params) => api.get('/withdrawals', { params });
export const getWithdrawal      = (id)   => api.get(`/withdrawals/${id}`);
export const approveWithdrawal  = (id)   => api.post(`/withdrawals/${id}/approve`);
export const rejectWithdrawal   = (id, body) => api.post(`/withdrawals/${id}/reject`, body || {});
export const processWithdrawal  = (id)   => api.post(`/withdrawals/${id}/process`);