import { AppText as Text } from '../../../components/AppText';
import React from 'react';
import {
  View,
  StyleSheet
} from 'react-native';
import { Card, Badge } from '../../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../../theme';
import {
  formatConferenceDate,
  formatSessionTime,
} from '../../schedule/utils/timezone';
import type {
  EventAttendanceRecord,
  SessionAttendanceRecord,
} from '../../../types/attendance';

interface AttendanceHistoryListProps {
  eventAttendance: EventAttendanceRecord | null;
  sessionAttendances: SessionAttendanceRecord[];
  timeZone: string;
}

export const AttendanceHistoryList: React.FC<AttendanceHistoryListProps> = ({
  eventAttendance,
  sessionAttendances,
  timeZone,
}) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  return (
    <View style={styles.container}>
      {/* 1. Main Conclave Attendance Check-in */}
      <Text style={styles.sectionHeader}>Main Event Check-in</Text>
      <Card variant="outlined" style={styles.recordCard}>
        {eventAttendance ? (
          <View>
            <View style={styles.headerRow}>
              <View style={styles.titleGroup}>
                <Text style={styles.recordTitle}>Conference Check-in Verified</Text>
                <Text style={styles.recordSubtitle}>
                  {`Method: ${eventAttendance.checkInMethod === 'QR_SCAN' ? 'Digital QR Scan' : 'Manual Registry'}`}
                </Text>
              </View>
              <Badge label="CHECKED IN" variant="success" />
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaText}>
                {`Checked in: ${formatConferenceDate(eventAttendance.checkInAt, timeZone)} at ${formatSessionTime(eventAttendance.checkInAt, timeZone)}`}
              </Text>
              {eventAttendance.checkOutAt ? (
                <Text style={styles.metaText}>
                  {`Checked out: ${formatSessionTime(eventAttendance.checkOutAt, timeZone)}`}
                </Text>
              ) : null}
            </View>
          </View>
        ) : (
          <View style={styles.emptyEventBox}>
            <Text style={styles.emptyIcon}>📍</Text>
            <Text style={styles.emptyTitle}>Not Checked In Yet</Text>
            <Text style={styles.emptySubtitle}>
              Please present your digital badge at the registration entrance to complete initial check-in.
            </Text>
          </View>
        )}
      </Card>

      {/* 2. Session Check-ins */}
      <Text style={styles.sectionHeader}>Session Attendance Log</Text>
      {sessionAttendances.length === 0 ? (
        <Card variant="outlined" style={styles.emptySessionCard}>
          <Text style={styles.emptyIcon}>🎟️</Text>
          <Text style={styles.emptyTitle}>No Sessions Scanned</Text>
          <Text style={styles.emptySubtitle}>
            When you enter auditorium sessions and workshops, volunteer scanning records will appear here.
          </Text>
        </Card>
      ) : (
        sessionAttendances.map((sa) => {
          const isPresent = sa.status === 'PRESENT';
          const isLate = sa.status === 'LATE';
          const badgeVariant = isPresent ? 'success' : isLate ? 'warning' : 'neutral';

          return (
            <Card key={sa.id} variant="outlined" style={styles.sessionCard}>
              <View style={styles.headerRow}>
                <View style={styles.titleGroup}>
                  <Text style={styles.sessionTitle}>{sa.sessionTitle}</Text>
                  {sa.roomName ? (
                    <Text style={styles.roomText}>{`Room: ${sa.roomName}`}</Text>
                  ) : null}
                </View>
                <Badge label={sa.status} variant={badgeVariant} />
              </View>

              <View style={styles.sessionMetaRow}>
                <Text style={styles.sessionDateText}>
                  {`Date: ${sa.sessionDate}`}
                </Text>
                {sa.checkInAt ? (
                  <Text style={styles.sessionTimeText}>
                    {`Scanned at ${formatSessionTime(sa.checkInAt, timeZone)}`}
                  </Text>
                ) : null}
              </View>
            </Card>
          );
        })
      )}
    </View>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  container: {
    marginBottom: spacing.xl,
  },
  sectionHeader: {
    ...typography.h3,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
    marginTop: spacing.md,
  },
  recordCard: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
  },
  sessionCard: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    marginBottom: spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  titleGroup: {
    flex: 1,
    marginRight: spacing.sm,
  },
  recordTitle: {
    ...typography.body,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  recordSubtitle: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: 2,
  },
  sessionTitle: {
    ...typography.body,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  roomText: {
    ...typography.caption,
    color: colors.primary,
    marginTop: 2,
  },
  metaRow: {
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  metaText: {
    ...typography.caption,
    color: colors.textMuted,
  },
  sessionMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  sessionDateText: {
    ...typography.caption,
    color: colors.textMuted,
  },
  sessionTimeText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  emptyEventBox: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  emptySessionCard: {
    padding: spacing.lg,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  emptyIcon: {
    fontSize: 28,
    marginBottom: spacing.xs,
  },
  emptyTitle: {
    ...typography.body,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  emptySubtitle: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
