import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as rolesApi from '../../api/endpoints/roles';
import { unwrap } from '../../api/types';
import { qk } from '../../api/queryKeys';
import { extractPaginated } from './_pagination';

export const useRoles = (params) =>
  useQuery({
    queryKey: qk.roles(params || {}),
    queryFn: async () => {
      const res = await rolesApi.listRoles(params);
      const body = res?.data ?? {};
      // Roles endpoint may be paginated or flat
      return Array.isArray(body.data) ? body.data : body;
    },
  });

export const useRole = (id) =>
  useQuery({
    queryKey: qk.role(id),
    queryFn: async () => unwrap(await rolesApi.getRole(id)),
    enabled: Boolean(id),
  });

export function useCreateRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: rolesApi.createRole,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.roles() }),
  });
}

export function useUpdateRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => rolesApi.updateRole(id, body),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: qk.roles() });
      qc.invalidateQueries({ queryKey: qk.role(variables?.id) });
    },
  });
}

export function useDeleteRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: rolesApi.deleteRole,
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: qk.roles() });
      qc.invalidateQueries({ queryKey: qk.role(id) });
    },
  });
}

export function useGrantPermission() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => rolesApi.grantPermission(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.roles() }),
  });
}

export function useRevokePermission() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, code }) => rolesApi.revokePermission(id, code),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.roles() }),
  });
}

export function useBulkGrantPermissions() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => rolesApi.bulkGrantPermissions(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.roles() }),
  });
}

export function useReplacePermissions() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => rolesApi.replacePermissions(id, body),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: qk.roles() });
      qc.invalidateQueries({ queryKey: qk.role(variables?.id) });
    },
  });
}

export function useAssignRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: rolesApi.assignRole,
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: ['user-roles', variables?.user_id] });
      qc.invalidateQueries({ queryKey: qk.userPerms(variables?.user_id) });
    },
  });
}

export function useRevokeRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: rolesApi.revokeRole,
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: ['user-roles', variables?.user_id] });
      qc.invalidateQueries({ queryKey: qk.userPerms(variables?.user_id) });
    },
  });
}

export const useUserRoles = (userId) =>
  useQuery({
    queryKey: ['user-roles', userId],
    queryFn: async () => unwrap(await rolesApi.getUserRoles(userId)),
    enabled: Boolean(userId),
  });
