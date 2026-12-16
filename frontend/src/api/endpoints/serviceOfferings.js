import { api } from '../client';
import * as pApi from './public';

/* Public reads */
export const listOfferings = (params) => pApi.listServicesPublic(params);
export const getOffering   = (id)     => pApi.getServicePublic(id);

/* Platform mutations */
export const createOffering      = (body)        => api.post('/service-offerings', body);
export const updateOffering      = (id, body)    => api.patch(`/service-offerings/${id}`, body);
export const deactivateOffering  = (id)          => api.delete(`/service-offerings/${id}`);
export const requestService      = (id, body)    => api.post(`/service-offerings/${id}/requests`, body);
export const listMyRequests      = ()            => api.get('/service-offerings/requests/me');
export const getRequest          = (id)          => api.get(`/service-offerings/requests/${id}`);
export const updateRequestStatus = (id, body)    => api.patch(`/service-offerings/requests/${id}/status`, body);