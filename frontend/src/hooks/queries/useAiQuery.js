// src/hooks/queries/useAiQuery.js
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as aiApi from '../../api/endpoints/ai';
import { unwrap } from '../../api/types';

/* ────────── Diagnostics ────────── */
export const useGeminiHealth = () =>
  useQuery({
    queryKey: ['ai', 'diag', 'gemini'],
    queryFn: async () => unwrap(await aiApi.geminiHealth()),
    staleTime: 30_000,
  });

export const useEmbeddingHealth = () =>
  useQuery({
    queryKey: ['ai', 'diag', 'embedding'],
    queryFn: async () => unwrap(await aiApi.embeddingHealth()),
    staleTime: 30_000,
  });

export function useWarmupAi() {
  return useMutation({ mutationFn: () => aiApi.warmup() });
}

/* ────────── Ask ────────── */
export function useAskAi() {
  return useMutation({
    mutationFn: (body) => aiApi.ask(body).then((r) => r.data),
  });
}

/* ────────── Documents ────────── */
export const useAnalysis = (documentId) =>
  useQuery({
    queryKey: ['ai', 'analysis', documentId],
    queryFn: async () => {
      try { return unwrap(await aiApi.getAnalysis(documentId)); }
      catch (e) {
        if (e?.response?.status === 404) return null;
        throw e;
      }
    },
    enabled: Boolean(documentId),
    retry: false,
  });

export function useAnalyzeDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (documentId) =>
      aiApi.analyzeDocument(documentId).then((r) => r.data),
    onSuccess: (_d, documentId) => {
      qc.invalidateQueries({ queryKey: ['ai', 'analysis', documentId] });
      qc.invalidateQueries({ queryKey: ['ai', 'analyses'] });
    },
  });
}

// export function useVerifyAnalysis() {
//   const qc = useQueryClient();
//   return useMutation({
//     mutationFn: ({ id, body }) => aiApi.verifyAnalysis(id, body).then((r) => r.data),
//     onSuccess: () => {
//       qc.invalidateQueries({ queryKey: ['ai', 'analysis'] });
//       qc.invalidateQueries({ queryKey: ['ai', 'analyses'] });
//     },
//   });
// }

/* ────────── Drafts ────────── */
export const useDrafts = (params) =>
  useQuery({
    queryKey: ['ai', 'drafts', params || {}],
    queryFn: async () => {
      const res = await aiApi.listDrafts(params);
      const list = unwrap(res) || [];
      return { items: Array.isArray(list) ? list : [] };
    },
    staleTime: 15_000,
  });

export const useDraft = (id) =>
  useQuery({
    queryKey: ['ai', 'drafts', id],
    queryFn: async () => unwrap(await aiApi.getDraft(id)),
    enabled: Boolean(id),
  });

export function useCreateDraft() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => aiApi.createDraft(body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ai', 'drafts'] }),
  });
}

export function useUpdateDraftStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) =>
      aiApi.updateDraftStatus(id, body).then((r) => r.data),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['ai', 'drafts', vars.id] });
      qc.invalidateQueries({ queryKey: ['ai', 'drafts'] });
    },
  });
}

/* ────────── Case summary (single) ────────── */
export const useCaseSummary = (caseId) =>
  useQuery({
    queryKey: ['ai', 'case-summary', caseId],
    queryFn: async () => {
      try { return unwrap(await aiApi.getCaseSummary(caseId)); }
      catch (e) {
        if (e?.response?.status === 404) return null;
        throw e;
      }
    },
    enabled: Boolean(caseId),
    retry: false,
  });

export function useSummarizeCase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (caseId) => aiApi.summarizeCase(caseId).then((r) => r.data),
    onSuccess: (_d, caseId) => {
      qc.invalidateQueries({ queryKey: ['ai', 'case-summary', caseId] });
      qc.invalidateQueries({ queryKey: ['ai', 'case-summaries'] });
    },
  });
}

/* ────────── Analyses list ────────── */
export const useAnalyses = (params) =>
  useQuery({
    queryKey: ['ai', 'analyses', params || {}],
    queryFn: async () => {
      const res = await aiApi.listAnalyses(params);
      const list = unwrap(res) || [];
      return { items: Array.isArray(list) ? list : [] };
    },
    staleTime: 15_000,
  });

/* ────────── Case summaries list ────────── */
export const useCaseSummaries = (params) =>
  useQuery({
    queryKey: ['ai', 'case-summaries', params || {}],
    queryFn: async () => {
      const res = await aiApi.listCaseSummaries(params);
      const list = unwrap(res) || [];
      return { items: Array.isArray(list) ? list : [] };
    },
    staleTime: 15_000,
  });


 /* ────────── Verification mutations ────────── */

export function useVerifyAnalysis() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => aiApi.verifyAnalysis(id, body).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ai', 'analysis'] });
      qc.invalidateQueries({ queryKey: ['ai', 'analyses'] });
    },
  });
}

export function useRejectAnalysis() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => aiApi.rejectAnalysis(id).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ai', 'analysis'] });
      qc.invalidateQueries({ queryKey: ['ai', 'analyses'] });
    },
  });
}

export function useVerifyCaseSummary() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => aiApi.verifyCaseSummary(id).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ai', 'case-summary'] });
      qc.invalidateQueries({ queryKey: ['ai', 'case-summaries'] });
    },
  });
}

export function useRejectCaseSummary() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => aiApi.rejectCaseSummary(id).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ai', 'case-summary'] });
      qc.invalidateQueries({ queryKey: ['ai', 'case-summaries'] });
    },
  });
} 



