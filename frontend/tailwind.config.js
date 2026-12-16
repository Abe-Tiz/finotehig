/** @type {import('tailwindcss').Config} */
const tailwindConfig = {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // ─── STRUCTURE / TEXT (from brand navy #0A2E50) ───
        navy: {
          50:  '#F1F4F8',
          100: '#DCE3EC',
          200: '#BAC7D9',
          300: '#8B9EB8',
          400: '#5C7291',
          500: '#3A5070',
          600: '#243A56',
          700: '#16314A',
          800: '#0F2A43',
          900: '#0A2E50',
          950: '#061B30',
        },

        // ─── PRIMARY ACTION (brand orange #FF6800) ───
        brand: {
          50:  '#FFF3EB',
          100: '#FFE1CC',
          200: '#FFC199',
          300: '#FFA166',
          400: '#FF8733',
          500: '#FF6800',
          600: '#E65A00',
          700: '#BF4A00',
          800: '#993B00',
          900: '#7A2F00',
        },

        // ─── ACCENT (cyan #00BCD1) ───
        accent: {
          50:  '#E6FAFD',
          100: '#C0F1F7',
          200: '#85E3EF',
          300: '#4AD3E5',
          400: '#1AC7D9',
          500: '#00BCD1',
          600: '#009FB0',
          700: '#007D8A',
          800: '#005C66',
          900: '#003B42',
        },

        // ─── NEUTRALS ───
        ink: {
          50:  '#F8FAFC',
          100: '#F1F5F9',
          200: '#E2E8F0',
          300: '#CBD5E1',
          400: '#94A3B8',
          500: '#64748B',
          600: '#475569',
          700: '#334155',
          800: '#1E293B',
          900: '#0F172A',
        },

        // ─── DOMAIN-SPECIFIC ───
        pilot:    '#FF6800',
        verified: '#007D8A',

        loyalty: {
          bronze:   '#993B00',
          silver:   '#64748B',
          gold:     '#FF6800',
          platinum: '#243A56',
        },

        case: {
          open:     '#3A5070',
          progress: '#007D8A',
          hold:     '#BF4A00',
          closed:   '#005C66',
          archived: '#94A3B8',
        },

        role: {
          admin:    '#0A2E50',
          lawyer:   '#FF6800',
          customer: '#00BCD1',
          support:  '#334155',
        },
      },

      backgroundImage: {
        'gradient-brand': 'linear-gradient(135deg, #061B30 0%, #E65A00 100%)',
        'gradient-navy':  'linear-gradient(135deg, #0A2E50 0%, #16314A 100%)',
        'gradient-warm':  'linear-gradient(135deg, #BF4A00 0%, #FF8733 100%)',
      },

      fontFamily: {
        sans: ['Inter', '"Noto Sans Ethiopic"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },

      boxShadow: {
        card:    '0 1px 2px 0 rgba(15, 23, 42, 0.05), 0 1px 3px 0 rgba(15, 23, 42, 0.06)',
        popover: '0 4px 12px -2px rgba(10, 46, 80, 0.12), 0 2px 6px -2px rgba(10, 46, 80, 0.08)',
        modal:   '0 20px 40px -12px rgba(10, 46, 80, 0.25)',
        focus:   '0 0 0 3px rgba(255, 104, 0, 0.35)',
      },

      borderRadius: {
        xs: '4px',
        sm: '6px',
        DEFAULT: '8px',
        md: '10px',
        lg: '12px',
        xl: '16px',
        '2xl': '20px',
      },

      ringColor: {
        DEFAULT: '#FF6800',
      },

      ringOffsetColor: {
        DEFAULT: '#FFFFFF',
      },
    },
  },
  plugins: [],
};

// Keep legacy utility names on the shared Catchy Finote-hig palette. This lets
// existing screens retain their semantic class names while using only navy,
// orange, cyan, and ink shades across the product.
const palette = tailwindConfig.theme.extend.colors;
const readableAccent = {
  ...palette.accent,
  500: palette.accent[700],
  600: palette.accent[700],
  700: palette.accent[800],
  800: palette.accent[900],
  900: palette.navy[950],
};
const readableWarning = {
  ...palette.brand,
  500: palette.brand[700],
  600: palette.brand[700],
  700: palette.brand[800],
  800: palette.brand[900],
  900: palette.navy[950],
};
const readableInk = () => ({
  ...palette.ink,
  500: palette.ink[600],
  600: palette.ink[700],
  700: palette.ink[800],
  800: palette.ink[900],
  900: palette.navy[950],
});
Object.assign(palette, {
  success: readableAccent,
  info: readableAccent,
  warning: readableWarning,
  danger: palette.navy,
  green: readableAccent,
  emerald: readableAccent,
  lime: readableAccent,
  cyan: readableAccent,
  teal: readableAccent,
  sky: readableAccent,
  purple: readableAccent,
  violet: readableAccent,
  blue: palette.navy,
  indigo: palette.navy,
  red: palette.navy,
  rose: palette.navy,
  pink: palette.navy,
  fuchsia: palette.navy,
  amber: readableWarning,
  yellow: readableWarning,
  orange: readableWarning,
  slate: readableInk(),
  gray: readableInk(),
  zinc: readableInk(),
  neutral: readableInk(),
  stone: readableInk(),
});

export default tailwindConfig;
