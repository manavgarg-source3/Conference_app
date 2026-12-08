import { AppText as Text } from '../../../components/AppText';
import React from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet
} from 'react-native';
import { Card } from '../../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../../theme';
import { PriorityBadge } from './PriorityBadge';
import { formatConferenceDate, formatSessionTime } from '../../schedule/utils/timezone';
import type { AnnouncementItem } from '../../../types/announcement';

export interface AnnouncementCardProps {
  announcement: AnnouncementItem;
  timeZone?: string;
  onPress: () => void;
}

export const AnnouncementCard: React.FC<AnnouncementCardProps> = ({
  announcement,
  timeZone = 'UTC',
  onPress,
}) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const isUnread = announcement.readAt === null;
  const isUrgent = announcement.priority === 'URGENT';
  const isImportant = announcement.priority === 'IMPORTANT';

  const dateStr = formatConferenceDate(announcement.publishedAt, timeZone);
  const timeStr = formatSessionTime(announcement.publishedAt, timeZone);

  return (
    <Card
      variant="elevated"
      style={[
        styles.card,
        isUrgent && styles.urgentCard,
        isImportant && styles.importantCard,
      ]}
    >
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`${isUnread ? 'Unread' : 'Read'} announcement: ${announcement.title}, Priority: ${announcement.priority}`}
      >
        {/* Top Header Row */}
        <View style={styles.headerRow}>
          <View style={styles.badgeRow}>
            {isUnread ? <View style={styles.unreadDot} /> : null}
            <PriorityBadge priority={announcement.priority} />
          </View>
          <Text style={styles.timeText}>
            {dateStr} • {timeStr}
          </Text>
        </View>

        {/* Title */}
        <Text
          style={[styles.title, isUnread && styles.unreadTitle]}
          numberOfLines={2}
        >
          {announcement.title}
        </Text>

        {/* Summary or Body Preview */}
        <Text style={styles.summary} numberOfLines={2}>
          {announcement.summary || announcement.body}
        </Text>

        {/* Footer */}
        <View style={styles.footerRow}>
          <Text style={[styles.statusText, isUnread && styles.unreadStatusText]}>
            {isUnread ? 'Tap to read notice →' : '✓ Read'}
          </Text>
        </View>
      </TouchableOpacity>
    </Card>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  card: {
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  urgentCard: {
    borderLeftWidth: 4,
    borderLeftColor: colors.error,
  },
  importantCard: {
    borderLeftWidth: 4,
    borderLeftColor: colors.warning,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primary,
  },
  timeText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textMuted,
  },
  title: {
    ...typography.h3,
    fontSize: 16,
    lineHeight: 22,
    color: colors.textPrimary,
    marginBottom: 4,
  },
  unreadTitle: {
    fontWeight: '800',
  },
  summary: {
    ...typography.bodySecondary,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: 4,
  },
  statusText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textMuted,
  },
  unreadStatusText: {
    color: colors.primary,
    fontWeight: '600',
  },
});
