import React from 'react';
import { View, StyleSheet, ViewProps } from 'react-native';
import { spacing, borderRadius, shadows, useAppTheme, type ThemeColors } from '../theme';

interface CardProps extends ViewProps {
  variant?: 'elevated' | 'outlined' | 'flat';
}

export const Card: React.FC<CardProps> = ({
  children,
  variant = 'outlined',
  style,
  ...rest
}) => {
  const { colors, isDark } = useAppTheme();
  const styles = createStyles(colors, isDark);
  return (
    <View
      style={[
        styles.base,
        variant === 'outlined' && styles.outlined,
        variant === 'elevated' && styles.elevated,
        variant === 'flat' && styles.flat,
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
};

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    base: {
      borderRadius: borderRadius.lg,
      padding: spacing.lg,
      backgroundColor: colors.surface,
    },
    outlined: {
      borderWidth: 1,
      borderColor: colors.border,
    },
    elevated: {
      borderWidth: 1,
      borderColor: colors.border,
      ...(isDark ? {} : shadows.card),
    },
    flat: {
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
    },
  });
