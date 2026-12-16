// src/hooks/queries/useKycQuery.js
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import * as kycApi from '../../api/endpoints/kyc';
import { qk } from '../../api/queryKeys';
import { extractPaginated } from './_pagination';
import { useAuthStore } from '../../store/authStore';
import { debug } from '../../lib/debug';

const log = debug('kyc');

/* ────────── Current user's KYC status ────────── */
export function useMyKycStatus() {
  const user = useAuthStore((s) => s.user);
  return {
    status:          user?.kyc_status || 'none',
    tier:            user?.kyc_tier ?? null,
    rejectionReason: user?.kyc_rejection_reason ?? null,
    submittedAt:     user?.kyc_submitted_at ?? null,
    approvedAt:      user?.kyc_approved_at ?? null,
    documentType:    user?.kyc_document_type ?? null,
    documentNumber:  user?.kyc_document_number ?? null,
  };
}

/* ────────── File upload ────────── */
export function useUploadKycFile() {
  return useMutation({
    mutationFn: kycApi.uploadKycFile,
    onError: (e) => log.err('kyc upload failed', e),
  });
}

/* ────────── Submit ────────── */
export function useSubmitKyc() {
  const qc = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);

  return useMutation({
    mutationFn: (body) => kycApi.submitKyc(body).then((r) => r.data),
    onSuccess: (res) => {
      log.info('submitted');
      const payload = res?.data ?? res;
      const current = useAuthStore.getState().user || {};
      setUser({
        ...current,
        kyc_status:          payload?.kyc_status   || 'pending',
        kyc_submitted_at:    payload?.submitted_at || new Date().toISOString(),
        kyc_document_type:   payload?.document_type   || current.kyc_document_type,
        kyc_document_number: payload?.document_number || current.kyc_document_number,
      });

      qc.invalidateQueries({ queryKey: ['kyc-pending'] });
      qc.invalidateQueries({ queryKey: ['users', 'me'] });
      toast.success('KYC submitted for review');
    },
    onError: (e) => {
      log.err('submit failed', e);
      toast.error(e?.response?.data?.error?.message || 'Submission failed');
    },
  });
}

/* ────────── Admin queue ────────── */
export function usePendingKyc(params) {
  return useQuery({
    queryKey: qk.kycPending(params),
    queryFn: async () => {
      log.info('fetching pending KYC', params);
      const res = await kycApi.listPending(params);
      const result = extractPaginated(res);
      log.info('received', result.items.length);
      return result;
    },
    staleTime: 15_000,
  });
}

/* ────────── Decisions ────────── */
export function useApproveKyc() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) =>
      kycApi.approveKyc(id, body || { tier: 2 }).then((r) => r.data),
    onSuccess: () => {
      log.info('approved');
      qc.invalidateQueries({ queryKey: ['kyc-pending'] });
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: ['lawyer-profile'] });
      toast.success('KYC approved');
    },
    onError: (e) => {
      log.err('approve failed', e);
      toast.error(e?.response?.data?.error?.message || 'Approve failed');
    },
  });
}

export function useRejectKyc() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => kycApi.rejectKyc(id, body).then((r) => r.data),
    onSuccess: () => {
      log.info('rejected');
      qc.invalidateQueries({ queryKey: ['kyc-pending'] });
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: ['lawyer-profile'] });
      toast.success('KYC rejected');
    },
    onError: (e) => {
      log.err('reject failed', e);
      toast.error(e?.response?.data?.error?.message || 'Reject failed');
    },
  });
}




// // src/hooks/queries/useKycQuery.js
// import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
// import toast from 'react-hot-toast';
// import * as kycApi from '../../api/endpoints/kyc';
// import { qk } from '../../api/queryKeys';
// import { extractPaginated } from './_pagination';
// import { useAuthStore } from '../../store/authStore';
// import { debug } from '../../lib/debug';

// const log = debug('kyc');

