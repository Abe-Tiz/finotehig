// src/hooks/queries/useUsersQuery.js
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as usersApi from '../../api/endpoints/users';
import { unwrap } from '../../api/types';
import { qk } from '../../api/queryKeys';
import { useAuthStore } from '../../store/authStore';
import { extractPaginated } from './_pagination';


const toId = (v) => {
  if (v === null || v === undefined) return '';
  const t = typeof v;
  if (t === 'string' || t === 'number') return String(v);
  // Guard against callers passing an object (e.g. the whole user row)
  if (t === 'object') return String(v._id ?? v.id ?? '');
  return String(v);
};

export function useMe() {
  const token = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: qk.me,
    queryFn: async () => unwrap(await usersApi.getMe()),
    enabled: Boolean(token),
  });
}

export function useUpdateMe() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => usersApi.updateMe(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.me }),
  });
}

export function useUsers(params) {
  const token = useAuthStore((s) => s.accessToken);
  const input = params && typeof params === 'object' ? params : {};
  // Admin user search is named `search` on the API; DataTable exposes it as `q`.
  const { q, ...rest } = input;
  const safe = { ...rest, ...(q !== undefined ? { search: q } : {}) };
  return useQuery({
    queryKey: qk.users(safe),
    queryFn: async () => extractPaginated(await usersApi.listUsers(safe)),
    enabled: Boolean(token),
    placeholderData: (prev) => prev,
  });
}

export function useUser(id) {
  const safeId = toId(id);
  return useQuery({
    queryKey: qk.user(safeId),
    queryFn: async () => unwrap(await usersApi.getUser(safeId)),
    enabled: Boolean(safeId),
  });
}

export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => usersApi.createUser(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });
}

export function useUpdateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => usersApi.updateUser(toId(id), body),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: qk.user(toId(v?.id)) });
    },
  });
}

export function useChangeUserStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => usersApi.changeUserStatus(toId(id), body),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: qk.user(toId(v?.id)) });
    },
  });
}

export function useDeleteUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => usersApi.deleteUser(toId(id)),
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: qk.user(toId(id)) });
    },
  });
}

export function useUserPermissions(id) {
  const safeId = toId(id);
  return useQuery({
    queryKey: qk.userPerms(safeId),
    queryFn: async () => unwrap(await usersApi.getUserPermissions(safeId)),
    enabled: Boolean(safeId),
  });
}

export const useLawyerCustomers = (params) =>
  useQuery({
    queryKey: ['lawyer-customers', params],
    queryFn: async () => {
      const res = await usersApi.listCustomersForLawyer(params);
      const body = res?.data ?? {};
      const items = Array.isArray(body.data) ? body.data : (body.data?.items ?? []);
      const pagination = body.meta?.pagination ?? body.meta ?? {};
      return { items, meta: { pagination } };
    },
    staleTime: 30_000,
  });



/**
 * Search users by email/name. Requires `user.read` permission.
 * If your normal users don't have `user.read`, the backend team must
 * add a narrower endpoint (e.g. POST /documents/:id/share-by-email).
 */
export function useUserSearch(search, { enabled = true } = {}) {
  const token = useAuthStore((s) => s.accessToken);
  const term = (search || '').trim();

  return useQuery({
    queryKey: ['users', 'search', term],
    queryFn: async () => {
      const res = await usersApi.listUsers({ search: term, page: 1, page_size: 10 });
      const body = res?.data ?? {};
      const items = Array.isArray(body.data) ? body.data : (body.data?.items ?? []);
      return items;
    },
    enabled: Boolean(token) && enabled && term.length >= 2,
    staleTime: 30_000,
  });
}
