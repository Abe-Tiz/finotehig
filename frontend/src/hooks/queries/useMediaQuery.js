import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as mApi from '../../api/endpoints/media';
import { unwrap } from '../../api/types';

/* Reads */
export const useMediaCategories = () => useQuery({ 
  queryKey: ['media-categories'], 
  queryFn: async () => {
    const res = await mApi.listCategories();
    const data = unwrap(res);
    console.log("[HOOK] useMediaCategories Data:", data);
    return data;
  } 
});

export const usePublicPodcasts = (params) => useQuery({ 
  queryKey: ['public-podcasts', params || {}], 
  queryFn: async () => {
    const res = await mApi.listPodcastsPublic(params);
    const data = unwrap(res);
    console.log("[HOOK] usePublicPodcasts Data:", data);
    return data;
  } 
});

export const usePublicMedia = (params) => useQuery({ 
  queryKey: ['public-media', params || {}], 
  queryFn: async () => {
    const res = await mApi.listMediaPublic(params);
    const data = unwrap(res);
    console.log("[HOOK] usePublicMedia Data:", data);
    return data;
  } 
});

export const usePodcasts = (params) => useQuery({ 
  queryKey: ['podcasts', params || {}], 
  queryFn: async () => {
    const res = await mApi.listMyPodcasts(params);
    const data = unwrap(res);
    console.log("[HOOK] usePodcasts (Lawyer) Data:", data);
    return data;
  } 
});

export const useMedia = (params) => useQuery({ 
  queryKey: ['media', params || {}], 
  queryFn: async () => {
    const res = await mApi.listMyMedia(params);
    const data = unwrap(res);
    console.log("[HOOK] useMedia (Lawyer) Data:", data);
    return data;
  } 
});

export const usePodcast = (id) => useQuery({ 
  queryKey: ['podcast', id], 
  queryFn: async () => unwrap(await mApi.getPodcastPublic(id)), 
  enabled: Boolean(id) 
});

export const useMediaItem = (id) => useQuery({ 
  queryKey: ['media', id], 
  queryFn: async () => unwrap(await mApi.getMediaPublic(id)), 
  enabled: Boolean(id) 
});

/* Mutations (unchanged) */
export function useCreatePodcast() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (body) => mApi.createPodcast(body), onSuccess: () => qc.invalidateQueries({ queryKey: ['podcasts'] }) });
}
export function usePublishPodcast() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id) => mApi.publishPodcast(id), onSuccess: () => qc.invalidateQueries({ queryKey: ['podcasts'] }) });
}
export function useAddEpisode() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ id, body }) => mApi.addEpisode(id, body), onSuccess: () => qc.invalidateQueries({ queryKey: ['podcasts'] }) });
}
export function useCreateMedia() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (body) => mApi.createMedia(body), onSuccess: () => qc.invalidateQueries({ queryKey: ['media'] }) });
}
export function usePublishMedia() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id) => mApi.publishMedia(id), onSuccess: () => qc.invalidateQueries({ queryKey: ['media'] }) });
}


export const useMyPlaylists = () => useQuery({ queryKey: ['playlists'], queryFn: async () => unwrap(await mApi.listMyPlaylists()) });
export function useCreatePlaylist() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (body) => mApi.createPlaylist(body), onSuccess: () => qc.invalidateQueries({ queryKey: ['playlists'] }) });
}


/* Bookmarks */
export const useMyBookmarks = () => useQuery({ queryKey: ['bookmarks'], queryFn: async () => unwrap(await mApi.listMyBookmarks()) });

export function useAddBookmark() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (body) => mApi.addBookmark(body), onSuccess: () => qc.invalidateQueries({ queryKey: ['bookmarks'] }) });
}

export function useRemoveBookmark() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (body) => mApi.removeBookmark(body), onSuccess: () => qc.invalidateQueries({ queryKey: ['bookmarks'] }) });
}


export const useUpdatePodcast = () => {
  const qc = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, body }) => mApi.updatePodcast(id, body),
    onSuccess: (data, variables) => {
      // 1. Refresh the specific podcast data (so the editor stays in sync)
      qc.invalidateQueries({ queryKey: ['podcast', variables.id] });
      
      // 2. Refresh the main lists so Creator Studio updates instantly
      qc.invalidateQueries({ queryKey: ['podcasts'] });
      qc.invalidateQueries({ queryKey: ['public-podcasts'] });
    },
    onError: (err) => {
      console.error('[useUpdatePodcast] mutation error:', {
        status: err?.response?.status,
        data: err?.response?.data,
        message: err?.message,
      });
    },
  });
};


export const useUpdateMedia = () => {
  const qc = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, body }) => {
      console.log(`[useUpdateMedia] Firing PATCH to /media/${id}`);
      return mApi.updateMedia(id, body);
    },
    onSuccess: (data, variables) => {
      console.log('[useUpdateMedia] Server returned 200 OK:', data);
      qc.invalidateQueries({ queryKey: ['media', variables.id] });
      qc.invalidateQueries({ queryKey: ['media'] });
      qc.invalidateQueries({ queryKey: ['public-media'] });
    },
    onError: (err) => {
      console.error('[useUpdateMedia] Server returned error:', {
        status: err?.response?.status,
        data: err?.response?.data,
        msg: err?.message
      });
    }
  });
};