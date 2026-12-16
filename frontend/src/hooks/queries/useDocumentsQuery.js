// // src/hooks/queries/useDocumentsQuery.js
// import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
// import * as dApi from '../../api/endpoints/documents';
// import { useAuthStore } from '../../store/authStore';
// import { debug } from '../../lib/debug';

// const log = debug('documents-query');

// /* ── Folders ── */
// export function useFolders(params) {
//   const token = useAuthStore((s) => s.accessToken);
//   return useQuery({
//     queryKey: ['document-folders', params],
//     queryFn: async () => {
//       const res = await dApi.listFolders(params);
//       const body = res?.data ?? {};
//       const items = Array.isArray(body.data) ? body.data : (body.data?.items ?? []);
//       return items;
//     },
//     enabled: Boolean(token),
//   });
// }

// export function useCreateFolder() {
//   const qc = useQueryClient();
//   return useMutation({
//     mutationFn: dApi.createFolder,
//     onSuccess: () => {
//       qc.invalidateQueries({ queryKey: ['document-folders'] });
//       qc.invalidateQueries({ queryKey: ['documents'] });
//     },
//   });
// }

// /* ── Documents ── */
// export function useDocuments(params) {
//   const token = useAuthStore((s) => s.accessToken);
//   return useQuery({
//     queryKey: ['documents', params],
//     queryFn: async () => {
//       const res = await dApi.listDocuments(params);
//       const body = res?.data ?? {};
//       const items = Array.isArray(body.data) ? body.data : (body.data?.items ?? []);
//       const pagination = body.meta?.pagination ?? body.meta ?? {};
//       log.info(`documents loaded: ${items.length}`);
//       return { items, meta: { pagination } };
//     },
//     enabled: Boolean(token),
//   });
// }

// export const useDocument = (id) =>
//   useQuery({
//     queryKey: ['document', id],
//     queryFn: async () => {
//       const res = await dApi.getDocument(id);
//       return res?.data?.data ?? null;
//     },
//     enabled: Boolean(id),
//   });

// export function useUploadDocument() {
//   const qc = useQueryClient();
//   return useMutation({
//     mutationFn: ({ formData, config }) => dApi.uploadDocument(formData, config),
//     onSuccess: () => {
//       qc.invalidateQueries({ queryKey: ['documents'] });
//       qc.invalidateQueries({ queryKey: ['document-folders'] });
//       qc.invalidateQueries({ queryKey: ['case-documents'] });
//     },
//   });
// }

// export function useDeleteDocument() {
//   const qc = useQueryClient();
//   return useMutation({
//     mutationFn: dApi.deleteDocument,
//     onSuccess: () => {
//       qc.invalidateQueries({ queryKey: ['documents'] });
//       qc.invalidateQueries({ queryKey: ['case-documents'] });
//       qc.invalidateQueries({ queryKey: ['document-folders'] });
//     },
//   });
// }

// /* ── Versions / sharing / access logs ── */
// export const useDocumentVersions = (id) =>
//   useQuery({
//     queryKey: ['document-versions', id],
//     queryFn: async () => {
//       const res = await dApi.listVersions(id);
//       const body = res?.data ?? {};
//       return { items: body.data ?? [] };
//     },
//     enabled: Boolean(id),
//   });

// export function useShareDocument() {
//   const qc = useQueryClient();
//   return useMutation({
//     mutationFn: ({ id, body }) => dApi.shareDocument(id, body),
//     onSuccess: (_, v) => qc.invalidateQueries({ queryKey: ['document', v.id] }),
//   });
// }

// export const useDocumentAccessLogs = (id) =>
//   useQuery({
//     queryKey: ['document-access-logs', id],
//     queryFn: async () => {
//       const res = await dApi.getAccessLogs(id);
//       const body = res?.data ?? {};
//       return { items: body.data ?? [] };
//     },
//     enabled: Boolean(id),
//   });





// src/hooks/queries/useDocumentsQuery.js
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as dApi from '../../api/endpoints/documents';
import { useAuthStore } from '../../store/authStore';
import { debug } from '../../lib/debug';

const log = debug('documents-query');

/* ══════════════════════════════════════════════
 *  FOLDERS
 * ══════════════════════════════════════════════ */
