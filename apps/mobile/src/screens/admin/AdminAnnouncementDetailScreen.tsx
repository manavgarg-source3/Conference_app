import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { adminAnnouncementsApi } from '../../api/admin-announcements.api';
import { Header, Card, Badge, Button, KeyboardAwareModalView, StaffAccessGuard } from '../../components';
import { PriorityBadge } from '../../features/announcements/components';
import { useAuth } from '../../features/auth/AuthContext';
import { useStaffPermissions } from '../../features/auth/PermissionContext';
import { STAFF_ROUTE_REQUIRED_PERMISSIONS } from '../../navigation/staff-navigation';
import {
  isoToLocalDateTime,
  localDateTimeToIso,
} from '../../features/programme/programme-time';
import {
  spacing,
  borderRadius,
  useAppTheme,
  type ThemeColors,
  type ThemeTypography,
} from '../../theme';
import type { AnnouncementAudience, AnnouncementStatus } from '../../types/announcement';
import type { RootStackParamList } from '../../types/navigation';

const AUDIENCE_LABELS: Record<AnnouncementAudience, string> = {
  ALL_MEMBERS: 'All members',
  PARTICIPANTS: 'Participants',
  SPEAKERS: 'Speakers',
  VOLUNTEERS: 'Volunteers',
  ORGANIZERS: 'Organizers & Administrators',
  TRACK_SPECIFIC: 'Track-specific',
};

const STATUS_VARIANTS: Record<
  AnnouncementStatus,
  'neutral' | 'warning' | 'success' | 'primary' | 'error'
> = {
  DRAFT: 'neutral',
  SCHEDULED: 'warning',
  PUBLISHED: 'success',
  ARCHIVED: 'primary',
  CANCELLED: 'error',
};

function formatDateTime(value: string | null | undefined, timezone: string): string {
  if (!value) return '—';
  try {
    return new Intl.DateTimeFormat(undefined, {
      timeZone: timezone || 'UTC',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value));
  } catch {
    return new Date(value).toLocaleString();
  }
}

interface AdminAnnouncementDetailScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'AdminAnnouncementDetail'>;
  route: RouteProp<RootStackParamList, 'AdminAnnouncementDetail'>;
}

export const AdminAnnouncementDetailScreen: React.FC<
  AdminAnnouncementDetailScreenProps
> = ({ navigation, route }) => {
  const { conferenceEditionId } = route.params;
  const { selectedMembership } = useAuth();

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminAnnouncementDetail}
      screenTitle="Announcement Details"
      onGoBack={() => navigation.goBack()}
      onSwitchToParticipant={() => {
        if (selectedMembership) {
          navigation.navigate('ConferenceDashboard', {
            membershipId: selectedMembership.id,
            conferenceEditionId: selectedMembership.conferenceEditionId,
          });
        }
      }}
    >
      <AdminAnnouncementDetailContent navigation={navigation} route={route} />
    </StaffAccessGuard>
  );
};

const AdminAnnouncementDetailContent: React.FC<
  AdminAnnouncementDetailScreenProps
