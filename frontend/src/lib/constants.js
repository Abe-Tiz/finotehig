/**
 * Catchy Finote-hig — Enums & Status → Class Maps
 * Single source of truth: every chip, badge, status uses these.
 */

/* ─────────────────────────────────────────────
   ENUMS (mirror backend values exactly)
   ───────────────────────────────────────────── */

export const USER_TYPES = ['lawyer', 'customer', 'admin', 'support'];
export const USER_STATUS = ['active', 'suspended', 'inactive'];

export const KYC_STATUS = ['none', 'pending', 'approved', 'rejected'];
export const KYC_DOCUMENT_TYPES = ['national_id', 'passport', 'driver_license'];

export const CASE_STATUS = ['open', 'in_progress', 'on_hold', 'closed', 'archived'];
export const CASE_PRIORITY = ['low', 'medium', 'high', 'urgent'];

export const APPOINTMENT_TYPES = ['in_person', 'remote', 'hybrid'];
export const APPOINTMENT_STATUS = [
  'pending', 'confirmed', 'rescheduled', 'completed', 'cancelled',
];

export const CONSULTATION_MODES = ['chat', 'voice', 'video'];
export const CONSULTATION_STATUS = [
  'requested', 'accepted', 'declined', 'rescheduled',
  'in_progress', 'completed', 'cancelled',
];

export const DOCUMENT_PERMISSIONS = ['view', 'download', 'edit'];

export const INVOICE_STATUS = ['draft', 'issued', 'paid', 'void', 'overdue'];

export const PAYMENT_METHODS = ['card', 'mobile_money', 'bank', 'wallet'];
export const PAYMENT_STATUS = ['pending', 'success', 'failed', 'refunded'];

export const WALLET_STATUS = ['active', 'frozen', 'closed'];

export const WITHDRAWAL_STATUS = ['requested', 'approved', 'rejected', 'processed'];
export const WITHDRAWAL_DESTINATIONS = ['bank', 'mobile_money'];

export const REFUND_STATUS = ['requested', 'approved', 'rejected', 'processed'];

export const LOYALTY_TIERS = ['Bronze', 'Silver', 'Gold', 'Platinum'];

export const RATING_STATUS = ['published', 'hidden', 'removed'];
export const RATING_REPORT_STATUS = ['pending', 'reviewed', 'resolved'];

export const EVENT_TYPES = ['workshop', 'webinar', 'seminar'];
export const EVENT_MODES = ['virtual', 'in_person', 'hybrid'];
export const EVENT_STATUS = ['draft', 'published', 'cancelled', 'completed'];

export const MEDIA_CONTENT_TYPES = ['video', 'audio', 'article'];
export const MEDIA_STATUS = ['draft', 'published', 'archived'];

export const COURSE_AUDIENCE = ['lawyer', 'customer', 'both'];
export const COURSE_DIFFICULTY = ['beginner', 'intermediate', 'advanced'];
export const COURSE_STATUS = ['draft', 'published', 'archived'];
export const LESSON_CONTENT_TYPES = ['video', 'text', 'pdf'];

export const CREDENTIAL_TYPES = ['degree', 'license', 'specialization', 'cle'];
export const CREDENTIAL_STORAGE_MODES = ['upload', 'link'];
export const CREDENTIAL_VERIFICATION = ['pending', 'verified', 'rejected'];
export const CREDENTIAL_EXTERNAL_SOURCES = [
  'credly', 'linkedin', 'coursera', 'edx', 'udemy',
  'university', 'bar_association', 'other',
];

export const OFFERING_PRICING_TYPES = ['fixed', 'variable', 'hourly'];
export const SERVICE_REQUEST_STATUS = [
  'requested', 'accepted', 'rejected', 'in_progress',
  'delivered', 'completed', 'cancelled',
];

export const AI_DRAFT_TYPES = ['contract', 'legal_opinion', 'letter'];
export const AI_DRAFT_STATUS = ['draft', 'reviewed', 'accepted', 'rejected'];

export const PAYMENT_TOGGLE_SCOPES = ['global', 'consultation', 'appointment', 'case_service'];

/* ─────────────────────────────────────────────
   STATUS → CHIP CLASS MAPS
   ───────────────────────────────────────────── */

export const CASE_STATUS_COLOR = {
  open:        'chip-open',
  in_progress: 'chip-progress',
  on_hold:     'chip-hold',
  closed:      'chip-closed',
  archived:    'chip-archived',
};

export const ROLE_COLOR = {
  admin:    'chip-admin',
  lawyer:   'chip-lawyer',
  customer: 'chip-customer',
  support:  'chip-support',
};

export const KYC_STATUS_COLOR = {
  none:     'chip-archived',
  pending:  'chip-hold',
  approved: 'chip-closed',
  rejected: 'chip-archived',
};

export const APPOINTMENT_STATUS_COLOR = {
  pending:     'chip-hold',
  confirmed:   'chip-progress',
  rescheduled: 'chip-hold',
  completed:   'chip-closed',
  cancelled:   'chip-archived',
};

export const CONSULTATION_STATUS_COLOR = {
  requested:   'chip-hold',
  accepted:    'chip-progress',
  declined:    'chip-archived',
  rescheduled: 'chip-hold',
  in_progress: 'chip-progress',
  completed:   'chip-closed',
  cancelled:   'chip-archived',
};

export const INVOICE_STATUS_COLOR = {
  draft:   'chip-archived',
  issued:  'chip-progress',
  paid:    'chip-closed',
  void:    'chip-archived',
  overdue: 'chip-hold',
};

export const PAYMENT_STATUS_COLOR = {
  pending:  'chip-hold',
  success:  'chip-closed',
  failed:   'chip-archived',
  refunded: 'chip-progress',
};

export const WALLET_STATUS_COLOR = {
  active:  'chip-closed',
  frozen:  'chip-hold',
  closed:  'chip-archived',
};

export const WITHDRAWAL_STATUS_COLOR = {
  requested: 'chip-hold',
  approved:  'chip-progress',
  rejected:  'chip-archived',
  processed: 'chip-closed',
};

export const REFUND_STATUS_COLOR = {
  requested: 'chip-hold',
  approved:  'chip-progress',
  rejected:  'chip-archived',
  processed: 'chip-closed',
};

export const LOYALTY_TIER_COLOR = {
  Bronze:   'badge-tier-bronze',
  Silver:   'badge-tier-silver',
  Gold:     'badge-tier-gold',
  Platinum: 'badge-tier-platinum',
};

export const VERIFICATION_STATUS_COLOR = {
  pending:  'chip-hold',
  verified: 'badge-verified',
  rejected: 'chip-archived',
};

export const SERVICE_REQUEST_STATUS_COLOR = {
  requested:   'chip-hold',
  accepted:    'chip-progress',
  rejected:    'chip',
}