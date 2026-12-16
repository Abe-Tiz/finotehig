import { api } from '../client';
import { debug } from '../../lib/debug';

const log = debug('users-api');

export const getMe            = ()     => api.get('/users/me');
export const updateMe         = (body) => api.patch('/users/me', body);

export const listUsers        = (params) => api.get('/users', { params });
export const createUser       = (body)   => api.post('/users', body);
export const getUser          = (id)     => api.get(`/users/${id}`);
export const updateUser       = (id, body) => api.patch(`/users/${id}`, body);
export const changeUserStatus = (id, body) => api.post(`/users/${id}/status`, body);
export const deleteUser       = (id)     => api.delete(`/users/${id}`);
export const getUserPermissions = (id)   => api.get(`/users/${id}/permissions`);

/* Any authenticated role — read your own permissions */
export const getMyPermissions = () =>api.get('/users/me/permissions');

// export const listCustomersForLawyer = (params) =>api.get('/users/lawyer/customers', { params });




export const listCustomersForLawyer = (params) => {
  log.info('GET /users/lawyer/customers', params);
  return api.get('/users/lawyer/customers', { params });
};