> = ({ navigation, route }) => {
  const { colors, typography, isDark } = useAppTheme();
  const styles = createStyles(colors, typography, isDark);
  const { conferenceEditionId, announcementId } = route.params;
  const queryClient = useQueryClient();
  const { memberships } = useAuth();
  const { hasPermission, refreshPermissions } = useStaffPermissions();

  const canRead =
    hasPermission('announcement.admin.read') || hasPermission('announcement.manage');
  const canUpdate =
    hasPermission('announcement.update') || hasPermission('announcement.manage');
  const canPublish =
    hasPermission('announcement.publish') || hasPermission('announcement.manage');
  const canSchedule =
    hasPermission('announcement.schedule') || hasPermission('announcement.manage');
  const canArchive =
    hasPermission('announcement.archive') || hasPermission('announcement.manage');
  const canAnalytics =
    hasPermission('announcement.analytics.read') || hasPermission('announcement.manage');

  const timezone =
    memberships.find((m) => m.conferenceEditionId === conferenceEditionId)?.conference
      ?.timezone || 'UTC';

  const [actionError, setActionError] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const [scheduleModalVisible, setScheduleModalVisible] = useState(false);
  const [scheduleLocalInput, setScheduleLocalInput] = useState('');
  const [scheduleError, setScheduleError] = useState<string | null>(null);

  const mutatingRef = useRef(false);
  const contextRef = useRef({ conferenceEditionId, announcementId });

  useEffect(() => {
    contextRef.current = { conferenceEditionId, announcementId };
    mutatingRef.current = false;
    setActionError(null);
    setScheduleModalVisible(false);
    setScheduleError(null);
    setIsMutating(false);
  }, [conferenceEditionId, announcementId]);

  const detailQuery = useQuery({
    queryKey: ['admin', 'announcements', conferenceEditionId, 'detail', announcementId],
    queryFn: () => adminAnnouncementsApi.get(conferenceEditionId, announcementId),
    enabled: Boolean(conferenceEditionId && announcementId && canRead),
  });

  const announcement = detailQuery.data;
  const analyticsEnabled = Boolean(
    conferenceEditionId &&
      announcementId &&
      canAnalytics &&
      announcement &&
      (announcement.status === 'PUBLISHED' || announcement.status === 'ARCHIVED'),
  );

  const analyticsQuery = useQuery({
    queryKey: [
      'admin',
      'announcements',
      conferenceEditionId,
      'analytics',
      announcementId,
    ],
    queryFn: () => adminAnnouncementsApi.analytics(conferenceEditionId, announcementId),
    enabled: analyticsEnabled,
  });

  useEffect(() => {
    const errors = [detailQuery.error, analyticsQuery.error];
    for (const err of errors) {
      const status = (err as { response?: { status?: number } } | null)?.response?.status;
      if (status === 403) {
        void refreshPermissions();
        break;
      }
    }
  }, [detailQuery.error, analyticsQuery.error, refreshPermissions]);

  const executeLifecycleAction = async (
    actionFn: () => Promise<unknown>,
  ) => {
    if (mutatingRef.current) return;
    const reqCtx = { conferenceEditionId, announcementId };
    mutatingRef.current = true;
    setIsMutating(true);
    setActionError(null);
    try {
      await actionFn();
      if (
        contextRef.current.conferenceEditionId !== reqCtx.conferenceEditionId ||
        contextRef.current.announcementId !== reqCtx.announcementId
      ) {
        return;
      }
      setScheduleModalVisible(false);
      await queryClient.invalidateQueries({
        queryKey: ['admin', 'announcements', conferenceEditionId],
      });
    } catch (err: any) {
      if (
        contextRef.current.conferenceEditionId !== reqCtx.conferenceEditionId ||
        contextRef.current.announcementId !== reqCtx.announcementId
      ) {
        return;
      }
      if (err?.response?.status === 403) {
        void refreshPermissions();
      }
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Announcement lifecycle action could not be completed.';
      setActionError(msg);
      setScheduleError(msg);
    } finally {
      mutatingRef.current = false;
      setIsMutating(false);
    }
  };

  const confirmAndRun = (
    title: string,
    message: string,
    actionFn: () => Promise<unknown>,
  ) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm',
        onPress: () => {
          void executeLifecycleAction(actionFn);
        },
      },
    ]);
  };

  const openScheduleModal = () => {
    const initial = announcement?.scheduledAt
      ? isoToLocalDateTime(announcement.scheduledAt, timezone)
      : isoToLocalDateTime(new Date(Date.now() + 3600_000).toISOString(), timezone);
    setScheduleLocalInput(initial);
    setScheduleError(null);
    setScheduleModalVisible(true);
  };

  const handleConfirmSchedule = () => {
    const trimmed = scheduleLocalInput.trim();
    try {
      const iso = localDateTimeToIso(trimmed, timezone);
      if (new Date(iso).getTime() <= Date.now()) {
        setScheduleError('Scheduled time must be in the future.');
        return;
      }
      void executeLifecycleAction(() =>
        adminAnnouncementsApi.schedule(conferenceEditionId, announcementId, iso),
      );
    } catch (err: any) {
      setScheduleError(
        err?.message || 'Use YYYY-MM-DDTHH:mm format in conference timezone.',
      );
    }
  };

  if (detailQuery.isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <Header title="Announcement Details" onBack={() => navigation.goBack()} />
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.mutedText}>Loading announcement...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (detailQuery.error || !announcement) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <Header title="Announcement Details" onBack={() => navigation.goBack()} />
        <View style={styles.centerBox}>
          <Text style={styles.errorTitle}>Announcement Unavailable</Text>
          <Text style={styles.errorText}>
            {(detailQuery.error as any)?.response?.data?.message ||
              (detailQuery.error as Error)?.message ||
              'Could not load announcement details.'}
          </Text>
          <Button
            title="Retry"
            variant="primary"
            onPress={() => {
              void detailQuery.refetch();
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header
        title="Announcement Details"
        subtitle={announcement.status}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={detailQuery.isRefetching}
            onRefresh={() => {
              void detailQuery.refetch();
              if (analyticsEnabled) void analyticsQuery.refetch();
            }}
            tintColor={colors.primary}
          />
        }
      >
        <Card style={styles.card}>
          <View style={styles.badgesRow}>
            <Badge
              label={announcement.status}
              variant={STATUS_VARIANTS[announcement.status]}
            />
            <PriorityBadge priority={announcement.priority} />
          </View>
          <Text style={styles.title}>{announcement.title}</Text>
          {Boolean(announcement.summary) && (
            <Text style={styles.summary}>{announcement.summary}</Text>
          )}
          <Text style={styles.body}>{announcement.body}</Text>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Targeting & Metadata</Text>
          <Text style={styles.metaText}>
            Audience:{' '}
            {announcement.audiences.map((a) => AUDIENCE_LABELS[a]).join(', ') || '—'}
          </Text>
          {announcement.tracks.length > 0 && (
            <Text style={styles.metaText}>
              Tracks: {announcement.tracks.map((t) => t.name).join(', ')}
            </Text>
          )}
          <Text style={styles.metaText}>
            Author: {announcement.authorName || '—'}
          </Text>
          <Text style={styles.metaText}>
            Created: {formatDateTime(announcement.createdAt, timezone)} ({timezone})
          </Text>
          {announcement.scheduledAt && (
            <Text style={styles.metaText}>
              Scheduled: {formatDateTime(announcement.scheduledAt, timezone)} ({timezone})
            </Text>
          )}
          {announcement.publishedAt && (
            <Text style={styles.metaText}>
              Published: {formatDateTime(announcement.publishedAt, timezone)} ({timezone})
            </Text>
          )}
          {announcement.expiresAt && (
            <Text style={styles.metaText}>
              Expires: {formatDateTime(announcement.expiresAt, timezone)} ({timezone})
            </Text>
          )}
          {announcement.archivedAt && (
            <Text style={styles.metaText}>
              Archived: {formatDateTime(announcement.archivedAt, timezone)} ({timezone})
            </Text>
          )}
        </Card>

        {analyticsEnabled && (
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Readership Analytics</Text>
            {analyticsQuery.isLoading ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : analyticsQuery.data ? (
              <>
                <View style={styles.analyticsGrid}>
                  <View style={styles.analyticCell}>
                    <Text style={styles.analyticLabel}>RECIPIENTS</Text>
                    <Text style={styles.analyticValue}>
                      {analyticsQuery.data.totalRecipients}
                    </Text>
                  </View>
                  <View style={styles.analyticCell}>
                    <Text style={styles.analyticLabel}>READ</Text>
                    <Text style={styles.analyticValue}>
                      {analyticsQuery.data.readCount}
                    </Text>
                  </View>
                  <View style={styles.analyticCell}>
                    <Text style={styles.analyticLabel}>UNREAD</Text>
                    <Text style={styles.analyticValue}>
                      {analyticsQuery.data.unreadCount}
                    </Text>
                  </View>
                  <View style={styles.analyticCell}>
                    <Text style={styles.analyticLabel}>READ RATE</Text>
                    <Text style={styles.analyticValue}>
                      {analyticsQuery.data.readPercentage}%
                    </Text>
                  </View>
                </View>
                <Text style={styles.disclaimerText}>
                  Readership reflects member in-app read confirmations, not device-level push receipt.
                </Text>
              </>
            ) : (
              <Text style={styles.mutedText}>Readership counts unavailable.</Text>
            )}
          </Card>
        )}

        {Boolean(actionError) && (
          <Card style={styles.errorBanner}>
            <Text style={styles.errorText}>{actionError}</Text>
          </Card>
        )}

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Lifecycle Actions</Text>
          {announcement.status !== 'DRAFT' && (
            <Text style={styles.mutedText}>
              Content editing is locked once an announcement leaves DRAFT status.
            </Text>
          )}

          <View style={styles.actionsStack}>
            {announcement.status === 'DRAFT' && canUpdate && (
              <Button
                title="Edit Draft"
                variant="outline"
                disabled={isMutating}
                onPress={() =>
                  navigation.navigate('AdminAnnouncementForm', {
                    conferenceEditionId,
                    mode: 'edit',
                    announcementId: announcement.id,
                  })
                }
              />
            )}

            {(announcement.status === 'DRAFT' || announcement.status === 'SCHEDULED') &&
              canPublish && (
                <Button
                  title="Publish Now"
                  variant="primary"
                  disabled={isMutating}
                  isLoading={isMutating}
                  onPress={() =>
                    confirmAndRun(
                      'Publish announcement?',
                      `Publish "${announcement.title}" immediately to targeted recipients?`,
                      () =>
                        adminAnnouncementsApi.publish(
                          conferenceEditionId,
                          announcement.id,
                        ),
                    )
                  }
                />
              )}

            {(announcement.status === 'DRAFT' || announcement.status === 'SCHEDULED') &&
              canSchedule && (
                <Button
                  title={
                    announcement.status === 'SCHEDULED'
                      ? 'Reschedule'
                      : 'Schedule Publication'
                  }
                  variant="secondary"
                  disabled={isMutating}
                  onPress={openScheduleModal}
                />
              )}

            {announcement.status === 'SCHEDULED' && canSchedule && (
              <Button
                title="Cancel Schedule"
                variant="outline"
                disabled={isMutating}
                onPress={() =>
                  confirmAndRun(
                    'Cancel scheduled announcement?',
                    'This marks the announcement CANCELLED and prevents automatic publication.',
                    () =>
                      adminAnnouncementsApi.cancel(
                        conferenceEditionId,
                        announcement.id,
                      ),
                  )
                }
              />
            )}

            {announcement.status === 'PUBLISHED' && canArchive && (
              <Button
                title="Archive Announcement"
                variant="outline"
                disabled={isMutating}
                onPress={() =>
                  confirmAndRun(
                    'Archive announcement?',
                    'Archived announcements are removed from participant feeds.',
                    () =>
                      adminAnnouncementsApi.archive(
                        conferenceEditionId,
                        announcement.id,
                      ),
                  )
                }
              />
            )}
          </View>
        </Card>
      </ScrollView>

      <Modal
        visible={scheduleModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isMutating) setScheduleModalVisible(false);
        }}
      >
        <KeyboardAwareModalView style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={styles.sectionTitle}>Schedule Publication</Text>
            <Text style={styles.mutedText}>
              Enter publication time ({timezone}) using YYYY-MM-DDTHH:mm
            </Text>
            <TextInput
              value={scheduleLocalInput}
              onChangeText={setScheduleLocalInput}
              placeholder="2027-01-10T09:00"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.modalInput}
            />
            {Boolean(scheduleError) && (
              <Text style={styles.errorText}>{scheduleError}</Text>
            )}
            <View style={styles.modalButtons}>
              <Button
                title="Cancel"
                variant="outline"
                disabled={isMutating}
                onPress={() => setScheduleModalVisible(false)}
                style={styles.halfBtn}
              />
              <Button
                title={isMutating ? 'Saving...' : 'Save Schedule'}
                variant="primary"
                disabled={isMutating}
                onPress={handleConfirmSchedule}
                style={styles.halfBtn}
              />
            </View>
          </Card>
        </KeyboardAwareModalView>
      </Modal>
    </SafeAreaView>
  );
};

