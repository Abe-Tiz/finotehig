import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as permApi from '../../api/endpoints/permissions';
import { unwrap } from '../../api/types';
import { qk } from '../../api/queryKeys';

export const usePermissions = () =>
  useQuery({
    queryKey: qk.permissions(),
    queryFn: async () => {
      const res = await permApi.listPermissions();
      const body = res?.data ?? {};
      return Array.isArray(body.data) ? body.data : body;
    },
  });

export const usePermissionModules = () =>
  useQuery({
    queryKey: ['permission-modules'],
    queryFn: async () => unwrap(await permApi.listPermissionModules()),
    staleTime: 10 * 60_000,
  });

export function useCreatePermission() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: permApi.createPermission,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.permissions() }),
  });
}

export function useUpdatePermission() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => permApi.updatePermission(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.permissions() }),
  });
}

export function useDeletePermission() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: permApi.deletePermission,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.permissions() }),
  });
}