export function useFolders(params) {
  const token = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: ['document-folders', params],
    queryFn: async () => {
      const res = await dApi.listFolders(params);
      const body = res?.data ?? {};
      const items = Array.isArray(body.data) ? body.data : (body.data?.items ?? []);
      return items;
    },
    enabled: Boolean(token),
  });
}

export function useCreateFolder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: dApi.createFolder,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['document-folders'] });
      qc.invalidateQueries({ queryKey: ['documents'] });
    },
  });
}

/* ══════════════════════════════════════════════
 *  DOCUMENTS
 * ══════════════════════════════════════════════ */
export function useDocuments(params) {
  const token = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: ['documents', params],
    queryFn: async () => {
      const res = await dApi.listDocuments(params);
      const body = res?.data ?? {};
      const items = Array.isArray(body.data) ? body.data : (body.data?.items ?? []);
      const pagination = body.meta?.pagination ?? body.meta ?? {};
      log.info(`documents loaded: ${items.length}`);
      return { items, meta: { pagination } };
    },
    enabled: Boolean(token),
  });
}

export const useDocument = (id) =>
  useQuery({
    queryKey: ['document', id],
    queryFn: async () => {
      const res = await dApi.getDocument(id);
      return res?.data?.data ?? null;
    },
    enabled: Boolean(id),
  });

export function useUploadDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ formData, config }) => dApi.uploadDocument(formData, config),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['documents'] });
      qc.invalidateQueries({ queryKey: ['document-folders'] });
      qc.invalidateQueries({ queryKey: ['case-documents'] });
    },
  });
}

export function useDeleteDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: dApi.deleteDocument,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['documents'] });
      qc.invalidateQueries({ queryKey: ['case-documents'] });
      qc.invalidateQueries({ queryKey: ['document-folders'] });
    },
  });
}

/* ══════════════════════════════════════════════
 *  VERSIONS
 * ══════════════════════════════════════════════ */
export const useDocumentVersions = (id) =>
  useQuery({
    queryKey: ['document-versions', id],
    queryFn: async () => {
      const res = await dApi.listVersions(id);
      const body = res?.data ?? {};
      const items = Array.isArray(body.data) ? body.data : (body.data?.items ?? []);
      return { items };
    },
    enabled: Boolean(id),
  });

export function useAddVersion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, formData }) => dApi.addVersion(id, formData),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['document-versions', vars.id] });
      qc.invalidateQueries({ queryKey: ['document', vars.id] });
      qc.invalidateQueries({ queryKey: ['document-access-logs', vars.id] });
    },
  });
}

/* ══════════════════════════════════════════════
 *  SHARING
 *  body: { shared_with_user_id, permission, expires_at? }
 * ══════════════════════════════════════════════ */
export function useShareDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => dApi.shareDocument(id, body),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['document', vars.id] });
      qc.invalidateQueries({ queryKey: ['document-access-logs', vars.id] });
    },
  });
}

export function useUnshareDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, userId }) => dApi.unshareDocument(id, userId),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['document', vars.id] });
      qc.invalidateQueries({ queryKey: ['document-access-logs', vars.id] });
    },
  });
}

/* ══════════════════════════════════════════════
 *  ACCESS LOGS
 * ══════════════════════════════════════════════ */
export const useDocumentAccessLogs = (id) =>
  useQuery({
    queryKey: ['document-access-logs', id],
    queryFn: async () => {
      const res = await dApi.getAccessLogs(id);
      const body = res?.data ?? {};
      const items = Array.isArray(body.data) ? body.data : (body.data?.items ?? []);
      return { items };
    },
    enabled: Boolean(id),
  });


export const useDocumentShares = (id) =>
  useQuery({
    queryKey: ['document-shares', id],
    queryFn: async () => {
      const res = await dApi.listShares(id);
      const body = res?.data ?? {};
      const items = Array.isArray(body.data) ? body.data : (body.data?.items ?? []);
      return { items };
    },
    enabled: Boolean(id),
  });



export function useDeleteFolder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => dApi.deleteFolder(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['document-folders'] });
      qc.invalidateQueries({ queryKey: ['documents'] });
    },
  });
}  