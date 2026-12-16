import { api } from '../client';

// ✅ Helper to log API calls
const logApi = async (name, promise) => {
  try {
    const res = await promise;
    console.log(`[API SUCCESS] ${name}:`, res.data);
    return res;
  } catch (error) {
    console.error(`[API ERROR] ${name}:`, error.response?.data || error.message);
    throw error;
  }
};

/* =========================================
 * READS (Requires Auth)
 * ========================================= */
export const listMediaPublic    = (params) => logApi('listMediaPublic', api.get('/media', { params }));
export const listPodcastsPublic = (params) => logApi('listPodcastsPublic', api.get('/media/podcasts', { params }));
export const getMediaPublic     = (id)     => logApi('getMediaPublic', api.get(`/media/${id}`));
export const getPodcastPublic   = (id)     => logApi('getPodcastPublic', api.get(`/media/podcasts/${id}`));
export const listCategories     = ()       => logApi('listCategories', api.get('/media/categories'));

/* Authenticated Reads (For Dashboard/Creator Studio) */
export const listMyPodcasts = (params) => logApi('listMyPodcasts', api.get('/media/podcasts', { params }));
export const listMyMedia    = (params) => logApi('listMyMedia', api.get('/media', { params }));

// ✅ FIX: Added listMedia as an alias so existing imports don't crash
export const listMedia = listMyMedia; 
export const listPodcasts = listMyPodcasts;

/* =========================================
 * MUTATIONS (Media & Podcasts)
 * ========================================= */
export const createCategory  = (body)        => api.post('/media/categories', body);
export const updateCategory  = (id, body)    => api.patch(`/media/categories/${id}`, body);
export const deleteCategory  = (id)          => api.delete(`/media/categories/${id}`);

export const createPodcast   = (body)        => api.post('/media/podcasts', body);
export const updatePodcast   = (id, body)    => api.patch(`/media/podcasts/${id}`, body);
export const publishPodcast  = (id)          => api.post(`/media/podcasts/${id}/publish`);
export const addEpisode      = (id, body)    => api.post(`/media/podcasts/${id}/episodes`, body);

export const createMedia     = (body)        => api.post('/media', body);
export const updateMedia     = (id, body)    => api.patch(`/media/${id}`, body);
export const publishMedia    = (id)          => api.post(`/media/${id}/publish`);

/* =========================================
 * CUSTOMER INTERACTIONS (Bookmarks & Playlists)
 * ========================================= */
export const createPlaylist  = (body)        => api.post('/media/playlists', body);
export const listMyPlaylists = ()            => api.get('/media/playlists/me');
export const addPlaylistItem = (id, body)    => api.post(`/media/playlists/${id}/items`, body);

export const addBookmark     = (body)        => api.post('/media/bookmarks', body);
export const listMyBookmarks = ()            => api.get('/media/bookmarks/me');
export const removeBookmark  = (body)        => api.delete('/media/bookmarks', { data: body });



