import { api } from '../client';

export const register         = (body) => api.post('/auth/register', body);
export const login            = (body) => api.post('/auth/login', body);
export const refresh          = (body) => api.post('/auth/refresh', body);
export const logout           = ()     => api.post('/auth/logout');

export const forgotPassword   = (body) => api.post('/auth/password/forgot', body);
export const resetPassword    = (body) => api.post('/auth/password/reset', body);
export const changePassword   = (body) => api.post('/auth/password/change', body);

export const enableMfa        = ()     => api.post('/auth/mfa/enable');
export const verifyMfa        = (body) => api.post('/auth/mfa/verify', body);
export const disableMfa       = ()     => api.post('/auth/mfa/disable');