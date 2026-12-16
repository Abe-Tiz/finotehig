// src/api/endpoints/customerDashboard.js
import { api } from '../client';

export const getCustomerAnalytics = () => 
  api.get('/customer/dashboard/analytics');