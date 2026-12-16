import { api } from '../client';

// export const submitKyc   = (body)     => api.post('/kyc/submit', body);
// export const listPending = (params)   => api.get('/kyc/pending', { params });
// export const approveKyc  = (id, body) => api.post(`/kyc/${id}/approve`, body);
// export const rejectKyc   = (id, body) => api.post(`/kyc/${id}/reject`, body);


/* ────────── Lawyer / Customer ────────── */
export const submitKyc = (body) => api.post('/kyc/submit', body);

/* ────────── KYC file upload (multipart, mirrors /credentials/upload) ────────── */
export const uploadKycFile = (formData) =>
  api.post('/documents/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

/* ────────── Admin ────────── */
export const listPending = (params) => api.get('/kyc/pending', { params });
export const approveKyc  = (id, body) => api.post(`/kyc/${id}/approve`, body || { tier: 2 });
export const rejectKyc   = (id, body) => api.post(`/kyc/${id}/reject`, body);
export const downloadKycFile = (kycId, field) => api.get(`/kyc/${kycId}/file/${field}?download=1`, { responseType: 'blob' });
export const getKycFileBlob   = (kycId, field) => api.get(`/kyc/${kycId}/file/${field}`, { responseType: 'blob' });