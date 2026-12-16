// import toast from 'react-hot-toast';
// import { ApiError } from '../api/types';

// const MESSAGES = {
//   validation_error:        'Please fix the highlighted fields.',
//   bad_request:             'The request was malformed.',
//   authentication_failed:   'Invalid credentials.',
//   token_expired:           'Your session expired. Please sign in again.',
//   permission_denied:       'You do not have permission for this action.',
//   not_found:               'Resource not found.',
//   conflict:                'Conflict — the resource was changed.',
//   duplicate_resource:      'This resource already exists.',
//   business_rule_violation: null, // use server message
//   rate_limit_exceeded:     'Too many requests — please slow down.',
//   internal_error:          'Something went wrong on our side.',
//   feature_disabled:        'This feature is currently disabled.',
//   payments_disabled:       'Payments are disabled in pilot mode.',
//   immutable_resource:      'This record is locked and cannot be changed.',
//   ai_rate_limited:         'AI quota reached. Please try again shortly.',
//   gemini_unavailable:      'AI is temporarily unavailable. Please retry.',
//   no_content:              'Please add content before continuing.',
//   embedding_unavailable:   'Search index is unavailable. Please retry.',
// };

// export function handleApiError(err) {
//   if (!(err instanceof ApiError)) {
//     toast.error('Something went wrong.');
//     return;
//   }
//   if (err.code === 'validation_error') {
//     const fields = err.details?.fields || {};
//     Object.entries(fields).forEach(([k, v]) =>
//       toast.error(`${k}: ${(Array.isArray(v) ? v.join(', ') : v)}`)
//     );
//     return;
//   }
//   const msg = MESSAGES[err.code] ?? err.message ?? 'Unexpected error';
//   if (msg) toast.error(msg);
// }

// export function getApiErrorMessage(err) {
//   if (!(err instanceof ApiError)) return 'Something went wrong.';
//   return MESSAGES[err.code] ?? err.message ?? 'Unexpected error';
// }



import toast from 'react-hot-toast';
import { ApiError } from '../api/types';

const MESSAGES = {
  validation_error:        'Please fix the highlighted fields.',
  bad_request:             'The request was malformed.',
  authentication_failed:   'Invalid credentials.',
  token_expired:           'Your session expired. Please sign in again.',
  permission_denied:       'You do not have permission for this action.',
  not_found:               'Resource not found.',
  conflict:                null,  
  duplicate_resource:      'This resource already exists.',
  business_rule_violation: null,  
  rate_limit_exceeded:     'Too many requests — please slow down.',
  internal_error:          'Something went wrong on our side.',
  feature_disabled:        'This feature is currently disabled.',
  payments_disabled:       'Payments are disabled in pilot mode.',
  immutable_resource:      'This record is locked and cannot be changed.',
  ai_rate_limited:         'AI quota reached. Please try again shortly.',
  gemini_unavailable:      'AI is temporarily unavailable. Please retry.',
  no_content:              'Please add content before continuing.',
  embedding_unavailable:   'Search index is unavailable. Please retry.',
};

export function handleApiError(err) {
  if (!(err instanceof ApiError)) {
    toast.error('Something went wrong.');
    return;
  }
  
  if (err.code === 'validation_error') {
    const fields = err.details?.fields || {};
    Object.entries(fields).forEach(([k, v]) =>
      toast.error(`${k}: ${(Array.isArray(v) ? v.join(', ') : v)}`)
    );
    return;
  }

  const msg = err.message || MESSAGES[err.code] || 'Unexpected error';
  
  if (msg) toast.error(msg);
}

export function getApiErrorMessage(err) {
  if (!(err instanceof ApiError)) return 'Something went wrong.';
  return err.message || MESSAGES[err.code] || 'Unexpected error';
}