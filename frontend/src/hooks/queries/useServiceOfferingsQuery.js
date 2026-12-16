import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';

// Safely unwraps API responses
const unwrap = (res) => res?.data?.data || res?.data || res;

// 7.24 Service Offerings - GET /service-offerings
export const useOfferings = (params) => {
  return useQuery({
    queryKey: ['offerings', params],
    queryFn: async () => {
      const res = await api.get('/service-offerings', { params });
      const payload = unwrap(res);
      return {
        items: Array.isArray(payload) ? payload : (payload?.items || []),
        total: res?.data?.meta?.pagination?.total || 0,
      };
    },
  });
};

// 7.24 Service Offerings - GET /service-offerings/:id
export const useOffering = (id) => {
  return useQuery({
    queryKey: ['offering', id],
    queryFn: async () => {
      const res = await api.get(`/service-offerings/${id}`);
      return unwrap(res);
    },
    enabled: !!id,
  });
};

// 7.24 Service Offerings - POST /service-offerings
export const useCreateOffering = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post('/service-offerings', body),
    onSuccess: () => qc.invalidateQueries(['offerings']),
  });
};

// 7.24 Service Offerings - PATCH /service-offerings/:id
export const useUpdateOffering = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => api.patch(`/service-offerings/${id}`, body),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries(['offerings']);
      qc.invalidateQueries(['offering', id]);
    },
  });
};

// 7.24 Service Offerings - POST /service-offerings/:id/requests
export const useCreateServiceRequest = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ offering_id, requirements, terms_accepted, case_id }) => 
      api.post(`/service-offerings/${offering_id}/requests`, { 
        requirements, 
        terms_accepted, 
        case_id 
      }),
    onSuccess: (_, variables) => {
      if (!variables?.skipInvalidate) {
        qc.invalidateQueries(['service-requests']);
      }
    },
  });
};

export const useMyServiceRequests = () => {
  return useQuery({
    queryKey: ['service-requests'],
    queryFn: async () => {
      const res = await api.get('/service-offerings/requests/me');
      const payload = unwrap(res);
      // If the backend returns an array directly, use it. If it returns { items: [] }, use that.
      const items = Array.isArray(payload) ? payload : (payload?.items || payload?.requests || []);
      return { items };
    },
  });
};

export const useUpdateRequestStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status, reason, deliverable_url, rating, review }) => 
      api.patch(`/service-offerings/requests/${id}/status`, { status, reason, deliverable_url, rating, review }),
    onSuccess: () => {
      qc.invalidateQueries(['service-requests']);
      qc.invalidateQueries(['service-stats']);
    },
  });
};

export const useDeliverService = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, formData }) => api.post(`/service-offerings/requests/${id}/deliver`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
    onSuccess: () => {
      qc.invalidateQueries(['service-requests']);
      qc.invalidateQueries(['service-stats']);
    },
  });
};


export const useServiceStats = () => {
  return useQuery({
    queryKey: ['service-stats'],
    queryFn: async () => {
      const res = await api.get('/service-offerings/stats');
      // ★ DEBUG: Check your browser console after refreshing
      console.log("📊 [Lawyer Stats API Response]:", res.data.data); 
      return res.data.data;
    },
  });
};