// /* ────────── Current user's KYC status ────────── */
// /**
//  * KYC state lives on the auth store's `user` object (no /kyc/me endpoint).
//  * Refresh it with `setUser()` after submit or after the login response.
//  */
// export function useMyKycStatus() {
//   const user = useAuthStore((s) => s.user);
//   return {
//     status:          user?.kyc_status || 'none',  // none | pending | approved | rejected
//     tier:            user?.kyc_tier ?? null,
//     rejectionReason: user?.kyc_rejection_reason ?? null,
//     submittedAt:     user?.kyc_submitted_at ?? null,
//     approvedAt:      user?.kyc_approved_at ?? null,
//     documentType:    user?.kyc_document_type ?? null,
//     documentNumber:  user?.kyc_document_number ?? null,
//   };
// }

// /* ────────── Submit ────────── */
// export function useSubmitKyc() {
//   const qc = useQueryClient();
//   const setUser = useAuthStore((s) => s.setUser);

//   return useMutation({
//     mutationFn: (body) => kycApi.submitKyc(body).then((r) => r.data),
//     onSuccess: (res) => {
//       log.info('submitted');

//       // Mirror the new KYC state onto the auth store so the page updates.
//       const payload = res?.data ?? res;
//       const current = useAuthStore.getState().user || {};
//       setUser({
//         ...current,
//         kyc_status:          payload?.kyc_status      || 'pending',
//         kyc_submitted_at:    payload?.submitted_at    || new Date().toISOString(),
//         kyc_document_type:   payload?.document_type   || current.kyc_document_type,
//         kyc_document_number: payload?.document_number || current.kyc_document_number,
//       });

//       qc.invalidateQueries({ queryKey: ['kyc-pending'] });
//       qc.invalidateQueries({ queryKey: qk.kycMe?.() ?? ['kyc-me'] });
//       qc.invalidateQueries({ queryKey: ['users', 'me'] });
//       toast.success('KYC submitted for review');
//     },
//     onError: (e) => {
//       log.err('submit failed', e);
//       toast.error(e?.response?.data?.error?.message || 'Submission failed');
//     },
//   });
// }

// /* ────────── Admin queue ────────── */
// export function usePendingKyc(params) {
//   return useQuery({
//     queryKey: qk.kycPending(params),
//     queryFn: async () => {
//       log.info('fetching pending KYC', params);
//       const res = await kycApi.listPending(params);
//       const result = extractPaginated(res);
//       log.info('received', result.items.length);
//       return result;
//     },
//     staleTime: 15_000,
//   });
// }

// /* ────────── Decisions ────────── */
// export function useApproveKyc() {
//   const qc = useQueryClient();
//   return useMutation({
//     mutationFn: ({ id, body }) =>
//       kycApi.approveKyc(id, body || { tier: 2 }).then((r) => r.data),
//     onSuccess: () => {
//       log.info('approved');
//       qc.invalidateQueries({ queryKey: ['kyc-pending'] });
//       qc.invalidateQueries({ queryKey: ['users'] });
//       qc.invalidateQueries({ queryKey: ['lawyer-profile'] });
//       toast.success('KYC approved');
//     },
//     onError: (e) => {
//       log.err('approve failed', e);
//       toast.error(e?.response?.data?.error?.message || 'Approve failed');
//     },
//   });
// }

// export function useRejectKyc() {
//   const qc = useQueryClient();
//   return useMutation({
//     mutationFn: ({ id, body }) => kycApi.rejectKyc(id, body).then((r) => r.data),
//     onSuccess: () => {
//       log.info('rejected');
//       qc.invalidateQueries({ queryKey: ['kyc-pending'] });
//       qc.invalidateQueries({ queryKey: ['users'] });
//       qc.invalidateQueries({ queryKey: ['lawyer-profile'] });
//       toast.success('KYC rejected');
//     },
//     onError: (e) => {
//       log.err('reject failed', e);
//       toast.error(e?.response?.data?.error?.message || 'Reject failed');
//     },
//   });
// }