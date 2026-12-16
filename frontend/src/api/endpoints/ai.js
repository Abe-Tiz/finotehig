import { api } from '../client';

// ── Diagnostics ──
export const geminiHealth    = () => api.get('/ai/diagnostics/gemini');
export const embeddingHealth = () => api.get('/ai/diagnostics/embedding');
export const warmup          = () => api.post('/ai/diagnostics/warmup');

// ── Document Analysis ──
export const analyzeDocument = (documentId) => api.post(`/ai/documents/${documentId}/analyze`);
export const getAnalysis     = (documentId) => api.get(`/ai/documents/${documentId}/analysis`);
export const verifyAnalysis  = (analysisId, body) => api.post(`/ai/analysis/${analysisId}/verify`, body);
export const rejectAnalysis  = (analysisId) => api.post(`/ai/analysis/${analysisId}/reject`);
export const listAnalyses    = (params) => api.get('/ai/analyses', { params });

// ── Ask / RAG ──
export const ask             = (body) => api.post('/ai/ask', body);

// ── Drafts ──
export const listDrafts      = (params) => api.get('/ai/drafts', { params });
export const createDraft     = (body) => api.post('/ai/drafts', body);
export const getDraft        = (id) => api.get(`/ai/drafts/${id}`);
export const updateDraftStatus = (id, body) => api.post(`/ai/drafts/${id}/status`, body);

// ── Case Summaries ──
export const summarizeCase   = (caseId) => api.post(`/ai/cases/${caseId}/summarize`);
export const getCaseSummary  = (caseId) => api.get(`/ai/cases/${caseId}/summary`);
export const listCaseSummaries = (params) => api.get('/ai/cases/summaries', { params });
export const verifyCaseSummary = (id) => api.post(`/ai/case-summary/${id}/verify`);
export const rejectCaseSummary = (id) => api.post(`/ai/case-summary/${id}/reject`);

// ── Indexing ──
export const indexStatus     = (params) => api.get('/ai/index/status', { params });
export const ingestText      = (body) => api.post('/ai/ingest/text', body);

// ── Intake Screening ──
export const screenRequest = (requestId) => api.post(`/ai/requests/${requestId}/screen`).then((r) => r.data.data);

// ── Research ──
export const researchLaw = (query) => api.post('/ai/research/search', { query }).then((r) => r.data.data);
export const getSearchHistory = () => api.get('/ai/research/history').then((r) => r.data.data || []);
export const clearSearchHistory = () => api.delete('/ai/research/history');
export const getProclamation = (sourceId) => api.get(`/ai/research/proclamation/${sourceId}`).then((r) => r.data.data);