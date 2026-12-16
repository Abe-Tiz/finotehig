import { api } from '../client';

export const listRoles           = ()            => api.get('/roles');
export const createRole          = (body)        => api.post('/roles', body);
export const getRole             = (id)          => api.get(`/roles/${id}`);
export const updateRole          = (id, body)    => api.patch(`/roles/${id}`, body);
export const deleteRole          = (id)          => api.delete(`/roles/${id}`);

export const grantPermission     = (id, body)    => api.post(`/roles/${id}/permissions`, body);
export const revokePermission    = (id, code)    => api.delete(`/roles/${id}/permissions/${code}`);
export const bulkGrantPermissions= (id, body)    => api.post(`/roles/${id}/permissions/bulk`, body);
export const replacePermissions  = (id, body)    => api.put(`/roles/${id}/permissions`, body);

export const assignRole          = (body)        => api.post('/roles/assign', body);
export const revokeRole          = (body)        => api.delete('/roles/assign', { data: body });
export const getUserRoles        = (userId)      => api.get(`/roles/user/${userId}`);