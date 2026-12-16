/**
 * Catchy Finote-hig — Design Tokens (JS mirror)
 * Use this in: recharts, leaflet, canvas, dynamic inline styles,
 * email templates — anywhere Tailwind classes aren't available.
 */

export const colors = {
  navy: {
    50:  '#F1F4F8', 100: '#DCE3EC', 200: '#BAC7D9', 300: '#8B9EB8',
    400: '#5C7291', 500: '#3A5070', 600: '#243A56', 700: '#16314A',
    800: '#0F2A43', 900: '#0A2E50', 950: '#061B30',
  },
  brand: {
    50:  '#FFF3EB', 100: '#FFE1CC', 200: '#FFC199', 300: '#FFA166',
    400: '#FF8733', 500: '#FF6800', 600: '#E65A00', 700: '#BF4A00',
    800: '#993B00', 900: '#7A2F00',
  },
  accent: {
    50:  '#E6FAFD', 100: '#C0F1F7', 200: '#85E3EF', 300: '#4AD3E5',
    400: '#1AC7D9', 500: '#00BCD1', 600: '#009FB0', 700: '#007D8A',
    800: '#005C66', 900: '#003B42',
  },
  ink: {
    50:  '#F8FAFC', 100: '#F1F5F9', 200: '#E2E8F0', 300: '#CBD5E1',
    400: '#94A3B8', 500: '#64748B', 600: '#475569', 700: '#334155',
    800: '#1E293B', 900: '#0F172A',
  },
};

// Semantic names share the brand palette; status meaning comes from labels and icons.
colors.success = colors.accent;
colors.info = colors.accent;
colors.warning = colors.brand;
colors.danger = colors.navy;

export const domain = {
  pilot:    '#FF6800',
  verified: '#007D8A',
};

export const loyalty = {
  bronze:   '#993B00',
  silver:   '#64748B',
  gold:     '#FF6800',
  platinum: '#243A56',
};

export const caseStatus = {
  open:     '#3A5070',
  progress: '#007D8A',
  hold:     '#BF4A00',
  closed:   '#005C66',
  archived: '#94A3B8',
};

export const roleColor = {
  admin:    '#0A2E50',
  lawyer:   '#FF6800',
  customer: '#007D8A',
  support:  '#475569',
};

export const chart = {
  primary:   '#BF4A00',
  secondary: '#007D8A',
  neutral:   '#0A2E50',
  success:   '#005C66',
  warning:   '#BF4A00',
  danger:    '#0A2E50',
  grid:      '#E2E8F0',
  axis:      '#64748B',
  series: [
    '#BF4A00',
    '#007D8A',
    '#0A2E50',
    '#005C66',
    '#993B00',
    '#16314A',
    '#475569',
    '#7A2F00',
  ],
};

export const gradient = {
  from: '#061B30',
  to:   '#E65A00',
  css:  'linear-gradient(135deg, #061B30 0%, #E65A00 100%)',
};

export const surfaces = {
  page:   '#F8FAFC',
  card:   '#FFFFFF',
  muted:  '#F1F5F9',
  header: '#0A2E50',
  border: '#E2E8F0',
};

export const text = {
  strong:   '#0A2E50',
  body:     '#334155',
  muted:    '#64748B',
  disabled: '#94A3B8',
  onBrand:  '#FFFFFF',
};

export const focusRing = '0 0 0 3px rgba(255, 104, 0, 0.35)';

export default {
  colors,
  domain,
  loyalty,
  caseStatus,
  roleColor,
  chart,
  gradient,
  surfaces,
  text,
  focusRing,
};
