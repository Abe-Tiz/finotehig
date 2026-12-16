import { api } from '../client';

/* Public read (Matches rating_routes.py) */
export const getLawyerRatings = (lawyerId) => api.get(`/ratings/lawyer/${lawyerId}`);

/* Platform mutations */
export const submitRating   = (body)        => api.post('/ratings', body);
export const editRating     = (id, body)    => api.patch(`/ratings/${id}`, body);
export const replyToRating  = (id, body)    => api.post(`/ratings/${id}/reply`, body);
export const reportRating   = (id, body)    => api.post(`/ratings/${id}/report`, body);
export const moderateRating = (id, body)    => api.post(`/ratings/${id}/moderate`, body);
export const listReports    = (params)      => api.get('/ratings/reports', { params });