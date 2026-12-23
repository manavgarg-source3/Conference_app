import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AppText as Text,
  Badge,
  Button,
  Card,
  Header,
  Input,
  KeyboardAwareModalView,
  StaffAccessGuard,
} from '../../components';
import { adminProgrammeApi } from '../../api/admin-programme.api';
import { useAuth } from '../../features/auth/AuthContext';
import { useStaffPermissions } from '../../features/auth/PermissionContext';
import {
  formatProgrammeDate,
  formatProgrammeDateTime,
  formatProgrammeTimeRange,
  localDateTimeToIso,
} from '../../features/programme/programme-time';
import {
  extractProgrammeApiError,
  getPublishJobBadgeInfo,
  getSessionStatusBadgeVariant,
  getSessionTypeBadgeVariant,
  SESSION_STATUS_LABELS,
  SESSION_TYPE_LABELS,
  SPEAKER_SESSION_ROLE_LABELS,
} from '../../features/programme/programme-ui';
import { STAFF_ROUTE_REQUIRED_PERMISSIONS } from '../../navigation/staff-navigation';
import {
  borderRadius,
  spacing,
  useAppTheme,
  type ThemeColors,
  type ThemeTypography,
} from '../../theme';
import type { RootStackParamList } from '../../types/navigation';
import type { SessionStatus } from '../../types/programme';

type RouteProps = RouteProp<RootStackParamList, 'StaffProgrammeSessionDetail'>;
type NavProp = NativeStackNavigationProp<RootStackParamList>;

const DetailRow: React.FC<{
  label: string;
  value: string;
  styles: ReturnType<typeof createStyles>;
}> = ({ label, value, styles }) => (
  <View style={styles.detailRow}>
    <Text style={styles.detailLabel}>{label}</Text>
    <Text style={styles.detailValue}>{value || '—'}</Text>
  </View>
);

