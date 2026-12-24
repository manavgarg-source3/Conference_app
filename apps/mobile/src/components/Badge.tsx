import { AppText as Text } from './AppText';
import React from 'react';
import {
  View,
  StyleSheet,
} from 'react-native';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../theme';

interface BadgeProps {
  label: string;
  variant?: 'primary' | 'success' | 'warning' | 'error' | 'neutral';
}

export const Badge: React.FC<BadgeProps> = ({ label, variant = 'neutral' }) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  return (
    <View style={[styles.base, styles[variant]]}>
      <Text style={[typography.badge, styles[`${variant}Text`]]}>{label}</Text>
    </View>
  );
};

const createStyles = (colors: ThemeColors, _typography: ThemeTypography) =>
  StyleSheet.create({
    base: {
      paddingHorizontal: spacing.sm + 1,
      paddingVertical: 3.5,
      borderRadius: borderRadius.full,
      alignSelf: 'flex-start',
    },
    primary: {
      backgroundColor: colors.primaryLight,
    },
    primaryText: {
      color: colors.primaryText,
    },
    success: {
      backgroundColor: colors.successLight,
    },
    successText: {
      color: colors.successText,
    },
    warning: {
      backgroundColor: colors.warningLight,
    },
    warningText: {
      color: colors.warningText,
    },
    error: {
      backgroundColor: colors.errorLight,
    },
    errorText: {
      color: colors.errorText,
    },
    neutral: {
      backgroundColor: colors.surfaceMuted,
    },
    neutralText: {
      color: colors.textSecondary,
    },
  });
