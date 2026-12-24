import { AppText as Text } from './AppText';
import React from 'react';
import {
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  TouchableOpacityProps,
} from 'react-native';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../theme';

interface ButtonProps extends TouchableOpacityProps {
  title: string;
  variant?: 'primary' | 'secondary' | 'outline' | 'danger';
  isLoading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  variant = 'primary',
  isLoading = false,
  disabled,
  style,
  ...rest
}) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const isActionDisabled = disabled || isLoading;

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      disabled={isActionDisabled}
      style={[
        styles.base,
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        variant === 'outline' && styles.outline,
        variant === 'danger' && styles.danger,
        isActionDisabled && styles.disabled,
        style,
      ]}
      {...rest}
    >
      {isLoading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'outline' || variant === 'secondary' ? colors.primaryText : colors.textInverse}
        />
      ) : (
        <Text
          style={[
            typography.button,
            variant === 'outline' && styles.textOutline,
            variant === 'secondary' && styles.textSecondary,
          ]}
        >
          {title}
        </Text>
      )}
    </TouchableOpacity>
  );
};

const createStyles = (colors: ThemeColors, _typography: ThemeTypography) =>
  StyleSheet.create({
    base: {
      paddingVertical: spacing.md - 1,
      paddingHorizontal: spacing.lg,
      borderRadius: borderRadius.md,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 45,
    },
    primary: {
      backgroundColor: colors.primary,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    secondary: {
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
    },
    outline: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderFocus,
    },
    danger: {
      backgroundColor: colors.error,
      borderWidth: 1,
      borderColor: colors.error,
    },
    disabled: {
      opacity: 0.55,
    },
    textOutline: {
      color: colors.primaryText,
    },
    textSecondary: {
      color: colors.textPrimary,
    },
  });
