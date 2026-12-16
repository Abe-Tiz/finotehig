// src/hooks/queries/useCasesQuery.js
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as cApi from '../../api/endpoints/cases';
import { qk } from '../../api/queryKeys';
import { useAuthStore } from '../../store/authStore';
import { debug } from '../../lib/debug';

const log = debug('cases-query');

/* ══════════════════════════════════════════════
 *  CATEGORIES
 * ══════════════════════════════════════════════ */
export const useCaseCategories = () =>
  useQuery({
    queryKey: ['case-categories'],
    queryFn: async () => {
      try {
        const res = await cApi.listCaseCategories();
        const list = res?.data?.data;
        if (!Array.isArray(list)) return [];
        log.info(`✅ categories loaded: ${list.length} items`);
        return list;
      } catch (err) {
        log.err('❌ categories fetch failed', err?.response?.status);
        throw err;
      }
    },
    staleTime: 5 * 60_000,
  });

/* ══════════════════════════════════════════════
 *  LIST
 * ══════════════════════════════════════════════ */
export function useCases(params) {
  return useQuery({
    queryKey: qk.cases(params || {}),
    queryFn: async () => {
      const res = await cApi.listCases(params);
      const payload = res?.data?.data ?? res?.data ?? res;
      
      // ★ Ensure we parse the custom backend envelope correctly
      return {
        items: payload?.items ?? [],
        meta: payload?.meta ?? {},
      };
    },
    keepPreviousData: true,
  });
}

/* ══════════════════════════════════════════════
 *  DETAIL
 * ══════════════════════════════════════════════ */
export const useCase = (id) =>
  useQuery({
    queryKey: qk.case(id),
    queryFn: async () => {
      const res = await cApi.getCase(id);
      return res?.data?.data ?? null;
    },
    enabled: Boolean(id),
  });

/* ══════════════════════════════════════════════
 *  MUTATIONS
 * ══════════════════════════════════════════════ */
export function useCreateCase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => cApi.createCase(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cases'] }),
  });
}

export function useUpdateCase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => cApi.updateCase(id, body),
    onSuccess: (_, v) => {
      qc.invalidateQueries({ queryKey: ['cases'] });
      qc.invalidateQueries({ queryKey: qk.case(v.id) });
    },
  });
}

export function useChangeCaseStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => cApi.changeCaseStatus(id, body),
    onSuccess: (_, v) => {
      qc.invalidateQueries({ queryKey: ['cases'] });
      qc.invalidateQueries({ queryKey: qk.case(v.id) });
      qc.invalidateQueries({ queryKey: ['case-timeline', v.id] });
    },
  });
}

export function useDeleteCase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => cApi.deleteCase(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cases'] }),
  });
}

/* ══════════════════════════════════════════════
 *  NOTES
 * ══════════════════════════════════════════════ */
export const useCaseNotes = (id) =>
  useQuery({
    queryKey: ['case-notes', id],
    queryFn: async () => {
      const res = await cApi.listNotes(id);
      return { items: res?.data?.data ?? [] };
    },
    enabled: Boolean(id),
  });

export function useAddNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => cApi.addNote(id, body),
    onSuccess: (_, v) => {
      qc.invalidateQueries({ queryKey: ['case-notes', v.id] });
      qc.invalidateQueries({ queryKey: ['case-timeline', v.id] });
    },
  });
}

/* ══════════════════════════════════════════════
 *  TIMELINE
 * ══════════════════════════════════════════════ */
export const useCaseTimeline = (id) =>
  useQuery({
    queryKey: ['case-timeline', id],
    queryFn: async () => {
      const res = await cApi.getTimeline(id);
      return { items: res?.data?.data ?? [] };
    },
    enabled: Boolean(id),
  });








// // src/hooks/queries/useCasesQuery.js
// import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
// import * as cApi from '../../api/endpoints/cases';
// import { unwrap } from '../../api/types';
// import { qk } from '../../api/queryKeys';
// import { useAuthStore } from '../../store/authStore';
// import { debug } from '../../lib/debug';

// const log = debug('cases-query');

// /* ══════════════════════════════════════════════════════════════
//  *  CATEGORIES
//  *  Backend: GET /cases/categories
//  *  Response: { success, data: [ { _id, name, slug, ... } ] }
//  * ══════════════════════════════════════════════════════════════ */

// export const useCaseCategories = () =>
//   useQuery({
//     queryKey: ['case-categories'],
//     queryFn: async () => {
//       log.info('── useCaseCategories: fetching ──');
//       try {
//         const res = await cApi.listCaseCategories();
//         log.info('raw response:', res?.data);

//         const list = res?.data?.data;
//         if (!Array.isArray(list)) {
//           log.err('categories response is not an array:', list);
//           return [];
//         }

//         log.info(`✅ categories loaded: ${list.length} items`);
//         if (list.length === 0) {
//           log.warn('⚠️  categories list is EMPTY — backend has no seed data?');
//         }
//         return list;
//       } catch (err) {
//         log.err('❌ categories fetch failed');
//         log.err('status:', err?.response?.status);
//         log.err('body:', err?.response?.data);
//         throw err;
//       }
//     },
//     staleTime: 5 * 60_000,
//     retry: 1,
//   });

// /* Kept for public pages — same data, different cache key. */
// export const useCaseCategoriesPublic = () =>
//   useQuery({
//     queryKey: ['case-categories-public'],
//     queryFn: async () => {
//       try {
//         const res = await cApi.listCaseCategories();
//         const data = unwrap(res);
//         return Array.isArray(data) ? data : data?.items || [];
//       } catch {
//         return [];
//       }
//     },
//     staleTime: 10 * 60_000,
//     retry: false,
//   });

