import type { TextStyle } from 'react-native';
import { colors, type ThemeColors } from './colors';

export const fontFamilies = {
  regular: 'PlusJakartaSans-Regular',
  medium: 'PlusJakartaSans-Medium',
  semibold: 'PlusJakartaSans-SemiBold',
  bold: 'PlusJakartaSans-Bold',
  extraBold: 'PlusJakartaSans-ExtraBold',
} as const;

export interface ThemeTypography {
  h1: TextStyle;
  h2: TextStyle;
  h3: TextStyle;
  eyebrow: TextStyle;
  subtitle: TextStyle;
  body: TextStyle;
  bodyPrimary: TextStyle;
  bodySecondary: TextStyle;
  bodySmall: TextStyle;
  caption: TextStyle;
  button: TextStyle;
  badge: TextStyle;
}

export function fontFamilyForWeight(weight?: TextStyle['fontWeight']): string {
  switch (weight) {
    case '500':
    case 'medium':
      return fontFamilies.medium;
    case '600':
    case 'semibold':
      return fontFamilies.semibold;
    case '700':
    case 'bold':
      return fontFamilies.bold;
    case '800':
    case '900':
    case 'heavy':
      return fontFamilies.extraBold;
    default:
      return fontFamilies.regular;
  }
}

export const createTypography = (themeColors: ThemeColors): ThemeTypography => ({
  h1: {
    fontFamily: fontFamilies.bold,
    fontSize: 26,
    lineHeight: 33,
    fontWeight: '700',
    color: themeColors.brand950,
    letterSpacing: -0.5,
  },
  h2: {
    fontFamily: fontFamilies.semibold,
    fontSize: 20,
    lineHeight: 27,
    fontWeight: '600',
    color: themeColors.brand950,
    letterSpacing: -0.3,
  },
  h3: {
    fontFamily: fontFamilies.semibold,
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '600',
    color: themeColors.brand950,
    letterSpacing: -0.2,
  },
  eyebrow: {
    fontFamily: fontFamilies.bold,
    fontSize: 10.5,
    lineHeight: 14,
    fontWeight: '700',
    color: themeColors.brand700,
    letterSpacing: 1.25,
    textTransform: 'uppercase',
  },
  subtitle: {
    fontFamily: fontFamilies.medium,
    fontSize: 14,
    lineHeight: 21,
    fontWeight: '500',
    color: themeColors.textMuted,
  },
  body: {
    fontFamily: fontFamilies.regular,
    fontSize: 14.5,
    lineHeight: 22,
    fontWeight: '400',
    color: themeColors.textPrimary,
  },
  bodyPrimary: {
    fontFamily: fontFamilies.regular,
    fontSize: 14.5,
    lineHeight: 22,
    fontWeight: '400',
    color: themeColors.textPrimary,
  },
  bodySecondary: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '400',
    color: themeColors.textSecondary,
  },
  bodySmall: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '400',
    color: themeColors.textSecondary,
  },
  caption: {
    fontFamily: fontFamilies.regular,
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '400',
    color: themeColors.textMuted,
  },
  button: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    color: themeColors.textInverse,
    textAlign: 'center',
    letterSpacing: 0.1,
  },
  badge: {
    fontFamily: fontFamilies.semibold,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
});

export const typography = createTypography(colors);
