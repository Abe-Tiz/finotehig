// src/api/endpoints/cases.js
import { api } from '../client';
import { debug } from '../../lib/debug';

const log = debug('cases-api');

export const listCases = (params) => {
  log.info('GET /cases', params);
  return api.get('/cases', { params });
};

export const getCase = (id) => {
  log.info('GET /cases/:id', id);
  return api.get(`/cases/${id}`);
};

export const createCase = (body) => {
  log.info('POST /cases', body);
  return api.post('/cases', body);
};

export const updateCase = (id, body) => {
  log.info('PATCH /cases/:id', id, body);
  return api.patch(`/cases/${id}`, body);
};

export const changeCaseStatus = (id, body) => {
  log.info('POST /cases/:id/status', id, body);
  return api.post(`/cases/${id}/status`, body);
};

export const deleteCase = (id) => {
  log.info('DELETE /cases/:id', id);
  return api.delete(`/cases/${id}`);
};

export const listCaseCategories = () => {
  log.info('GET /cases/categories');
  return api.get('/cases/categories');
};

export const listNotes = (caseId) => {
  log.info('GET /cases/:id/notes', caseId);
  return api.get(`/cases/${caseId}/notes`);
};

export const addNote = (caseId, body) => {
  log.info('POST /cases/:id/notes', caseId, body);
  return api.post(`/cases/${caseId}/notes`, body);
};

export const editNote = (noteId, body) => {
  log.info('PATCH /cases/notes/:id', noteId, body);
  return api.patch(`/cases/notes/${noteId}`, body);
};

export const deleteNote = (noteId) => {
  log.info('DELETE /cases/notes/:id', noteId);
  return api.delete(`/cases/notes/${noteId}`);
};

export const getTimeline = (caseId) => {
  log.info('GET /cases/:id/timeline', caseId);
  return api.get(`/cases/${caseId}/timeline`);
};


// // src/api/endpoints/cases.js
// import { api } from '../client';
// import { debug } from '../../lib/debug';

// const log = debug('cases-api');


// import * as pApi from './public';

// // public
// export const listCategories = () => pApi.getPublicCategories();


// export const listCases = (params) => {
//   log.info('GET /cases', params);
//   return api.get('/cases', { params });
// };

// export const getCase = (id) => {
//   log.info('GET /cases/:id', id);
//   return api.get(`/cases/${id}`);
// };

// export const createCase = (body) => {
//   log.info('POST /cases', body);
//   return api.post('/cases', body);
// };

// export const updateCase = (id, body) => {
//   log.info('PATCH /cases/:id', id, body);
//   return api.patch(`/cases/${id}`, body);
// };

// export const changeCaseStatus = (id, body) => {
//   log.info('POST /cases/:id/status', id, body);
//   return api.post(`/cases/${id}/status`, body);
// };

// export const deleteCase = (id) => {
//   log.info('DELETE /cases/:id', id);
//   return api.delete(`/cases/${id}`);
// };

// /* ── NEW: categories (per Postman Phase2 collection) ── */
// export const listCaseCategories = () => {
//   log.info('GET /cases/categories');
//   return api.get('/cases/categories');
// };

// export const listNotes = (caseId) => {
//   log.info('GET /cases/:id/notes', caseId);
//   return api.get(`/cases/${caseId}/notes`);
// };

// export const addNote = (caseId, body) => {
//   log.info('POST /cases/:id/notes', caseId, body);
//   return api.post(`/cases/${caseId}/notes`, body);
// };

// export const getTimeline = (caseId) => {
//   log.info('GET /cases/:id/timeline', caseId);
//   return api.get(`/cases/${caseId}/timeline`);
// };