// /* ══════════════════════════════════════════════════════════════
//  *  CASES — LIST + DETAIL
//  * ══════════════════════════════════════════════════════════════ */

// export function useCases(params) {
//   const token = useAuthStore((s) => s.accessToken);
//   return useQuery({
//     queryKey: qk.cases(params || {}),
//     queryFn: async () => {
//       log.info('── useCases: fetching ──', params);
//       const res = await cApi.listCases(params);
//       const body = res?.data ?? {};

//       // Backend returns data as array + meta.pagination
//       if (Array.isArray(body.data)) {
//         const result = {
//           items: body.data,
//           meta: { pagination: body.meta?.pagination ?? body.meta ?? {} },
//         };
//         log.info(`✅ cases loaded: ${result.items.length} items`);
//         return result;
//       }

//       // Alternate shape: data.items
//       const result = {
//         items: body.data?.items ?? [],
//         meta: { pagination: body.data?.meta?.pagination ?? body.meta ?? {} },
//       };
//       log.info(`✅ cases loaded: ${result.items.length} items`);
//       return result;
//     },
//     enabled: Boolean(token),
//   });
// }

// export const useCase = (id) =>
//   useQuery({
//     queryKey: qk.case(id),
//     queryFn: async () => {
//       log.info('── useCase: fetching ──', id);
//       const res = await cApi.getCase(id);
//       log.info('✅ case loaded:', res?.data?.data?._id);
//       return res?.data?.data;
//     },
//     enabled: Boolean(id),
//   });

// /* ══════════════════════════════════════════════════════════════
//  *  CASES — MUTATIONS
//  * ══════════════════════════════════════════════════════════════ */

// export function useCreateCase() {
//   const qc = useQueryClient();
//   return useMutation({
//     mutationFn: async (payload) => {
//       log.info('── useCreateCase: submitting ──');
//       log.info('payload:', JSON.stringify(payload, null, 2));
//       try {
//         const res = await cApi.createCase(payload);
//         log.info('✅ case created:', res?.data?.data?._id);
//         return res;
//       } catch (err) {
//         log.err('❌ case creation failed');
//         log.err('status:', err?.response?.status);
//         log.err('body:', JSON.stringify(err?.response?.data, null, 2));
//         log.err('request payload was:', payload);
//         throw err;
//       }
//     },
//     onSuccess: () => {
//       qc.invalidateQueries({ queryKey: ['cases'] });
//       qc.invalidateQueries({ queryKey: ['appointments'] });
//       qc.invalidateQueries({ queryKey: ['consultations'] });
//       qc.invalidateQueries({ queryKey: ['lawyer-customers'] });
//     },
//   });
// }

// export function useUpdateCase() {
//   const qc = useQueryClient();
//   return useMutation({
//     mutationFn: ({ id, body }) => cApi.updateCase(id, body),
//     onSuccess: (_d, v) => {
//       qc.invalidateQueries({ queryKey: ['cases'] });
//       qc.invalidateQueries({ queryKey: qk.case(v.id) });
//     },
//   });
// }

// export function useChangeCaseStatus() {
//   const qc = useQueryClient();
//   return useMutation({
//     mutationFn: ({ id, body }) => cApi.changeCaseStatus(id, body),
//     onSuccess: (_d, v) => {
//       qc.invalidateQueries({ queryKey: ['cases'] });
//       qc.invalidateQueries({ queryKey: qk.case(v.id) });
//       qc.invalidateQueries({ queryKey: qk.caseTimeline(v.id) });
//     },
//   });
// }

// export function useDeleteCase() {
//   const qc = useQueryClient();
//   return useMutation({
//     mutationFn: cApi.deleteCase,
//     onSuccess: () => qc.invalidateQueries({ queryKey: ['cases'] }),
//   });
// }

// /* ══════════════════════════════════════════════════════════════
//  *  NOTES
//  * ══════════════════════════════════════════════════════════════ */

// export const useCaseNotes = (id) =>
//   useQuery({
//     queryKey: qk.caseNotes(id),
//     queryFn: async () => {
//       const res = await cApi.listNotes(id);
//       return { items: res?.data?.data ?? [] };
//     },
//     enabled: Boolean(id),
//   });

// export function useAddNote() {
//   const qc = useQueryClient();
//   return useMutation({
//     mutationFn: ({ id, body }) => cApi.addNote(id, body),
//     onSuccess: (_d, v) => {
//       qc.invalidateQueries({ queryKey: qk.caseNotes(v.id) });
//       qc.invalidateQueries({ queryKey: qk.caseTimeline(v.id) });
//     },
//   });
// }

// export function useEditNote() {
//   const qc = useQueryClient();
//   return useMutation({
//     mutationFn: ({ id, body }) => cApi.editNote(id, body),
//     onSuccess: () => qc.invalidateQueries({ queryKey: ['case-notes'] }),
//   });
// }

// export function useDeleteNote() {
//   const qc = useQueryClient();
//   return useMutation({
//     mutationFn: cApi.deleteNote,
//     onSuccess: () => qc.invalidateQueries({ queryKey: ['case-notes'] }),
//   });
// }

// /* ══════════════════════════════════════════════════════════════
//  *  TIMELINE
//  * ══════════════════════════════════════════════════════════════ */

// export const useCaseTimeline = (id) =>
//   useQuery({
//     queryKey: qk.caseTimeline(id),
//     queryFn: async () => {
//       const res = await cApi.getTimeline(id);
//       return { items: res?.data?.data ?? [] };
//     },
//     enabled: Boolean(id),
//   });