// import { api } from '../client';

// export const createFolder   = (body) => api.post('/documents/folders', body);
// export const listFolders    = (params) => api.get('/documents/folders', { params });

// export const uploadDocument = (formData) =>
//   api.post('/documents/upload', formData, {
//     headers: { 'Content-Type': 'multipart/form-data' },
//   });

// export const listDocuments  = (params) => api.get('/documents', { params });
// export const getDocument    = (id)     => api.get(`/documents/${id}`);
// export const downloadDocument = (id)   =>
//   api.get(`/documents/${id}/download`, { responseType: 'blob' });

// export const addVersion     = (id, formData) =>
//   api.post(`/documents/${id}/versions`, formData, {
//     headers: { 'Content-Type': 'multipart/form-data' },
//   });
// export const listVersions   = (id)     => api.get(`/documents/${id}/versions`);

// export const shareDocument  = (id, body) => api.post(`/documents/${id}/share`, body);
// export const unshareDocument= (id, userId) => api.delete(`/documents/${id}/share/${userId}`);
// export const getAccessLogs  = (id)     => api.get(`/documents/${id}/access-logs`);
// export const deleteDocument = (id)     => api.delete(`/documents/${id}`);



// src/api/endpoints/documents.js
import { api } from '../client';
import { debug } from '../../lib/debug';

const log = debug('documents-api');

/* ══════════════════════════════════════════════
 *  FOLDERS
 * ══════════════════════════════════════════════ */
export const createFolder = (body) => {
  log.info('POST /documents/folders', body);
  return api.post('/documents/folders', body);
};

export const listFolders = (params) => {
  log.info('GET /documents/folders', params);
  return api.get('/documents/folders', { params });
};

/* ══════════════════════════════════════════════
 *  DOCUMENTS
 * ══════════════════════════════════════════════ */
export const uploadDocument = (formData, config = {}) => {
  log.info('POST /documents/upload', {
    file: formData.get?.('file')?.name,
    case_id: formData.get?.('case_id'),
    folder_id: formData.get?.('folder_id'),
  });
  return api.post('/documents/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    ...config,
  });
};

export const listDocuments = (params) => {
  log.info('GET /documents', params);
  return api.get('/documents', { params });
};

export const getDocument = (id) => {
  log.info('GET /documents/:id', id);
  return api.get(`/documents/${id}`);
};

export const downloadDocument = async (id, fileName) => {
  log.info('GET /documents/:id/download', id);
  const res = await api.get(`/documents/${id}/download`, {
    responseType: 'blob',
  });

  // Client-side download convenience
  if (typeof window !== 'undefined' && res?.data instanceof Blob) {
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName || 'document';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return res;
};

export const addVersion = (id, formData) => {
  log.info('POST /documents/:id/versions', id);
  return api.post(`/documents/${id}/versions`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

export const listVersions = (id) => {
  log.info('GET /documents/:id/versions', id);
  return api.get(`/documents/${id}/versions`);
};

export const shareDocument = (id, body) => {
  log.info('POST /documents/:id/share', id, body);
  return api.post(`/documents/${id}/share`, body);
};

export const unshareDocument = (id, userId) => {
  log.info('DELETE /documents/:id/share/:userId', id, userId);
  return api.delete(`/documents/${id}/share/${userId}`);
};

export const getAccessLogs = (id) => {
  log.info('GET /documents/:id/access-logs', id);
  return api.get(`/documents/${id}/access-logs`);
};

export const deleteDocument = (id) => {
  log.info('DELETE /documents/:id', id);
  return api.delete(`/documents/${id}`);
};


export const listShares = (id) => {
  log.info('GET /documents/:id/shares', id);
  return api.get(`/documents/${id}/shares`);
};


export const deleteFolder = (id) => {
  log.info('DELETE /documents/folders/:id', id);
  return api.delete(`/documents/folders/${id}`);
};