import { api } from '../client';

export const listPermissions  = ()          => api.get('/permissions');
export const createPermission = (body)      => api.post('/permissions', body);
export const updatePermission = (id, body)  => api.patch(`/permissions/${id}`, body);
export const deletePermission = (id)        => api.delete(`/permissions/${id}`);
export const listPermissionModules = () => api.get('/permissions/modules');