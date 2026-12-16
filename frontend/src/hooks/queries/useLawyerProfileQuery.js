// src/hooks/queries/useLawyerProfileQuery.js
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { api } from '../../api/client';

export const useMyVerificationStatus = () =>
  useQuery({
    queryKey: ['lawyer', 'verification-status'],
    queryFn: async () => {
      const res = await api.get('/lawyers/profile/me/status');
      return res.data?.data ?? {};
    },
    staleTime: 3_000,
  });

export const useMyLawyerProfile = () =>
  useQuery({
    queryKey: ['lawyer', 'profile', 'me'],
    queryFn: async () => {
      const res = await api.get('/lawyers/profile/me');
      return res.data?.data ?? {};
    },
  });

export function useUpdateLawyerProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post('/lawyers/profile', body).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lawyer', 'profile'] });
      qc.invalidateQueries({ queryKey: ['lawyer', 'verification-status'] });
      toast.success('Profile saved');
    },
    onError: (e) =>
      toast.error(e?.response?.data?.error?.message || 'Failed to save profile'),
  });
}