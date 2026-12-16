import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';

export const useLegalDocuments = (params) => useQuery({
  queryKey: ['legal-docs', params],
  queryFn: async () => (await api.get('/legal-documents', { params })).data.data,
});

export const useLegalStats = () => useQuery({
  queryKey: ['legal-stats'],
  queryFn: async () => (await api.get('/legal-documents/stats')).data.data,
});

export const useLegalCategories = () => useQuery({
  queryKey: ['legal-categories'],
  queryFn: async () => (await api.get('/legal-documents/categories')).data.data,
});

export const useCreateCategory = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post('/legal-documents/categories', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['legal-categories'] }),
  });
};
export const useUpdateCategory = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => api.patch(`/legal-documents/categories/${id}`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['legal-categories'] }),
  });
};
export const useDeleteCategory = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.delete(`/legal-documents/categories/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['legal-categories'] }),
  });
};

export const useUploadDocument = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (formData) => api.post('/legal-documents/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['legal-docs'] });
      qc.invalidateQueries({ queryKey: ['legal-stats'] });
    },
  });
};
export const useDeleteDocument = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.delete(`/legal-documents/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['legal-docs'] });
      qc.invalidateQueries({ queryKey: ['legal-stats'] });
    },
  });
};

export const downloadLegalDocument = async (id, filename) => {
  const res = await api.get(`/legal-documents/${id}/download`, { responseType: 'blob' });
  const url = window.URL.createObjectURL(new Blob([res.data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${filename || 'document'}.pdf`);
  document.body.appendChild(link);
  link.click();
  link.remove();
};

export const fetchDocumentForViewing = async (id) => {
  try {
    const res = await api.get(`/legal-documents/${id}/view`, { responseType: 'blob' });
    return URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
  } catch (error) {
    // If the backend fails decryption, it returns a JSON error instead of a blob
    if (error.response && error.response.data instanceof Blob) {
      const text = await error.response.data.text();
      const json = JSON.parse(text);
      throw new Error(json.error?.message || 'Failed to decrypt document', { cause: error });
    }
    throw error;
  }
};