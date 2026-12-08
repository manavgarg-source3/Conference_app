import { AppText as Text } from '../../../components/AppText';
import React, { useState } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet
} from 'react-native';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../../theme';
import type { AnnouncementItem } from '../../../types/announcement';

export interface InAppAlertBannerProps {
  urgentAnnouncements: AnnouncementItem[];
  onOpenAnnouncement: (announcementId: string) => void;
}

export const InAppAlertBanner: React.FC<InAppAlertBannerProps> = ({
  urgentAnnouncements,
  onOpenAnnouncement,
}) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());

  // Find first unread urgent announcement that has not been dismissed
  const activeAlert = urgentAnnouncements.find(
    (a) => a.readAt === null && !dismissedIds.has(a.id)
  );

  if (!activeAlert) {
    return null;
  }

  const handleDismiss = () => {
    setDismissedIds((prev) => new Set([...prev, activeAlert.id]));
  };

  return (
    <View style={styles.banner} accessibilityRole="alert">
      <View style={styles.leftContent}>
        <Text style={styles.alertIcon}>🚨</Text>
        <View style={styles.textContainer}>
          <Text style={styles.bannerTitle}>URGENT NOTICE</Text>
          <Text style={styles.bannerSubtitle} numberOfLines={1}>
            {activeAlert.title}
          </Text>
        </View>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          onPress={() => onOpenAnnouncement(activeAlert.id)}
          style={styles.viewBtn}
          accessibilityRole="button"
          accessibilityLabel={`View urgent announcement: ${activeAlert.title}`}
        >
          <Text style={styles.viewBtnText}>View</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleDismiss}
          style={styles.dismissBtn}
          accessibilityRole="button"
          accessibilityLabel="Dismiss urgent alert"
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={styles.dismissText}>✕</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.error,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  leftContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: spacing.sm,
  },
  alertIcon: {
    fontSize: 18,
    marginRight: spacing.xs,
  },
  textContainer: {
    flex: 1,
  },
  bannerTitle: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '800',
    color: 'rgba(255, 255, 255, 0.9)',
    letterSpacing: 0.5,
  },
  bannerSubtitle: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
    color: colors.textInverse,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  viewBtn: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.sm,
  },
  viewBtnText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.errorText,
  },
  dismissBtn: {
    padding: 4,
  },
  dismissText: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 14,
    fontWeight: '700',
  },
});
