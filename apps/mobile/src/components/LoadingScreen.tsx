import { AppText as Text } from './AppText';
import React from 'react';
import {
  View,
  ActivityIndicator,
  StyleSheet
} from 'react-native';
import { spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../theme';

interface LoadingScreenProps {
  message?: string;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ message = 'Loading...' }) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={styles.text}>{message}</Text>
    </View>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: spacing.xl,
  },
  text: {
    ...typography.bodySecondary,
    marginTop: spacing.md,
    color: colors.textSecondary,
  },
});

