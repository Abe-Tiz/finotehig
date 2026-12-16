/**
 * Envelope / Pagination / ApiError contracts
 * Every backend response uses { success, data, message?, meta? } or
 * { success:false, error:{ code, message, details? } }.
 */

export class ApiError extends Error {
  constructor(status, { code, message, details } = {}) {
    super(message || 'Request failed');
    this.name = 'ApiError';
    this.status = status;
    this.code = code || 'internal_error';
    this.details = details;
  }
}

export const ERROR_CODES = {
  VALIDATION_ERROR:        'validation_error',
  BAD_REQUEST:             'bad_request',
  AUTHENTICATION_FAILED:   'authentication_failed',
  TOKEN_EXPIRED:           'token_expired',
  PERMISSION_DENIED:       'permission_denied',
  NOT_FOUND:               'not_found',
  CONFLICT:                'conflict',
  DUPLICATE_RESOURCE:      'duplicate_resource',
  BUSINESS_RULE_VIOLATION: 'business_rule_violation',
  RATE_LIMIT_EXCEEDED:     'rate_limit_exceeded',
  INTERNAL_ERROR:          'internal_error',
  FEATURE_DISABLED:        'feature_disabled',
  PAYMENTS_DISABLED:       'payments_disabled',
  IMMUTABLE_RESOURCE:      'immutable_resource',
  AI_RATE_LIMITED:         'ai_rate_limited',
  GEMINI_UNAVAILABLE:      'gemini_unavailable',
  NO_CONTENT:              'no_content',
  EMBEDDING_UNAVAILABLE:   'embedding_unavailable',
};

/**
 * Unwrap helpers — used by every query hook.
 */
export const unwrap = (res) => res?.data?.data;
export const unwrapMeta = (res) => res?.data?.meta;
export const unwrapEnvelope = (res) => res?.data;