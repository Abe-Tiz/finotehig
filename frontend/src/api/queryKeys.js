/**
 * Central query keys — every hook imports from here.
 * Keeps cache stable and easy to invalidate.
 */
export const qk = {
  me: ['me'],

  users:        (f) => ['users', f],
  user:         (id) => ['user', id],
  userPerms:    (id) => ['user-permissions', id],

  roles:        () => ['roles'],
  role:         (id) => ['role', id],
  permissions:  () => ['permissions'],

  settings:     (cat) => ['settings', cat || 'all'],
  setting:      (key) => ['setting', key],

  paymentToggle:      () => ['payment-toggle'],
  paymentToggleLogs:  (f) => ['payment-toggle-logs', f],

  /* KYC */
  kyc:          (id) => ['kyc', id],
  kycMe:        ()   => ['kyc-me'],
  kycPending:   (p)  => ['kyc-pending', p ?? {}],

  cases:        (f) => ['cases', f],
  case:         (id) => ['case', id],
  caseNotes:    (id) => ['case-notes', id],
  caseTimeline: (id) => ['case-timeline', id],
  caseCategories: () => ['case-categories'],

  // appointments: (f) => ['appointments', f],
  // appointment:  (id) => ['appointment', id],
  // availability: (lawyerId) => ['appointment-availability', lawyerId],

  availability: (lawyerId) => ['appointment-availability', lawyerId],
  appointments: (params) => ['appointments', params ?? {}],
  appointment: (id) => ['appointment', id],

  documents:    (f) => ['documents', f],
  document:     (id) => ['document', id],
  docVersions:  (id) => ['document-versions', id],
  docShares:    (id) => ['document-shares', id],
  docLogs:      (id) => ['document-access-logs', id],
  folders:      (f) => ['folders', f],

  consultations: (f) => ['consultations', f],
  consultation:  (id) => ['consultation', id],
  messages:      (id) => ['consultation-messages', id],
  transcript:    (id) => ['consultation-transcript', id],

  lawyerSearch: (f) => ['lawyer-search', f],
  lawyerMap:    (b) => ['lawyer-map', b],
  favorites:    () => ['favorites'],

  customerProfile: () => ['customer-profile'],

  /* Lawyer profile + public */
  lawyerProfile:      ()   => ['lawyer-profile'],
  lawyerPublic:       (id) => ['lawyer-public', id],
  lawyerPublicExtras: (id) => ['lawyer-public-extras', id],

  invoices:     (f) => ['invoices', f],
  invoice:      (id) => ['invoice', id],

  payments:     (f) => ['payments', f],
  payment:      (id) => ['payment', id],
  paymentsByInvoice: (invoiceId) => ['payments-by-invoice', invoiceId],
  refunds:      (f) => ['refunds', f],
  refund:       (id) => ['refund', id],

  wallet:       () => ['wallet', 'me'],
  walletTxns:   (f) => ['wallet-transactions', f],
  walletByUser: (uid) => ['wallet', uid],

  withdrawals:  (f) => ['withdrawals', f],
  withdrawal:   (id) => ['withdrawal', id],

  loyalty:      () => ['loyalty', 'me'],
  loyaltyDash:  () => ['loyalty', 'dashboard'],
  loyaltyHist:  (f) => ['loyalty-history', f],
  loyaltyTiers: () => ['loyalty-tiers'],

  ratings:      (f) => ['ratings', f],
  rating:       (id) => ['rating', id],
  lawyerRatings:(id) => ['lawyer-ratings', id],
  ratingReports:(f) => ['rating-reports', f],

  notifications: (f) => ['notifications', f],
  unreadCount:   () => ['notifications-unread-count'],

  events:       (f) => ['events', f],
  event:        (id) => ['event', id],
  eventAttendees: (id) => ['event-attendees', id],
  eventMyRegs:  () => ['event-registrations', 'me'],
  eventCertificates: () => ['event-certificates', 'me'],

  mediaCategories: () => ['media-categories'],
  media:        (f) => ['media', f],
  mediaItem:    (id) => ['media', id],
  podcasts:     (f) => ['podcasts', f],
  podcast:      (id) => ['podcast', id],
  bookmarks:    () => ['media-bookmarks', 'me'],
  playlists:    () => ['media-playlists', 'me'],
  playlist:     (id) => ['media-playlist', id],

  courses:      (f) => ['courses', f],
  course:       (id) => ['course', id],
  courseModules:(id) => ['course-modules', id],
  quiz:         (moduleId) => ['course-quiz', moduleId],
  quizAttempts: (moduleId) => ['course-quiz-attempts', moduleId],
  enrollments:  () => ['course-enrollments', 'me'],
  courseCerts:  () => ['course-certificates', 'me'],
  verifyCert:   (code) => ['certificate-verify', code],
  courseAnalytics: (id) => ['course-analytics', id],

  /* Credentials — single source of truth */
  credentials:            ()   => ['credentials', 'me'],       // my credentials
  credential:             (id) => ['credential', id],
  credentialQueue:        (p)  => ['credential-verify-queue', p ?? {}],
  credentialVerifyQueue:  (p)  => ['credential-verify-queue', p ?? {}], // alias — same shape
  publications:           ()   => ['credentials-publications', 'me'],
  lawyerExtras:           (id) => ['lawyer-extras', id],

  offerings:    (f) => ['offerings', f],
  offering:     (id) => ['offering', id],
  myServiceRequests: () => ['service-requests', 'me'],
  serviceRequest:(id) => ['service-request', id],

  aiGeminiHealth:   () => ['ai-gemini-health'],
  aiEmbedHealth:    () => ['ai-embedding-health'],
  aiAnalysis:       (docId) => ['ai-analysis', docId],
  aiDrafts:         (f) => ['ai-drafts', f],
  aiDraft:          (id) => ['ai-draft', id],
  aiCaseSummary:    (caseId) => ['ai-case-summary', caseId],
  aiQueryLogs:      (f) => ['admin-ai-query-logs', f],

  auditLogs:    (f) => ['audit-logs', f],
  adminNotifs:  (f) => ['admin-notifications', f],

  /* Public site */
  publicStats:  () => ['public-stats'],
  publicConfig: () => ['public-config'],
  guides:       () => ['public-guides'],
  guide:        (slug) => ['public-guide', slug],
};