// import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
// import * as aiApi from '../../api/endpoints/ai';
// import { unwrap } from '../../api/types';

// /* ───────────── Diagnostics ───────────── */
// export const useGeminiHealth = () =>
//   useQuery({
//     queryKey: ['ai', 'diag', 'gemini'],
//     queryFn: async () => unwrap(await aiApi.geminiHealth()),
//     staleTime: 30_000,
//   });

// export const useEmbeddingHealth = () =>
//   useQuery({
//     queryKey: ['ai', 'diag', 'embedding'],
//     queryFn: async () => unwrap(await aiApi.embeddingHealth()),
//     staleTime: 30_000,
//   });

// export function useWarmupAi() {
//   return useMutation({ mutationFn: () => aiApi.warmup() });
// }

// /* ───────────── Ask ───────────── */
// export function useAskAi() {
//   return useMutation({
//     mutationFn: (body) => aiApi.ask(body).then((r) => r.data),
//   });
// }

// /* ───────────── Documents ───────────── */
// export const useAnalysis = (documentId) =>
//   useQuery({
//     queryKey: ['ai', 'analysis', documentId],
//     queryFn: async () => {
//       try { return unwrap(await aiApi.getAnalysis(documentId)); }
//       catch (e) {
//         if (e?.response?.status === 404) return null;
//         throw e;
//       }
//     },
//     enabled: Boolean(documentId),
//     retry: false,
//   });

// export function useAnalyzeDocument() {
//   const qc = useQueryClient();
//   return useMutation({
//     mutationFn: (documentId) =>
//       aiApi.analyzeDocument(documentId).then((r) => r.data),
//     onSuccess: (_d, documentId) =>
//       qc.invalidateQueries({ queryKey: ['ai', 'analysis', documentId] }),
//   });
// }

// export function useVerifyAnalysis() {
//   const qc = useQueryClient();
//   return useMutation({
//     mutationFn: ({ id, body }) => aiApi.verifyAnalysis(id, body).then((r) => r.data),
//     onSuccess: () => {
//       qc.invalidateQueries({ queryKey: ['ai', 'analysis'] });
//       qc.invalidateQueries({ queryKey: ['ai', 'analyses'] });
//     },
//   });
// }

// export function useSummarizeCase() {
//   const qc = useQueryClient();
//   return useMutation({
//     mutationFn: (caseId) => aiApi.summarizeCase(caseId).then((r) => r.data),
//     onSuccess: (_d, caseId) => {
//       qc.invalidateQueries({ queryKey: ['ai', 'case-summary', caseId] });
//       qc.invalidateQueries({ queryKey: ['ai', 'case-summaries'] });
//     },
//   });
// }

// /* ───────────── Drafts ───────────── */
// export const useDrafts = (params) =>
//   useQuery({
//     queryKey: ['ai', 'drafts', params || {}],
//     queryFn: async () => {
//       const res = await aiApi.listDrafts(params);
//       const list = unwrap(res) || [];
//       return { items: Array.isArray(list) ? list : [] };
//     },
//   });

// export const useDraft = (id) =>
//   useQuery({
//     queryKey: ['ai', 'drafts', id],
//     queryFn: async () => unwrap(await aiApi.getDraft(id)),
//     enabled: Boolean(id),
//   });

// export function useCreateDraft() {
//   const qc = useQueryClient();
//   return useMutation({
//     mutationFn: (body) => aiApi.createDraft(body).then((r) => r.data),
//     onSuccess: () => qc.invalidateQueries({ queryKey: ['ai', 'drafts'] }),
//   });
// }

// export function useUpdateDraftStatus() {
//   const qc = useQueryClient();
//   return useMutation({
//     mutationFn: ({ id, body }) =>
//       aiApi.updateDraftStatus(id, body).then((r) => r.data),
//     onSuccess: (_d, vars) => {
//       qc.invalidateQueries({ queryKey: ['ai', 'drafts', vars.id] });
//       qc.invalidateQueries({ queryKey: ['ai', 'drafts'] });
//     },
//   });
// }

// /* ───────────── Case summary ───────────── */
// export const useCaseSummary = (caseId) =>
//   useQuery({
//     queryKey: ['ai', 'case-summary', caseId],
//     queryFn: async () => {
//       try { return unwrap(await aiApi.getCaseSummary(caseId)); }
//       catch (e) {
//         if (e?.response?.status === 404) return null;
//         throw e;
//       }
//     },
//     enabled: Boolean(caseId),
//     retry: false,
//   });

// // export function useSummarizeCase() {
// //   const qc = useQueryClient();
// //   return useMutation({
// //     mutationFn: (caseId) =>
// //       aiApi.summarizeCase(caseId).then((r) => r.data),
// //     onSuccess: (_d, caseId) =>
// //       qc.invalidateQueries({ queryKey: ['ai', 'case-summary', caseId] }),
// //   });
// // }


// /* ───────────── Analyses list ───────────── */
// export const useAnalyses = (params) =>
//   useQuery({
//     queryKey: ['ai', 'analyses', params || {}],
//     queryFn: async () => {
//       const res = await aiApi.listAnalyses(params);
//       const list = unwrap(res) || [];
//       return { items: Array.isArray(list) ? list : [] };
//     },
//     staleTime: 15_000,
//   });

// /* ───────────── Case summaries list ───────────── */
// export const useCaseSummaries = (params) =>
//   useQuery({
//     queryKey: ['ai', 'case-summaries', params || {}],
//     queryFn: async () => {
//       const res = await aiApi.listCaseSummaries(params);
//       const list = unwrap(res) || [];
//       return { items: Array.isArray(list) ? list : [] };
//     },
//     staleTime: 15_000,
//   });