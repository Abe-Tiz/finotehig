import { api } from '../client';

export const getLoyaltyDashboard = () => api.get('/loyalty/me/dashboard').then(r => r.data.data);
export const getLoyaltyHistory = (limit = 100) => api.get(`/loyalty/me/history?limit=${limit}`).then(r => r.data.data);
export const getLoyaltyTiers = (role) => api.get(`/loyalty/tiers?target_role=${role || ''}`).then(r => r.data.data);
export const redeemPoints = (points) => api.post('/loyalty/redeem', { points }).then(r => r.data.data);