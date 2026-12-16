import { api } from '../client';
import * as pApi from './public';

/* Public reads */
export const searchLawyers = (params) => pApi.searchLawyersPublic(params);
export const searchNearMe  = (body)   => pApi.searchNearMePublic(body);
export const searchMap     = (params) => pApi.searchMapPublic(params);
export const getLawyer     = (id)     => pApi.getLawyerPublic(id);

/* Auth — favorites */
export const addFavorite    = (lawyerId) => api.post(`/search/favorites/${lawyerId}`);
export const removeFavorite = (lawyerId) => api.delete(`/search/favorites/${lawyerId}`);
export const listFavorites  = ()         => api.get('/search/favorites');