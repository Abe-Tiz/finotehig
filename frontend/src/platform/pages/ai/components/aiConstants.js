// src/platform/pages/ai/aiConstants.js
import { Clock, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';

/* Draft statuses */
export const STATUS_META = {
  draft:    { label: 'Draft',    tone: 'default', icon: Clock },
  reviewed: { label: 'Reviewed', tone: 'info',    icon: CheckCircle2 },
  accepted: { label: 'Accepted', tone: 'success', icon: CheckCircle2 },
  rejected: { label: 'Rejected', tone: 'danger',  icon: XCircle },
};

export const TYPE_LABEL = {
  contract:             'Contract',
  legal_opinion:        'Legal opinion',
  letter:               'Letter',
  demand_letter:        'Demand letter',
  memo:                 'Memo',
  pleading:             'Pleading',
  nda:                  'NDA',
  employment_agreement: 'Employment agreement',
  service_agreement:    'Service agreement',
  lease:                'Lease',
  power_of_attorney:    'Power of attorney',
  settlement_agreement: 'Settlement agreement',
  custom:               'Custom',
};

export const DRAFT_TYPE_OPTIONS = Object.entries(TYPE_LABEL).map(([value, label]) => ({
  value, label,
}));

/* Verification badge for analyses + case summaries */
export const VERIFY_META = {
  verified: { label: 'Verified',       tone: 'success', icon: CheckCircle2 },
  pending:  { label: 'Pending review', tone: 'warning', icon: AlertTriangle },
};

export function formatBytes(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}