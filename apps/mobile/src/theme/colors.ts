/**
 * Design tokens aligned with the Conference Platform Web App (2026 Institutional SaaS).
 * Deep navy identity, warm gold accent, cool neutral canvas, crisp white surfaces.
 */
export const colors = {
  // Brand Navy Ramp
  brand950: '#101d35',
  brand900: '#142642',
  brand800: '#1f3a5c',
  brand700: '#2c527a',
  brand100: '#e8eef5',

  // Primary & Accent
  primary: '#142642', // Deep Navy (web --brand-900)
  primaryDark: '#1f3a5c', // Pressed / hover navy (web --brand-800)
  primaryLight: '#e8eef5', // Soft navy surface tint (web --brand-100)
  primaryText: '#142642', // High-contrast navy text/icons on light surfaces
  accent: '#b58846', // Warm Gold (web --accent)
  accentSoft: '#d4b77f', // Warm Gold for dark navy hero panels
  accentLight: '#faf4ea', // Soft warm gold tint

  // Canvas & Surfaces
  background: '#f5f7fa', // Cool neutral canvas (web --canvas)
  surface: '#ffffff', // Crisp white card surface (web --surface)
  surfaceSubtle: '#f6f8fb', // Table/section header tint
  surfaceMuted: '#f1f4f8', // Pill & subtle chip surface

  // Typography Ink
  textPrimary: '#172337', // Deep slate ink (web --text)
  textSecondary: '#526176', // Secondary copy
  textMuted: '#718096', // Muted labels (web --muted)
  textInverse: '#ffffff',

  // Borders & Focus
  border: '#e2e8f0', // Structural border (web --border)
  borderInput: '#d8e0e9', // Form input border
  borderFocus: '#2c527a', // Focus outline (web --brand-700)

  // Semantic Status
  success: '#247347',
  successLight: '#e9f6ef',
  successText: '#247347',
  successBorder: '#cce8d5',

  warning: '#b58846',
  warningLight: '#fff5df',
  warningText: '#946200',
  warningBorder: '#fde68a',

  error: '#b42332', // Danger red (web --danger)
  errorLight: '#fff6f7',
  errorText: '#9d2431',
  errorBorder: '#f1c9cd',

  // Hero / Welcome Navy Panel
  heroBg: '#142642',
  heroBgEnd: '#243f61',
  heroBorder: 'rgba(255, 255, 255, 0.2)',
  heroText: '#ffffff',
  heroMuted: '#d2dae5',
  heroEyebrow: '#d4b77f',
};

export type ThemeColors = typeof colors;

export const darkColors: ThemeColors = {
  brand950: '#f1f5f9',
  brand900: '#1f3a5c',
  brand800: '#2c527a',
  brand700: '#89a9d1',
  brand100: '#1a2d4a',

  primary: '#2c527a', // Rich navy-slate for solid buttons with white text (>7:1 contrast)
  primaryDark: '#1f3a5c',
  primaryLight: '#1a2d4a',
  primaryText: '#89a9d1', // Accessible light slate-blue text on dark surfaces
  accent: '#d4b77f',
  accentSoft: '#d4b77f',
  accentLight: '#2b2418',

  background: '#0b1322', // Deep midnight navy canvas
  surface: '#111d33', // Elevated navy surface
  surfaceSubtle: '#172642',
  surfaceMuted: '#1c2d4a',

  textPrimary: '#f1f5f9',
  textSecondary: '#cbd5e1',
  textMuted: '#94a3b8',
  textInverse: '#ffffff',

  border: '#243552',
  borderInput: '#2d4163',
  borderFocus: '#89a9d1',

  success: '#34d399',
  successLight: '#0f2e24',
  successText: '#6ee7b7',
  successBorder: '#1f5e47',

  warning: '#fbbf24',
  warningLight: '#2c2210',
  warningText: '#fcd34d',
  warningBorder: '#6b4f1d',

  error: '#f87171',
  errorLight: '#33171d',
  errorText: '#fca5a5',
  errorBorder: '#7f2d38',

  heroBg: '#101d35',
  heroBgEnd: '#1c3254',
  heroBorder: 'rgba(212, 183, 127, 0.25)',
  heroText: '#f8fafc',
  heroMuted: '#cbd5e1',
  heroEyebrow: '#d4b77f',
};