const createStyles = (
  colors: ThemeColors,
  typography: ThemeTypography,
  isDark: boolean,
) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scrollContent: {
      padding: spacing.md,
      paddingBottom: spacing.huge,
      gap: spacing.md,
    },
    card: {
      padding: spacing.md,
      borderRadius: borderRadius.lg,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#eef2f6',
      gap: spacing.xs,
    },
    badgesRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginBottom: 4,
    },
    title: {
      ...typography.h2,
      color: colors.textPrimary,
    },
    summary: {
      ...typography.subtitle,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    body: {
      ...typography.body,
      color: colors.textPrimary,
      lineHeight: 22,
      marginTop: spacing.xs,
    },
    sectionTitle: {
      ...typography.h3,
      fontSize: 15,
      color: colors.textPrimary,
      marginBottom: 4,
    },
    metaText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    analyticsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    analyticCell: {
      width: '48%',
      padding: spacing.sm,
      borderRadius: borderRadius.md,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#e2e8f0',
    },
    analyticLabel: {
      fontSize: 10,
      fontWeight: '800',
      color: colors.textSecondary,
    },
    analyticValue: {
      ...typography.h3,
      fontWeight: '800',
      color: colors.textPrimary,
      marginTop: 2,
    },
    disclaimerText: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textMuted,
      marginTop: spacing.xs,
    },
    actionsStack: {
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    errorBanner: {
      padding: spacing.md,
      borderColor: colors.error,
      borderWidth: 1,
    },
    centerBox: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
      gap: spacing.sm,
    },
    mutedText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    errorTitle: {
      ...typography.h3,
      color: colors.error,
    },
    errorText: {
      ...typography.caption,
      color: colors.error,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(15, 23, 42, 0.65)',
      justifyContent: 'center',
      padding: spacing.md,
    },
    modalCard: {
      padding: spacing.lg,
      borderRadius: borderRadius.lg,
      gap: spacing.xs,
    },
    modalInput: {
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#cbd5e1',
      borderRadius: borderRadius.md,
      padding: spacing.sm,
      color: colors.textPrimary,
      backgroundColor: colors.background,
      marginTop: spacing.xs,
    },
    modalButtons: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    halfBtn: {
      flex: 1,
    },
  });