const StaffProgrammeSessionDetailContent: React.FC<{
  conferenceEditionId: string;
  sessionId: string;
}> = ({ conferenceEditionId, sessionId }) => {
  const navigation = useNavigation<NavProp>();
  const queryClient = useQueryClient();
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { hasAnyPermission, hasPermission, refreshPermissions } = useStaffPermissions();

  // Strict permission separation:
  // `programme.session.update` must NOT unlock publishing controls (`programme.session.publish`).
  const canEdit = hasAnyPermission(['programme.session.update', 'programme.manage']);
  const canAssignSpeakers = hasAnyPermission(['programme.speaker.assign', 'programme.manage']);
  const canPublish = hasAnyPermission(['programme.session.publish', 'programme.manage']);
  const canMarkScheduled = hasAnyPermission([
    'programme.session.update',
    'programme.session.publish',
    'programme.manage',
  ]);
  const canFullManage = hasPermission('programme.manage');
  const canViewSpeakerDetail = hasAnyPermission(['speaker.read', 'speaker.manage']);

  const [lifecycleModal, setLifecycleModal] = useState<{
    mode: 'transition' | 'publishNow' | 'unpublish' | 'cancelSchedule';
    targetStatus?: SessionStatus;
    title: string;
    description: string;
  } | null>(null);
  const [reason, setReason] = useState('');

  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('');
  const [scheduleError, setScheduleError] = useState<string | null>(null);

  const [actionBannerError, setActionBannerError] = useState<string | null>(null);
  const handledForbiddenRef = useRef(false);

  const sessionQuery = useQuery({
    queryKey: ['staff-programme-session', conferenceEditionId, sessionId],
    queryFn: () => adminProgrammeApi.getSession(conferenceEditionId, sessionId),
    enabled: Boolean(conferenceEditionId && sessionId),
    retry: false,
  });

  const historyQuery = useQuery({
    queryKey: ['staff-programme-history', conferenceEditionId, sessionId],
    queryFn: () => adminProgrammeApi.getPublishingHistory(conferenceEditionId, sessionId),
    enabled: Boolean(conferenceEditionId && sessionId),
    retry: false,
  });

  useEffect(() => {
    const err = sessionQuery.error as { response?: { status?: number } } | null;
    if (err?.response?.status === 403 && !handledForbiddenRef.current) {
      handledForbiddenRef.current = true;
      void refreshPermissions();
    } else if (!sessionQuery.error) {
      handledForbiddenRef.current = false;
    }
  }, [sessionQuery.error, refreshPermissions]);

  const invalidateProgrammeCaches = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ['staff-programme-session', conferenceEditionId, sessionId],
      }),
      queryClient.invalidateQueries({
        queryKey: ['staff-programme-history', conferenceEditionId, sessionId],
      }),
      queryClient.invalidateQueries({
        queryKey: ['staff-programme-sessions', conferenceEditionId],
      }),
      queryClient.invalidateQueries({
        queryKey: ['staff-programme-schedule', conferenceEditionId],
      }),
      queryClient.invalidateQueries({
        queryKey: ['staff-programme-overview', conferenceEditionId],
      }),
    ]);
  };

  const lifecycleMutation = useMutation({
    mutationFn: async () => {
      if (!lifecycleModal) return null;
      if (lifecycleModal.mode === 'publishNow') {
        return adminProgrammeApi.publishNow(conferenceEditionId, sessionId);
      }
      if (lifecycleModal.mode === 'unpublish') {
        return adminProgrammeApi.unpublishSession(
          conferenceEditionId,
          sessionId,
          reason.trim() || undefined
        );
      }
      if (lifecycleModal.mode === 'cancelSchedule') {
        return adminProgrammeApi.cancelScheduledPublish(conferenceEditionId, sessionId);
      }
      if (lifecycleModal.targetStatus) {
        return adminProgrammeApi.transitionStatus(
          conferenceEditionId,
          sessionId,
          lifecycleModal.targetStatus,
          reason.trim() || undefined
        );
      }
      return null;
    },
    onSuccess: async () => {
      setLifecycleModal(null);
      setReason('');
      setActionBannerError(null);
      await invalidateProgrammeCaches();
    },
    onError: (err) => {
      setLifecycleModal(null);
      const parsed = extractProgrammeApiError(err, 'Session lifecycle operation failed.');
      if (parsed.status === 403) void refreshPermissions();
      setActionBannerError(parsed.message);
      Alert.alert('Operation Failed', parsed.message);
    },
  });

  const schedulePublishMutation = useMutation({
    mutationFn: (scheduledPublishAtIso: string) =>
      adminProgrammeApi.schedulePublish(conferenceEditionId, sessionId, scheduledPublishAtIso),
    onSuccess: async () => {
      setScheduleModalOpen(false);
      setScheduleError(null);
      setActionBannerError(null);
      await invalidateProgrammeCaches();
    },
    onError: (err) => {
      const parsed = extractProgrammeApiError(err, 'Could not schedule publish.');
      if (parsed.status === 403) void refreshPermissions();
      setScheduleError(parsed.message);
    },
  });

  const handleConfirmSchedulePublish = () => {
    if (!sessionQuery.data) return;
    const d = scheduleDate.trim();
    const t = scheduleTime.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !/^([01]\d|2[0-3]):([0-5]\d)$/.test(t)) {
      setScheduleError('Use YYYY-MM-DD for date and 24-hour HH:MM for time.');
      return;
    }
    try {
      const iso = localDateTimeToIso(`${d}T${t}`, sessionQuery.data.timezone || 'UTC');
      setScheduleError(null);
      schedulePublishMutation.mutate(iso);
    } catch (err) {
      setScheduleError(err instanceof Error ? err.message : 'Invalid schedule date/time.');
    }
  };

  const session = sessionQuery.data;
  const parsedError = sessionQuery.error
    ? extractProgrammeApiError(sessionQuery.error, 'Could not load session details.')
    : null;
  const publishJobBadge = getPublishJobBadgeInfo(session?.publishJobStatus);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <Header
        title="Session Details"
        subtitle={session ? SESSION_STATUS_LABELS[session.status] : 'Programme session'}
        onBack={() => navigation.goBack()}
      />

      {sessionQuery.isLoading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.stateMessage}>Loading session...</Text>
        </View>
      ) : parsedError || !session ? (
        <View style={styles.centerState}>
          <Card style={styles.stateCard}>
            <Text style={styles.errorTitle}>
              {parsedError?.status === 403 ? 'Access Denied' : 'Session Unavailable'}
            </Text>
            <Text style={styles.stateMessage}>
              {parsedError?.message ?? 'Session could not be found.'}
            </Text>
            <Button title="Retry" onPress={() => void sessionQuery.refetch()} />
          </Card>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={sessionQuery.isRefetching}
              onRefresh={() => {
                void sessionQuery.refetch();
                void historyQuery.refetch();
              }}
              tintColor={colors.primary}
            />
          }
        >
          {Boolean(actionBannerError) && (
            <Card style={styles.bannerErrorCard}>
              <Text style={styles.bannerErrorText} testID="session-detail-action-error">
                {actionBannerError}
              </Text>
            </Card>
          )}

          <Card style={styles.sectionCard}>
            <View style={styles.badgeRow}>
              <Badge
                label={SESSION_STATUS_LABELS[session.status]}
                variant={getSessionStatusBadgeVariant(session.status)}
              />
              <Badge
                label={SESSION_TYPE_LABELS[session.sessionType]}
                variant={getSessionTypeBadgeVariant(session.sessionType)}
              />
              {publishJobBadge && (
                <Badge label={publishJobBadge.label} variant={publishJobBadge.variant} />
              )}
              {session.track && <Badge label={session.track.name} variant="neutral" />}
            </View>

            <Text style={styles.heroTitle}>{session.title}</Text>
            {Boolean(session.shortDescription) && (
              <Text style={styles.heroSubtitle}>{session.shortDescription}</Text>
            )}

            {session.scheduledPublishAt && session.publishJobStatus === 'PENDING' && (
              <Text style={styles.scheduleBanner}>
                Scheduled auto-publish:{' '}
                {formatProgrammeDateTime(session.scheduledPublishAt, session.timezone)} (
                {session.timezone})
              </Text>
            )}

            {Boolean(session.publishError) && (
              <Text style={styles.publishErrorBanner}>
                Last publish error: {session.publishError}
              </Text>
            )}
          </Card>

          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Actions & Lifecycle</Text>
            <View style={styles.actionStack}>
              {canEdit && (
                <Button
                  title="Edit Session Details"
                  variant="outline"
                  onPress={() =>
                    navigation.navigate('StaffProgrammeSessionForm', {
                      conferenceEditionId,
                      mode: 'edit',
                      sessionId: session.id,
                    })
                  }
                  testID="session-detail-edit-btn"
                />
              )}

              {canAssignSpeakers && (
                <Button
                  title={`Manage Speakers (${session.speakers.length})`}
                  variant="outline"
                  onPress={() =>
                    navigation.navigate('StaffProgrammeSpeakerAssign', {
                      conferenceEditionId,
                      sessionId: session.id,
                    })
                  }
                  testID="session-detail-manage-speakers-btn"
                />
              )}

              {/* Scheduling transitions (permitted to update/publish/manage) */}
              {session.status === 'DRAFT' && canMarkScheduled && (
                <Button
                  title="Mark as Scheduled"
                  variant="secondary"
                  onPress={() => {
                    setReason('');
                    setLifecycleModal({
                      mode: 'transition',
                      targetStatus: 'SCHEDULED',
                      title: 'Mark Session Scheduled',
                      description:
                        'Moves this session from DRAFT to SCHEDULED (requires start/end time and validates room/speaker conflicts).',
                    });
                  }}
                  testID="session-detail-mark-scheduled-btn"
                />
              )}

              {/* Publishing actions STRICTLY require programme.session.publish or programme.manage */}
              {canPublish &&
                (session.status === 'DRAFT' || session.status === 'SCHEDULED') && (
                  <>
                    <Button
                      title="Publish Session Now"
                      onPress={() => {
                        setReason('');
                        setLifecycleModal({
                          mode: 'publishNow',
                          title: 'Publish Session Live',
                          description:
                            'Makes this session live to participants. Requires valid dates, times, room/track, and confirmed speakers if assigned.',
                        });
                      }}
                      testID="session-detail-publish-btn"
                    />
                    <Button
                      title={
                        session.publishJobStatus === 'PENDING'
                          ? 'Reschedule Auto-Publish'
                          : 'Schedule Auto-Publish'
                      }
                      variant="outline"
                      onPress={() => {
                        setScheduleDate(session.sessionDate ?? '');
                        setScheduleTime('09:00');
                        setScheduleError(null);
                        setScheduleModalOpen(true);
                      }}
                      testID="session-detail-schedule-publish-btn"
                    />
                    {session.publishJobStatus === 'PENDING' && (
                      <Button
                        title="Cancel Scheduled Publish"
                        variant="outline"
                        onPress={() => {
                          setLifecycleModal({
                            mode: 'cancelSchedule',
                            title: 'Cancel Scheduled Auto-Publish',
                            description:
                              'Cancels the pending scheduled publish job for this session.',
                          });
                        }}
                        testID="session-detail-cancel-schedule-btn"
                      />
                    )}
                  </>
                )}

              {canPublish && session.status === 'PUBLISHED' && (
                <Button
                  title="Unpublish Session"
                  variant="secondary"
                  onPress={() => {
                    setReason('');
                    setLifecycleModal({
                      mode: 'unpublish',
                      title: 'Unpublish Session',
                      description:
                        'Removes this session from live participant schedules and moves it back to SCHEDULED.',
                    });
                  }}
                  testID="session-detail-unpublish-btn"
                />
              )}

              {canFullManage && session.status === 'PUBLISHED' && (
                <Button
                  title="Mark Completed"
                  variant="outline"
                  onPress={() => {
                    setReason('');
                    setLifecycleModal({
                      mode: 'transition',
                      targetStatus: 'COMPLETED',
                      title: 'Mark Session Completed',
                      description: 'Marks this published session as COMPLETED.',
                    });
                  }}
                  testID="session-detail-complete-btn"
                />
              )}

              {canFullManage &&
                (session.status === 'SCHEDULED' || session.status === 'CANCELLED') && (
                  <Button
                    title={session.status === 'CANCELLED' ? 'Reopen as Draft' : 'Revert to Draft'}
                    variant="outline"
                    onPress={() => {
                      setReason('');
                      setLifecycleModal({
                        mode: 'transition',
                        targetStatus: 'DRAFT',
                        title: 'Revert Session to Draft',
                        description: 'Moves the session back into DRAFT status.',
                      });
                    }}
                    testID="session-detail-revert-draft-btn"
                  />
                )}

              {canFullManage &&
                (session.status === 'DRAFT' ||
                  session.status === 'SCHEDULED' ||
                  session.status === 'PUBLISHED') && (
                  <Button
                    title="Cancel Session"
                    variant="danger"
                    onPress={() => {
                      setReason('');
                      setLifecycleModal({
                        mode: 'transition',
                        targetStatus: 'CANCELLED',
                        title: 'Cancel Session',
                        description:
                          'Marks this session as CANCELLED and cancels pending session reminders.',
                      });
                    }}
                    testID="session-detail-cancel-btn"
                  />
                )}
            </View>
          </Card>

          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Schedule & Location</Text>
            <DetailRow
              label="Date"
              value={formatProgrammeDate(session.sessionDate, session.timezone)}
              styles={styles}
            />
            <DetailRow
              label="Time Window"
              value={formatProgrammeTimeRange(
                session.startTime,
                session.endTime,
                session.timezone
              )}
              styles={styles}
            />
            <DetailRow label="Timezone" value={session.timezone} styles={styles} />
            <DetailRow label="Track" value={session.track?.name ?? 'Unassigned'} styles={styles} />
            <DetailRow
              label="Venue"
              value={session.room?.venue?.name ?? session.room?.venueName ?? 'TBA'}
              styles={styles}
            />
            <DetailRow
              label="Room"
              value={
                session.room
                  ? `${session.room.name} (${session.room.roomCode})`
                  : 'Unassigned'
              }
              styles={styles}
            />
            {session.room?.building && (
              <DetailRow label="Building" value={session.room.building.name} styles={styles} />
            )}
            {session.room?.floor && (
              <DetailRow label="Floor" value={session.room.floor.name} styles={styles} />
            )}
            <DetailRow
              label="Room Capacity"
              value={
                session.room?.capacity !== null && session.room?.capacity !== undefined
                  ? `${session.room.capacity} seats`
                  : 'Not specified'
              }
              styles={styles}
            />
            <DetailRow label="Display Order" value={String(session.displayOrder)} styles={styles} />
            {session.publishedAt && (
              <DetailRow
                label="Published At"
                value={formatProgrammeDateTime(session.publishedAt, session.timezone)}
                styles={styles}
              />
            )}
          </Card>

          {Boolean(session.description) && (
            <Card style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Description</Text>
              <Text style={styles.bodyText}>{session.description}</Text>
            </Card>
          )}

          <Card style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>
                Assigned Speakers ({session.speakers.length})
              </Text>
              {canAssignSpeakers && (
                <TouchableOpacity
                  onPress={() =>
                    navigation.navigate('StaffProgrammeSpeakerAssign', {
                      conferenceEditionId,
                      sessionId: session.id,
                    })
                  }
                >
                  <Text style={styles.linkText}>Edit Assignments</Text>
                </TouchableOpacity>
              )}
            </View>

            {session.speakers.length === 0 ? (
              <Text style={styles.mutedText}>No speakers are assigned to this session yet.</Text>
            ) : (
              session.speakers.map((sp) => (
                <TouchableOpacity
                  key={sp.assignmentId}
                  disabled={!canViewSpeakerDetail}
                  onPress={() =>
                    navigation.navigate('StaffSpeakerDetail', {
                      conferenceEditionId,
                      speakerId: sp.speakerProfileId,
                    })
                  }
                  style={styles.speakerRow}
                  testID={`session-speaker-item-${sp.speakerProfileId}`}
                >
                  <View style={styles.flexOne}>
                    <View style={styles.speakerNameRow}>
                      <Text style={styles.speakerName}>{sp.name}</Text>
                      <Badge
                        label={SPEAKER_SESSION_ROLE_LABELS[sp.role]}
                        variant="primary"
                      />
                      {sp.isModerator && <Badge label="Moderator" variant="warning" />}
                    </View>
                    {(sp.designation || sp.affiliation) && (
                      <Text style={styles.mutedText}>
                        {[sp.designation, sp.affiliation].filter(Boolean).join(' • ')}
                      </Text>
                    )}
                    <Text style={styles.speakerStatusMeta}>
                      Speaker Status: {sp.speakerStatus}
                      {canViewSpeakerDetail ? ' • Tap to view speaker profile' : ''}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </Card>

          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Publishing & Lifecycle History</Text>
            {historyQuery.isLoading ? (
              <Text style={styles.mutedText}>Loading audit history...</Text>
            ) : (historyQuery.data ?? []).length === 0 ? (
              <Text style={styles.mutedText}>No publishing events recorded yet.</Text>
            ) : (
              (historyQuery.data ?? []).map((entry) => (
                <View key={entry.id} style={styles.auditItem}>
                  <Text style={styles.auditAction}>{entry.action}</Text>
                  <Text style={styles.auditMeta}>
                    {entry.actor ? `${entry.actor.name} (${entry.actor.email})` : 'System'} •{' '}
                    {formatProgrammeDateTime(entry.createdAt, session.timezone)}
                  </Text>
                </View>
              ))
            )}
          </Card>
        </ScrollView>
      )}

      <Modal visible={Boolean(lifecycleModal)} transparent animationType="fade">
        <KeyboardAwareModalView style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={styles.modalTitle}>{lifecycleModal?.title}</Text>
            <Text style={styles.modalDesc}>{lifecycleModal?.description}</Text>
            {lifecycleModal?.mode !== 'cancelSchedule' && (
              <Input
                label="Note / Reason (Optional)"
                value={reason}
                onChangeText={setReason}
                placeholder="Reason for audit history"
                multiline
                testID="lifecycle-reason-input"
              />
            )}
            <View style={styles.modalButtons}>
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => setLifecycleModal(null)}
                style={styles.flexOne}
              />
              <Button
                title="Confirm"
                isLoading={lifecycleMutation.isPending}
                onPress={() => lifecycleMutation.mutate()}
                style={styles.flexOne}
                testID="lifecycle-confirm-btn"
              />
            </View>
          </Card>
        </KeyboardAwareModalView>
      </Modal>

      <Modal visible={scheduleModalOpen} transparent animationType="fade">
        <KeyboardAwareModalView style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={styles.modalTitle}>Schedule Auto-Publish</Text>
            <Text style={styles.modalDesc}>
              Uses conference timezone: {session?.timezone ?? 'UTC'}
            </Text>
            <Input
              label="Publish Date * (YYYY-MM-DD)"
              value={scheduleDate}
              onChangeText={setScheduleDate}
              placeholder="2027-01-10"
              testID="schedule-publish-date-input"
            />
            <Input
              label="Publish Time * (24h HH:MM)"
              value={scheduleTime}
              onChangeText={setScheduleTime}
              placeholder="09:00"
              testID="schedule-publish-time-input"
            />
            {Boolean(scheduleError) && (
              <Text style={styles.bannerErrorText}>{scheduleError}</Text>
            )}
            <View style={styles.modalButtons}>
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => setScheduleModalOpen(false)}
                style={styles.flexOne}
              />
              <Button
                title="Schedule"
                isLoading={schedulePublishMutation.isPending}
                onPress={handleConfirmSchedulePublish}
                style={styles.flexOne}
                testID="schedule-publish-confirm-btn"
              />
            </View>
          </Card>
        </KeyboardAwareModalView>
      </Modal>
    </SafeAreaView>
  );
};

export const StaffProgrammeSessionDetailScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<RouteProps>();
  const { selectedMembership } = useAuth();
  const conferenceEditionId =
    route.params?.conferenceEditionId ?? selectedMembership?.conferenceEditionId ?? '';
  const sessionId = route.params?.sessionId ?? '';

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.StaffProgrammeSessionDetail}
      screenTitle="Session Details"
      onGoBack={() => navigation.goBack()}
    >
      <StaffProgrammeSessionDetailContent
        conferenceEditionId={conferenceEditionId}
        sessionId={sessionId}
      />
    </StaffAccessGuard>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    flexOne: {
      flex: 1,
    },
    scrollContent: {
      padding: spacing.md,
      gap: spacing.md,
      paddingBottom: spacing.xxl,
    },
    sectionCard: {
      padding: spacing.md,
      gap: spacing.xs,
    },
    sectionTitle: {
      ...typography.h3,
      color: colors.textPrimary,
      marginBottom: 4,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    linkText: {
      ...typography.caption,
      color: colors.primary,
      fontWeight: '700',
    },
    badgeRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginBottom: 4,
    },
    heroTitle: {
      ...typography.h2,
      color: colors.textPrimary,
    },
    heroSubtitle: {
      ...typography.bodySmall,
      color: colors.textSecondary,
    },
    scheduleBanner: {
      ...typography.caption,
      color: colors.primary,
      fontWeight: '600',
      marginTop: 4,
    },
    publishErrorBanner: {
      ...typography.caption,
      color: colors.errorText,
      fontWeight: '600',
      marginTop: 4,
    },
    bannerErrorCard: {
      padding: spacing.md,
      backgroundColor: colors.errorLight,
      borderColor: colors.error,
    },
    bannerErrorText: {
      ...typography.bodySmall,
      color: colors.errorText,
      fontWeight: '600',
    },
    actionStack: {
      gap: spacing.sm,
    },
    detailRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: spacing.xs,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: spacing.sm,
    },
    detailLabel: {
      ...typography.bodySmall,
      color: colors.textSecondary,
    },
    detailValue: {
      ...typography.bodySmall,
      color: colors.textPrimary,
      fontWeight: '600',
      flexShrink: 1,
      textAlign: 'right',
    },
    bodyText: {
      ...typography.bodySmall,
      color: colors.textPrimary,
      lineHeight: 20,
    },
    mutedText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    speakerRow: {
      paddingVertical: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    speakerNameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
    },
    speakerName: {
      ...typography.bodySmall,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    speakerStatusMeta: {
      ...typography.caption,
      color: colors.primary,
      marginTop: 2,
    },
    auditItem: {
      paddingVertical: spacing.xs,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    auditAction: {
      ...typography.bodySmall,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    auditMeta: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    centerState: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.lg,
    },
    stateCard: {
      padding: spacing.lg,
      alignItems: 'center',
      width: '100%',
      gap: spacing.sm,
    },
    errorTitle: {
      ...typography.h3,
      color: colors.errorText,
    },
    stateMessage: {
      ...typography.bodySmall,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(15, 23, 42, 0.55)',
      justifyContent: 'center',
      padding: spacing.md,
    },
    modalCard: {
      padding: spacing.lg,
      gap: spacing.sm,
    },
    modalTitle: {
      ...typography.h3,
      color: colors.textPrimary,
    },
    modalDesc: {
      ...typography.bodySmall,
      color: colors.textSecondary,
    },
    modalButtons: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
  });
