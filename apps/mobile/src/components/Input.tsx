import { AppText as Text, AppTextInput as TextInput } from './AppText';
import React from 'react';
import {
  View,
  StyleSheet,
  TextInputProps,
} from 'react-native';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../theme';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  hint?: string;
  leftAccessory?: React.ReactNode;
  rightAccessory?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  hint,
  leftAccessory,
  rightAccessory,
  style,
  ...rest
}) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  return (
    <View style={styles.container}>
      {Boolean(label) && <Text style={styles.label}>{label}</Text>}
      <View style={styles.inputWrapper}>
        {leftAccessory ? <View style={styles.leftAccessoryContainer}>{leftAccessory}</View> : null}
        <TextInput
          placeholderTextColor={colors.textMuted}
          style={[
            styles.input,
            Boolean(leftAccessory) && styles.inputWithLeftAccessory,
            Boolean(rightAccessory) && styles.inputWithRightAccessory,
            Boolean(error) && styles.inputError,
            style,
          ]}
          {...rest}
        />
        {rightAccessory ? <View style={styles.rightAccessoryContainer}>{rightAccessory}</View> : null}
      </View>
      {Boolean(error) ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : Boolean(hint) ? (
        <Text style={styles.hintText}>{hint}</Text>
      ) : null}
    </View>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) =>
  StyleSheet.create({
    container: {
      marginBottom: spacing.md,
    },
    label: {
      ...typography.bodySecondary,
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.textPrimary,
      marginBottom: spacing.xs + 2,
    },
    inputWrapper: {
      position: 'relative',
      justifyContent: 'center',
    },
    input: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderInput,
      borderRadius: borderRadius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm + 3,
      fontSize: 14,
      color: colors.textPrimary,
      minHeight: 45,
    },
    inputWithLeftAccessory: {
      paddingLeft: 40,
    },
    inputWithRightAccessory: {
      paddingRight: 46,
    },
    leftAccessoryContainer: {
      position: 'absolute',
      left: 12,
      top: 0,
      bottom: 0,
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: 1,
    },
    rightAccessoryContainer: {
      position: 'absolute',
      right: 6,
      top: 0,
      bottom: 0,
      justifyContent: 'center',
      alignItems: 'center',
    },
    inputError: {
      borderColor: colors.error,
    },
    errorText: {
      ...typography.caption,
      color: colors.errorText,
      marginTop: spacing.xs,
    },
    hintText: {
      ...typography.caption,
      color: colors.textMuted,
      marginTop: spacing.xs,
    },
  });
