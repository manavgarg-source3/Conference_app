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
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '700',
    color: themeColors.textPrimary,
    letterSpacing: -0.45,
  },
  h2: {
    fontFamily: fontFamilies.bold,
    fontSize: 22,
    lineHeight: 30,
    fontWeight: '700',
    color: themeColors.textPrimary,
    letterSpacing: -0.3,
  },
  h3: {
    fontFamily: fontFamilies.semibold,
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '600',
    color: themeColors.textPrimary,
  },
  subtitle: {
    fontFamily: fontFamilies.medium,
    fontSize: 14,
    lineHeight: 22,
    fontWeight: '500',
    color: themeColors.textSecondary,
  },
  body: {
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    lineHeight: 24,
    fontWeight: '400',
    color: themeColors.textPrimary,
  },
  bodyPrimary: {
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    lineHeight: 24,
    fontWeight: '400',
    color: themeColors.textPrimary,
  },
  bodySecondary: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '400',
    color: themeColors.textSecondary,
  },
  bodySmall: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '400',
    color: themeColors.textSecondary,
  },
  caption: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '400',
    color: themeColors.textMuted,
  },
  button: {
    fontFamily: fontFamilies.semibold,
    fontSize: 15,
    lineHeight: 22,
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
    letterSpacing: 0.35,
  },
});

export const typography = createTypography(colors);
