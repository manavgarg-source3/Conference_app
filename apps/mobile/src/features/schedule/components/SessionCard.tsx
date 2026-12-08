import { AppText as Text } from '../../../components/AppText';
import React from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet
} from 'react-native';
import { Card, Badge } from '../../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../../theme';
import {
  formatSessionTimeRange,
  getSessionTimingState,
} from '../utils/timezone';
import type { SessionItem, ScheduleConflict } from '../../../types/schedule';

export interface SessionCardProps {
  session: SessionItem;
  timeZone: string;
  isBookmarked: boolean;
  conflict?: ScheduleConflict;
  onToggleBookmark: () => void;
  onPress: () => void;
}

export const SessionCard: React.FC<SessionCardProps> = ({
  session,
  timeZone,
  isBookmarked,
  conflict,
  onToggleBookmark,
  onPress,
}) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const timeRange = formatSessionTimeRange(
    session.startTime,
    session.endTime,
    timeZone || session.timezone
  );

  const timingState = getSessionTimingState(session.startTime, session.endTime);
  const isCancelled = session.status === 'CANCELLED';

  const statusBadgeVariant =
    isCancelled
      ? 'error'
      : timingState === 'in_progress'
      ? 'success'
      : timingState === 'completed'
      ? 'neutral'
      : 'primary';

  const statusLabel =
    isCancelled
      ? 'Cancelled'
      : timingState === 'in_progress'
      ? 'Happening Now'
      : timingState === 'completed'
      ? 'Completed'
      : 'Upcoming';

  const speakersSummary = session.speakers
    .map((s) => (s.affiliation ? `${s.name} (${s.affiliation})` : s.name))
    .join(', ');

  return (
    <Card
      variant="elevated"
      style={[
        styles.card,
        isBookmarked && styles.bookmarkedCard,
        conflict && styles.conflictCard,
      ]}
    >
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`Session: ${session.title}`}
      >
        {/* Top Header Row: Time + Status Badge + Bookmark Button */}
        <View style={styles.headerRow}>
          <View style={styles.timeAndStatus}>
            <Text style={styles.timeText}>{timeRange}</Text>
            <Badge label={statusLabel} variant={statusBadgeVariant} />
          </View>

          <TouchableOpacity
            onPress={onToggleBookmark}
            disabled={isCancelled}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={[
              styles.bookmarkBtn,
              isBookmarked && styles.bookmarkBtnActive,
            ]}
            accessibilityRole="button"
            accessibilityState={{ disabled: isCancelled }}
            accessibilityLabel={isCancelled ? `${session.title} is cancelled` :
              isBookmarked
                ? `Remove bookmark for ${session.title}`
                : `Bookmark ${session.title}`
            }
          >
            <Text style={[styles.starIcon, isBookmarked && styles.starIconActive]}>
              {isBookmarked ? '★' : '☆'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Title */}
        <Text style={styles.title} numberOfLines={2}>
          {session.title}
        </Text>

        {/* Short description if present */}
        {session.shortDescription ? (
          <Text style={styles.description} numberOfLines={2}>
            {session.shortDescription}
          </Text>
        ) : null}

        {/* Meta badges: Track + Room */}
        <View style={styles.metaRow}>
          <Badge label={session.sessionType.replace(/_/g, ' ')} variant="neutral" />

          {session.track?.name ? (
            <View style={styles.trackTag}>
              <Text style={styles.trackText} numberOfLines={1}>
                {session.track.name}
              </Text>
            </View>
          ) : null}

          {session.room?.name ? (
            <View style={styles.roomTag}>
              <Text style={styles.roomText} numberOfLines={1}>
                📍 {session.room.name}
                {session.room.roomCode ? ` (${session.room.roomCode})` : ''}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Speakers */}
        {session.speakers.length > 0 ? (
          <View style={styles.speakersRow}>
            <Text style={styles.speakerIcon}>🎤</Text>
            <Text style={styles.speakersText} numberOfLines={1}>
              {speakersSummary}
            </Text>
          </View>
        ) : null}

        {/* Conflict Warning Pill */}
        {conflict ? (
          <View style={styles.conflictWarning}>
            <Text style={styles.conflictIcon}>⚠️</Text>
            <Text style={styles.conflictText} numberOfLines={2}>
              Overlaps with bookmarked:{' '}
              <Text style={styles.conflictTitles}>
                {conflict.conflictingTitles.join(', ')}
              </Text>
            </Text>
          </View>
        ) : null}
      </TouchableOpacity>
    </Card>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  card: {
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  bookmarkedCard: {
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
  },
  conflictCard: {
    borderLeftColor: colors.warning,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  timeAndStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  timeText: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.primary,
  },
  bookmarkBtn: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSubtle,
  },
  bookmarkBtnActive: {
    backgroundColor: colors.warningLight,
  },
  starIcon: {
    fontSize: 20,
    color: colors.textMuted,
    lineHeight: 22,
  },
  starIconActive: {
    color: colors.warning,
  },
  title: {
    ...typography.h3,
    fontSize: 16,
    lineHeight: 22,
    color: colors.textPrimary,
    marginBottom: 4,
  },
  description: {
    ...typography.bodySecondary,
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  trackTag: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  trackText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '600',
    color: colors.primaryDark,
  },
  roomTag: {
    backgroundColor: colors.surfaceSubtle,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  roomText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textSecondary,
  },
  speakersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  speakerIcon: {
    fontSize: 12,
    marginRight: 4,
  },
  speakersText: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
  },
  conflictWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.warningLight,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.sm,
    marginTop: spacing.xs,
  },
  conflictIcon: {
    fontSize: 12,
    marginRight: spacing.xs,
  },
  conflictText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.warningText,
    flex: 1,
  },
  conflictTitles: {
    fontWeight: '700',
  },
});
