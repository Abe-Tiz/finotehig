import { api } from '../client';


export const customerProfileApi = {
  getMyProfile: async () => {
    const response = await api.get('/customer/profile');
    return response.data.data;
  },
  
  updateMyProfile: async (data) => {
    const response = await api.put('/customer/profile', data);
    return response.data.data;
  },
};