import { AppText as Text } from './AppText';
import React from 'react';
import {
  View,
  StyleSheet
} from 'react-native';
import { useNetworkStatus } from '../features/network/useNetworkStatus';
import { spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../theme';

interface OfflineBannerProps {
  customMessage?: string;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({ customMessage }) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { isOffline } = useNetworkStatus();

  if (!isOffline) {
    return null;
  }

  const message = customMessage ?? 'Offline Mode — Showing cached conference data';

  return (
    <View
      style={styles.container}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      accessibilityLabel={message}
    >
      <View style={styles.contentRow}>
        <Text style={styles.icon}>📡</Text>
        <Text style={styles.message} numberOfLines={1}>
          {message}
        </Text>
      </View>
    </View>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  container: {
    backgroundColor: colors.warningLight,
    borderBottomWidth: 1,
    borderBottomColor: colors.warning,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  icon: {
    fontSize: 14,
  },
  message: {
    ...typography.caption,
    color: colors.warningText,
    fontWeight: '600',
  },
});
