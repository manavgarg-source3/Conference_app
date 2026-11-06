import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing, borderRadius, typography } from '../theme';

interface BadgeProps {
  label: string;
  variant?: 'primary' | 'success' | 'warning' | 'error' | 'neutral';
}

export const Badge: React.FC<BadgeProps> = ({ label, variant = 'neutral' }) => {
  return (
    <View style={[styles.base, styles[variant]]}>
      <Text style={[typography.badge, styles[`${variant}Text`]]}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    alignSelf: 'flex-start',
  },
  primary: {
    backgroundColor: colors.primaryLight,
  },
  primaryText: {
    color: colors.primary,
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
    backgroundColor: colors.surfaceSubtle,
  },
  neutralText: {
    color: colors.textSecondary,
  },
});

