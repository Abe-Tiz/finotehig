import { useMutation } from '@tanstack/react-query';
import * as authApi from '../../api/endpoints/auth';
import { unwrap } from '../../api/types';
import { useAuthStore } from '../../store/authStore';

export function useLogin() {
  const setSession = useAuthStore((s) => s.setSession);
  return useMutation({
    mutationFn: async (body) => unwrap(await authApi.login(body)),
    onSuccess: (data) => setSession(data),
  });
}

export function useRegister() {
  const setSession = useAuthStore((s) => s.setSession);
  return useMutation({
    mutationFn: async (body) => unwrap(await authApi.register(body)),
    onSuccess: (data) => setSession(data),
  });
}

// export const useLogout = () =>
//   useMutation({
//     mutationFn: () => authApi.logout(),
//     onSettled: () => useAuthStore.getState().clear(),
//   });

export const useLogout = () =>
  useMutation({
    mutationFn: () => authApi.logout(),
  }); 

export const useForgotPassword = () =>
  useMutation({ mutationFn: (body) => authApi.forgotPassword(body) });

export const useResetPassword = () =>
  useMutation({ mutationFn: (body) => authApi.resetPassword(body) });

export const useChangePassword = () =>
  useMutation({ mutationFn: (body) => authApi.changePassword(body) });

export const useEnableMfa  = () => useMutation({ mutationFn: () => authApi.enableMfa() });
export const useVerifyMfa  = () => useMutation({ mutationFn: (body) => authApi.verifyMfa(body) });
export const useDisableMfa = () => useMutation({ mutationFn: () => authApi.disableMfa() });