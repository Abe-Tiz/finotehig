import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as sApi from '../../api/endpoints/search';
import { unwrap } from '../../api/types';
import { qk } from '../../api/queryKeys';
import * as pApi from '../../api/endpoints/public';

/* Public reads */
export const useLawyerSearch = (params) =>
  useQuery({
    queryKey: qk.lawyerSearch(params || {}),
    queryFn: async () => unwrap(await sApi.searchLawyers(params)),
  });

export const useSearchNearMe = () =>
  useMutation({
    mutationFn: (body) => sApi.searchNearMe(body).then((r) => unwrap(r)),
  });

export const useSearchMap = (params) =>
  useQuery({
    queryKey: qk.lawyerMap(params || {}),
    queryFn: async () => unwrap(await sApi.searchMap(params)),
    enabled: Boolean(params),
  });

export function useFeaturedLawyers(limit = 3) {
  return useQuery({
    queryKey: ['featured-lawyers', limit],
    queryFn: async () => {
      try {
        const res = await sApi.searchLawyers({ limit, min_rating: 4 });
        const data = unwrap(res);
        return Array.isArray(data) ? data : data?.items || [];
      } catch {
        return [];
      }
    },
    staleTime: 5 * 60_000,
    retry: false,
  });
}

/* Auth — favorites */
export function useAddFavorite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (lawyerId) => sApi.addFavorite(lawyerId),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.favorites() }),
  });
}

export function useRemoveFavorite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (lawyerId) => sApi.removeFavorite(lawyerId),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.favorites() }),
  });
}

export const useFavorites = () =>
  useQuery({
    queryKey: qk.favorites(),
    queryFn: async () => unwrap(await sApi.listFavorites()),
  });



export function useLawyerSpecialties() {
  return useQuery({
    queryKey: ['lawyer-specialties'],
    queryFn: async () => {
      try {
        const res = await pApi.listLawyerSpecialties();
        const data = unwrap(res);
        return Array.isArray(data) ? data : [];
      } catch {
        return [];
      }
    },
    staleTime: 10 * 60_000,
    retry: false,
  });
}  