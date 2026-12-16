import { useQuery } from '@tanstack/react-query';
import * as pApi from '../../api/endpoints/public';
import { unwrap } from '../../api/types';
import { qk } from '../../api/queryKeys';

export function usePublicStats() {
  return useQuery({
    queryKey: qk.publicStats(),
    queryFn: async () => {
      try {
        return unwrap(await pApi.getPublicStats());
      } catch {
        return {};
      }
    },
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export function usePublicConfig() {
  return useQuery({
    queryKey: qk.publicConfig(),
    queryFn: async () => {
      try {
        return unwrap(await pApi.getPublicConfig());
      } catch {
        return {};
      }
    },
    staleTime: 10 * 60_000,
    retry: false,
  });
}

export function usePublicCategories() {
  return useQuery({
    queryKey: qk.caseCategoriesPublic(),
    queryFn: async () => {
      try {
        return unwrap(await pApi.getPublicCategories());
      } catch {
        return [];
      }
    },
    staleTime: 10 * 60_000,
    retry: false,
  });
}


export function usePublicMedia(params = {}) {
  return useQuery({
    queryKey: ['public-media', params],
    queryFn: async () => unwrap(await pApi.listMediaPublic(params)),
  });
}

export function usePublicPodcasts(params = {}) {
  return useQuery({
    queryKey: ['public-podcasts', params],
    queryFn: async () => unwrap(await pApi.listPodcastsPublic(params)),
  });
}