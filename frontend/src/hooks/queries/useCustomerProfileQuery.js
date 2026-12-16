import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { customerProfileApi } from '../../api/endpoints/customerProfileApi';
import { useAuthStore } from '../../store/authStore';

export function useMyCustomerProfile() {
  return useQuery({
    queryKey: ['customerProfile', 'me'],
    queryFn: customerProfileApi.getMyProfile,
    staleTime: 60_000,
  });
}

export function useUpdateCustomerProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: customerProfileApi.updateMyProfile,
    onSuccess: (data) => {
      queryClient.setQueryData(['customerProfile', 'me'], data);
      const auth = useAuthStore.getState();
      if (auth.user && data) {
        auth.setUser({
          ...auth.user,
          full_name: data.full_name ?? auth.user.full_name,
          phone: data.phone ?? auth.user.phone,
        });
      }
      toast.success('Profile updated successfully!');
    },
    onError: (error) => {
      toast.error(
        error?.response?.data?.error?.message ||
        error?.response?.data?.message ||
        'Failed to update profile'
      );
    },
  });
}
