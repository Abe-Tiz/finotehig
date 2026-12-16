import { api } from '../client';

/* Metadata */
export const getPublicStats      = () => api.get('/public/stats');
export const getPublicConfig     = () => api.get('/public/config');
export const getPaymentToggle    = () => api.get('/public/payment-toggle');
export const getPublicCategories = () => api.get('/public/categories');

/* Lawyers */
export const searchLawyersPublic = (params) => api.get('/public/lawyers', { params });
export const searchNearMePublic  = (body)   => api.post('/public/lawyers/near-me', body);
export const searchMapPublic     = (params) => api.get('/public/lawyers/map', { params });
export const getLawyerPublic     = (id)     => api.get(`/public/lawyers/${id}`);
export const getLawyerExtras     = (id)     => api.get(`/public/lawyers/${id}/extras`);
export const getLawyerReviews    = (id)     => api.get(`/public/lawyers/${id}/reviews`);
export const getLawyerSlots      = (id)     => api.get(`/public/lawyers/${id}/slots`);
export const getLawyerServices   = (id)     => api.get(`/public/lawyers/${id}/services`);

/* Services (offerings) */
export const listServicesPublic = (params) => api.get('/public/services', { params });
export const getServicePublic   = (id)     => api.get(`/public/services/${id}`);

/* Courses */
export const listCoursesPublic = (params) => api.get('/public/courses', { params });
export const getCoursePublic   = (id)     => api.get(`/public/courses/${id}`);
export const verifyCertificate = (code)   => api.get(`/public/courses/verify/${code}`);

/* Events */
export const listEventsPublic = (params) => api.get('/public/events', { params });
export const getEventPublic   = (id)     => api.get(`/public/events/${id}`);

/* Media + Podcasts */
// export const listMediaPublic            = (params) => api.get('/public/media', { params });
// export const getMediaPublic             = (id)     => api.get(`/public/media/${id}`);
// export const listPodcastsPublic         = (params) => api.get('/public/media/podcasts', { params });
// export const getPodcastPublic           = (id)     => api.get(`/public/media/podcasts/${id}`);
export const listMediaCategoriesPublic  = ()       => api.get('/public/media/categories');



export const listLawyerSpecialties = () => api.get('/public/lawyers/specialties');




export const listMediaPublic            = (params) => api.get('/public/media', { params });
export const getMediaPublic             = (id)     => api.get(`/public/media/${id}`);
export const listPodcastsPublic         = (params) => api.get('/public/media/podcasts', { params });
// export const getPodcastPublic           = (id)     => api.get(`/public/media/podcasts/${id}`);

export const getPodcastPublic = (id) => api.get(`/public/media/podcasts/${id}`);