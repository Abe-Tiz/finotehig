import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';

export const useNotificationTemplates = (search = '', channel = '') => {
  return useQuery({
    queryKey: ['notification-templates', search, channel],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (channel && channel !== 'all') params.append('channel', channel);
      
      const res = await api.get(`/notifications_temp?${params.toString()}`);
      return res.data.data;
    },
  });
};

export const useSaveNotificationTemplate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data) => api.post('/notifications_temp', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notification-templates'] }),
  });
};

export const useDeleteNotificationTemplate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.delete(`/notifications_temp/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notification-templates'] }),
  });
};

export const usePreviewNotificationTemplate = () => {
  return useMutation({
    mutationFn: (data) => api.post('/notifications_temp/preview', data),
  });
};