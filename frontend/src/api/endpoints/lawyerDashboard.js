import { api } from '../client';

export const getLawyerAnalytics = () =>
  api.get('/lawyer/dashboard/analytics');