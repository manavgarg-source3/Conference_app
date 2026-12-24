import { AppText as Text } from '../../components/AppText';
import React, { useMemo } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Image,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertTriangle, Calendar, Map, MapPin } from 'lucide-react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { Header, Card, Badge, Button, OfflineBanner } from '../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import { useAuth } from '../../features/auth/AuthContext';
import { useConferenceSchedule } from '../../features/schedule/hooks/useSchedule';
import { useBookmarks } from '../../features/schedule/hooks/useBookmarks';
import {
  formatSessionTimeRange,
  formatConferenceDate,
  getSessionTimingState,
} from '../../features/schedule/utils/timezone';
import { detectScheduleConflicts } from '../../features/schedule/utils/conflict-detector';
import { useSessionSurvey } from '../../features/surveys/hooks/useSurveys';
import type { RootStackParamList } from '../../types/navigation';

interface SessionDetailScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'SessionDetail'>;
  route: RouteProp<RootStackParamList, 'SessionDetail'>;
}

export const SessionDetailScreen: React.FC<SessionDetailScreenProps> = ({
  navigation,
  route,
}) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { conferenceEditionId, sessionId, sessionTitle } = route.params;
  const { memberships } = useAuth();

  const activeMembership = memberships.find(
    (m) => m.conferenceEditionId === conferenceEditionId || m.conference?.id === conferenceEditionId
  );
  const conference = activeMembership?.conference;
  const timeZone = conference?.timezone || 'UTC';

  const { allSessions } = useConferenceSchedule(conferenceEditionId);
  const { data: sessionSurvey } = useSessionSurvey(conferenceEditionId, sessionId);
  const {
    bookmarkedSessionIds,
    isBookmarked,
    toggleBookmark,
  } = useBookmarks(conferenceEditionId);

  const session = allSessions.find((s) => s.id === sessionId);
  const bookmarked = isBookmarked(sessionId);

  const conflictsMap = useMemo(() => {
    return detectScheduleConflicts(allSessions, bookmarkedSessionIds);
  }, [allSessions, bookmarkedSessionIds]);

  const conflict = conflictsMap.get(sessionId);

  if (!session) {
    return (
      <SafeAreaView style={styles.container}>
        <Header
          title={sessionTitle || 'Session'}
          onBack={() => navigation.goBack()}
        />
        <View style={styles.notFoundContainer}>
          <Text style={styles.notFoundTitle}>Session Not Found</Text>
          <Text style={styles.notFoundSubtitle}>
            This session is not available in the current schedule.
          </Text>
          <Button
            title="Return to Schedule"
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
          />
        </View>
      </SafeAreaView>
    );
  }

  const timingState = getSessionTimingState(session.startTime, session.endTime);
  const statusBadgeVariant =
    timingState === 'in_progress'
      ? 'success'
      : timingState === 'completed'
      ? 'neutral'
      : 'primary';

  const statusLabel =
    timingState === 'in_progress'
      ? 'Happening Now'
      : timingState === 'completed'
      ? 'Completed'
      : 'Upcoming';

  const timeRange = formatSessionTimeRange(
    session.startTime,
    session.endTime,
    timeZone || session.timezone
  );

  const formattedDate = session.sessionDate
    ? formatConferenceDate(session.sessionDate, timeZone)
    : '';

  return (
    <SafeAreaView style={styles.container}>
      <OfflineBanner />
      <Header
        title={session.sessionType.replace(/_/g, ' ')}
        subtitle={conference?.name}
        onBack={() => navigation.goBack()}
        rightAction={{
          label: bookmarked ? '★ Bookmarked' : '☆ Bookmark',
          onPress: () => toggleBookmark(session.id),
        }}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Timing and Status Card */}
        <Card variant="elevated" style={styles.timingCard}>
          <View style={styles.statusRow}>
            <Badge label={statusLabel} variant={statusBadgeVariant} />
            <Badge label={session.sessionType.replace(/_/g, ' ')} variant="primary" />
            {session.track?.name ? (
              <Badge label={session.track.name} variant="neutral" />
            ) : null}
          </View>

          <Text style={styles.title}>{session.title}</Text>

          {/* Date & Time */}
          <View style={styles.infoRow}>
            <View style={styles.infoIconBox}>
              <Calendar size={15} color={colors.primaryText} strokeWidth={2} />
            </View>
            <View>
              <Text style={styles.infoPrimary}>
                {formattedDate} • {timeRange}
              </Text>
              <Text style={styles.infoSecondary}>
                Timezone: {timeZone || session.timezone}
              </Text>
            </View>
          </View>

          {/* Room & Venue */}
          {session.room?.name ? (
            <View style={styles.roomLocationRow}>
              <View style={styles.infoRowLeft}>
                <View style={styles.infoIconBox}>
                  <MapPin size={15} color={colors.primaryText} strokeWidth={2} />
                </View>
                <View>
                  <Text style={styles.infoPrimary}>
                    {session.room.name}
                    {session.room.roomCode ? ` (${session.room.roomCode})` : ''}
                  </Text>
                  {session.room.venueName ? (
                    <Text style={styles.infoSecondary}>{session.room.venueName}</Text>
                  ) : null}
                </View>
              </View>
              <TouchableOpacity
                style={styles.viewOnMapBtn}
                onPress={() => {
                  const r = session.room!;
                  const lat = Number(r.latitude || r.building?.latitude || r.venue?.latitude || 28.6139);
                  const lng = Number(r.longitude || r.building?.longitude || r.venue?.longitude || 77.209);
                  navigation.navigate('ConferenceMap', {
                    conferenceEditionId,
                    focusLocation: {
                      latitude: lat,
                      longitude: lng,
                      title: r.name,
                      subtitle: `${r.venueName || 'Campus'} · ${r.roomCode || ''}`,
                      category: 'room',
                      floorPlanUrl: r.floor?.floorPlanUrl || r.building?.floorPlanUrl || null,
                      indoorX: r.indoorX != null ? Number(r.indoorX) : null,
                      indoorY: r.indoorY != null ? Number(r.indoorY) : null,
                    },
                  });
                }}
                accessibilityRole="button"
                accessibilityLabel="View session room on campus map"
              >
                <View style={styles.viewOnMapInner}>
                  <Map size={12} color={colors.primaryText} strokeWidth={2.1} />
                  <Text style={styles.viewOnMapText}>View on Map</Text>
                </View>
              </TouchableOpacity>
            </View>
          ) : null}
        </Card>

        {/* Schedule Conflict Warning */}
        {conflict ? (
          <View style={styles.conflictCard}>
            <View style={styles.conflictIconBox}>
              <AlertTriangle size={17} color={colors.warningText} strokeWidth={2} />
            </View>
            <View style={styles.conflictContent}>
              <Text style={styles.conflictTitle}>
                Schedule Overlap Detected
              </Text>
              <Text style={styles.conflictDesc}>
                This session overlaps with your bookmarked session:{' '}
                <Text style={styles.conflictSessionTitle}>
                  {conflict.conflictingTitles.join(', ')}
                </Text>
                . Please plan your attendance accordingly.
              </Text>
            </View>
          </View>
        ) : null}

        {/* Action Button */}
        <Button
          title={bookmarked ? '★ Remove from My Schedule' : '☆ Add to My Schedule'}
          variant={bookmarked ? 'secondary' : 'primary'}
          onPress={() => toggleBookmark(session.id)}
          style={styles.bookmarkActionBtn}
        />

        {/* Session Feedback Button if feedback survey exists */}
        {sessionSurvey ? (
          <Button
            title={sessionSurvey.isCompleted ? '✓ Session Feedback Submitted' : 'Provide Session Feedback'}
            variant={sessionSurvey.isCompleted ? 'outline' : 'primary'}
            onPress={() =>
              navigation.navigate('SurveyDetail', {
                conferenceEditionId,
                surveyId: sessionSurvey.id,
                surveyTitle: sessionSurvey.title,
              })
            }
            style={styles.sessionFeedbackBtn}
          />
        ) : null}

        {/* Description / Abstract */}
        <Card style={styles.sectionCard}>
          <Text style={styles.sectionHeader}>About This Session</Text>
          <Text style={styles.descriptionText}>
            {session.description ||
              session.shortDescription ||
              'No detailed description available for this session.'}
          </Text>
        </Card>

        {/* Speakers Section */}
        {session.speakers.length > 0 ? (
          <Card style={styles.sectionCard}>
            <Text style={styles.sectionHeader}>
              Speakers ({session.speakers.length})
            </Text>
            {session.speakers.map((speaker, index) => (
              <View
                key={speaker.id || index}
                style={[
                  styles.speakerItem,
                  index > 0 && styles.speakerItemDivider,
                ]}
              >
                {speaker.photoUrl ? (
                  <Image
                    source={{ uri: speaker.photoUrl }}
                    style={styles.speakerAvatar}
                  />
                ) : (
                  <View style={styles.speakerAvatarPlaceholder}>
                    <Text style={styles.speakerAvatarInitial}>
                      {speaker.name ? speaker.name.charAt(0).toUpperCase() : 'S'}
                    </Text>
                  </View>
                )}

                <View style={styles.speakerInfo}>
                  <View style={styles.speakerNameRow}>
                    <Text style={styles.speakerName}>{speaker.name}</Text>
                    {speaker.isModerator ? (
                      <Badge label="Moderator" variant="primary" />
                    ) : null}
                  </View>
                  <Text style={styles.speakerRole}>
                    {speaker.role.replace(/_/g, ' ')}
                  </Text>
                  {speaker.affiliation ? (
                    <Text style={styles.speakerAffiliation}>
                      {speaker.affiliation}
                    </Text>
                  ) : null}
                </View>
              </View>
            ))}
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scrollContent: {
      padding: spacing.md,
      paddingBottom: spacing.huge,
    },
    timingCard: {
      padding: spacing.lg,
      marginBottom: spacing.md,
    },
    statusRow: {
      flexDirection: 'row',
      gap: spacing.xs,
      marginBottom: spacing.sm,
      flexWrap: 'wrap',
    },
    title: {
      ...typography.h2,
      color: colors.textPrimary,
      marginBottom: spacing.md,
    },
    infoRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginBottom: spacing.sm,
    },
    roomLocationRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.sm,
    },
    infoRowLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
    },
    viewOnMapBtn: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      backgroundColor: colors.primaryLight,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: colors.borderFocus,
    },
    viewOnMapInner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    viewOnMapText: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.primaryText,
      fontSize: 11.5,
    },
    infoIconBox: {
      width: 30,
      height: 30,
      borderRadius: borderRadius.sm,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.sm + 2,
      marginTop: 1,
    },
    infoPrimary: {
      ...typography.bodyPrimary,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    infoSecondary: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: 1,
    },
    conflictCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      backgroundColor: colors.warningLight,
      borderLeftWidth: 4,
      borderLeftColor: colors.warning,
      padding: spacing.md,
      borderRadius: borderRadius.md,
      marginBottom: spacing.md,
    },
    conflictIconBox: {
      marginRight: spacing.sm,
      marginTop: 2,
    },
    conflictContent: {
      flex: 1,
    },
    conflictTitle: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.warningText,
      marginBottom: 2,
    },
    conflictDesc: {
      ...typography.caption,
      fontSize: 12,
      color: colors.warningText,
      lineHeight: 16,
    },
    conflictSessionTitle: {
      fontWeight: '700',
    },
    bookmarkActionBtn: {
      marginBottom: spacing.md,
    },
    sessionFeedbackBtn: {
      marginBottom: spacing.md,
    },
    sectionCard: {
      padding: spacing.lg,
      marginBottom: spacing.md,
    },
    sectionHeader: {
      ...typography.eyebrow,
      marginBottom: spacing.md,
    },
    descriptionText: {
      ...typography.bodyPrimary,
      lineHeight: 22,
      color: colors.textPrimary,
    },
    speakerItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: spacing.xs,
    },
    speakerItemDivider: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: spacing.sm,
      marginTop: spacing.xs,
    },
    speakerAvatar: {
      width: 44,
      height: 44,
      borderRadius: borderRadius.full,
      marginRight: spacing.md,
    },
    speakerAvatarPlaceholder: {
      width: 44,
      height: 44,
      borderRadius: borderRadius.full,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
    },
    speakerAvatarInitial: {
      fontSize: 18,
      fontWeight: '700',
      color: colors.primaryText,
    },
    speakerInfo: {
      flex: 1,
    },
    speakerNameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      marginBottom: 2,
    },
    speakerName: {
      ...typography.bodyPrimary,
      fontWeight: '700',
    },
    speakerRole: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    speakerAffiliation: {
      ...typography.caption,
      color: colors.textMuted,
    },
    notFoundContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
    },
    notFoundTitle: {
      ...typography.h2,
      marginBottom: spacing.xs,
    },
    notFoundSubtitle: {
      ...typography.subtitle,
      textAlign: 'center',
      marginBottom: spacing.xl,
    },
    backBtn: {
      minWidth: 180,
    },
  });
