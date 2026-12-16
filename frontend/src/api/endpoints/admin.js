import { api } from '../client';

export const getPaymentToggle   = ()      => api.get('/admin/payment-toggle');
export const flipPaymentToggle  = (body)  => api.post('/admin/payment-toggle', body);
export const getToggleLogs      = (params)=> api.get('/admin/payment-toggle/logs', { params });
export const getAllNotifications = (params)=> api.get('/admin/notifications', { params });
export const getAuditLogs       = (params)=> api.get('/admin/audit-logs', { params });
export const exportAuditLogs    = (params)=> api.get('/admin/audit-logs/export', { params, responseType: 'blob' });
export const getActivityLogs    = (params)=> api.get('/admin/activity-logs', { params });
export const exportActivityLogs = (params)=> api.get('/admin/activity-logs/export', { params, responseType: 'blob' });
export const getAiStatus        = ()      => api.get('/admin/ai/status');
export const getAiQueryLogs     = (params)=> api.get('/admin/ai/query-logs', { params });
export const getDashboardAnalytics = () => api.get('/admin/analytics');
export const getSystemReport = (params) => api.get('/admin/reports', { params });
export const exportSystemReport = (params) => api.get('/admin/reports/export', { params, responseType: 'blob' });
export const getTraceLogsConfig = ()      => api.get('/admin/trace-logs/config');
export const updateTraceLogsConfig = (body) => api.post('/admin/trace-logs/config', body);
export const getTraceLogs       = (params)=> api.get('/admin/trace-logs', { params });
export const getSystemMonitoring = () => api.get('/admin/system-monitoring');
