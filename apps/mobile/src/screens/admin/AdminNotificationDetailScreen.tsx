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
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { adminNotificationsApi } from '../../api/admin-notifications.api';
import { Header, Card, Badge, Button, KeyboardAwareModalView, StaffAccessGuard } from '../../components';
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
import type { CampaignStatus, RecurringConfig } from '../../types/notification';
import type { RootStackParamList } from '../../types/navigation';

const STATUS_VARIANTS: Record<
  CampaignStatus,
  'neutral' | 'warning' | 'primary' | 'success' | 'error'
> = {
  DRAFT: 'neutral',
  SCHEDULED: 'warning',
  SENDING: 'primary',
  SENT: 'success',
  PARTIALLY_FAILED: 'warning',
  FAILED: 'error',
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

interface AdminNotificationDetailScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'AdminNotificationDetail'>;
  route: RouteProp<RootStackParamList, 'AdminNotificationDetail'>;
}

export const AdminNotificationDetailScreen: React.FC<
  AdminNotificationDetailScreenProps
> = ({ navigation, route }) => {
  const { conferenceEditionId } = route.params;
  const { selectedMembership } = useAuth();

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminNotificationDetail}
      screenTitle="Campaign Details"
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
      <AdminNotificationDetailContent navigation={navigation} route={route} />
    </StaffAccessGuard>
  );
};

const AdminNotificationDetailContent: React.FC<
  AdminNotificationDetailScreenProps
> = ({ navigation, route }) => {
  const { colors, typography, isDark } = useAppTheme();
  const styles = createStyles(colors, typography, isDark);
  const { conferenceEditionId, campaignId } = route.params;
  const queryClient = useQueryClient();
  const { memberships } = useAuth();
  const { hasPermission, refreshPermissions } = useStaffPermissions();

  const canManage = hasPermission('notification.campaign.manage');
  const canRead = hasPermission('notification.campaign.read') || canManage;
  const canCreate = hasPermission('notification.campaign.create') || canManage;
  const canSend = hasPermission('notification.campaign.send') || canManage;
  const canSchedule = hasPermission('notification.campaign.schedule') || canManage;
  const canCancel = hasPermission('notification.campaign.cancel') || canManage;
  const canAnalytics = hasPermission('notification.analytics.read') || canManage;

  const fallbackTimezone =
    memberships.find((m) => m.conferenceEditionId === conferenceEditionId)?.conference
      ?.timezone || 'UTC';

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const [scheduleModalVisible, setScheduleModalVisible] = useState(false);
  const [scheduleLocalInput, setScheduleLocalInput] = useState('');
  const [recurringFreq, setRecurringFreq] = useState<'NONE' | 'DAILY' | 'WEEKLY'>('NONE');
  const [scheduleError, setScheduleError] = useState<string | null>(null);

  const mutatingRef = useRef(false);
  const contextRef = useRef({ conferenceEditionId, campaignId });

  useEffect(() => {
    contextRef.current = { conferenceEditionId, campaignId };
    mutatingRef.current = false;
    setActionError(null);
    setActionSuccess(null);
    setScheduleModalVisible(false);
    setScheduleError(null);
    setIsMutating(false);
  }, [conferenceEditionId, campaignId]);

  const campaignQuery = useQuery({
    queryKey: ['admin', 'notifications', conferenceEditionId, 'detail', campaignId],
    queryFn: () => adminNotificationsApi.getCampaign(conferenceEditionId, campaignId),
    enabled: Boolean(conferenceEditionId && campaignId && canRead),
  });

  const analyticsQuery = useQuery({
    queryKey: ['admin', 'notifications', conferenceEditionId, 'analytics', campaignId],
    queryFn: () =>
      adminNotificationsApi.getCampaignAnalytics(conferenceEditionId, campaignId),
    enabled: Boolean(conferenceEditionId && campaignId && canAnalytics),
  });

  useEffect(() => {
    const errors = [campaignQuery.error, analyticsQuery.error];
    for (const err of errors) {
      const status = (err as { response?: { status?: number } } | null)?.response?.status;
      if (status === 403) {
        void refreshPermissions();
        break;
      }
    }
  }, [campaignQuery.error, analyticsQuery.error, refreshPermissions]);

  const executeAction = async (
    fn: () => Promise<unknown>,
    successMsg?: string,
  ) => {
    if (mutatingRef.current) return;
    const reqCtx = { conferenceEditionId, campaignId };
    mutatingRef.current = true;
    setIsMutating(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await fn();
      if (
        contextRef.current.conferenceEditionId !== reqCtx.conferenceEditionId ||
        contextRef.current.campaignId !== reqCtx.campaignId
      ) {
        return;
      }
      setScheduleModalVisible(false);
      if (successMsg) setActionSuccess(successMsg);
      await queryClient.invalidateQueries({
        queryKey: ['admin', 'notifications', conferenceEditionId],
      });
    } catch (err: any) {
      if (
        contextRef.current.conferenceEditionId !== reqCtx.conferenceEditionId ||
        contextRef.current.campaignId !== reqCtx.campaignId
      ) {
        return;
      }
      if (err?.response?.status === 403) void refreshPermissions();
      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Notification campaign action could not be completed.';
      setActionError(message);
      setScheduleError(message);
    } finally {
      mutatingRef.current = false;
      setIsMutating(false);
    }
  };

  const confirmAndRun = (
    title: string,
    message: string,
    fn: () => Promise<unknown>,
    successMsg: string,
  ) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm',
        onPress: () => {
          void executeAction(fn, successMsg);
        },
      },
    ]);
  };

  const campaign = campaignQuery.data;
  const timezone = campaign?.timezone || fallbackTimezone;

  const openScheduleModal = () => {
    const initial = campaign?.scheduledAt
      ? isoToLocalDateTime(campaign.scheduledAt, timezone)
      : isoToLocalDateTime(new Date(Date.now() + 3600_000).toISOString(), timezone);
    setScheduleLocalInput(initial);
    setRecurringFreq(
      campaign?.recurringConfig?.frequency === 'DAILY'
        ? 'DAILY'
        : campaign?.recurringConfig?.frequency === 'WEEKLY'
          ? 'WEEKLY'
          : 'NONE',
    );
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
      const recurringConfig: RecurringConfig | undefined =
        recurringFreq === 'NONE'
          ? undefined
          : {
              frequency: recurringFreq,
              startDate: iso,
            };
      void executeAction(
        () =>
          adminNotificationsApi.scheduleCampaign(conferenceEditionId, campaignId, {
            scheduledAt: iso,
            timezone,
            recurringConfig,
          }),
        'Notification campaign scheduled.',
      );
    } catch (err: any) {
      setScheduleError(err?.message || 'Enter valid YYYY-MM-DDTHH:mm in timezone.');
    }
  };

  if (campaignQuery.isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <Header title="Campaign Details" onBack={() => navigation.goBack()} />
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.mutedText}>Loading campaign details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (campaignQuery.error || !campaign) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <Header title="Campaign Details" onBack={() => navigation.goBack()} />
        <View style={styles.centerBox}>
          <Text style={styles.errorTitle}>Campaign Unavailable</Text>
          <Text style={styles.errorText}>
            {(campaignQuery.error as any)?.response?.data?.message ||
              (campaignQuery.error as Error)?.message ||
              'Unable to load campaign details.'}
          </Text>
          <Button
            title="Retry"
            variant="primary"
            onPress={() => {
              void campaignQuery.refetch();
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  const isEditable = campaign.status === 'DRAFT' || campaign.status === 'SCHEDULED';
  const isCancellable =
    campaign.status !== 'SENT' &&
    campaign.status !== 'SENDING' &&
    campaign.status !== 'CANCELLED';

  const analytics = analyticsQuery.data;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header
        title={campaign.name}
        subtitle={`${campaign.status} • ${campaign.category}`}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={campaignQuery.isRefetching || analyticsQuery.isRefetching}
            onRefresh={() => {
              void campaignQuery.refetch();
              if (canAnalytics) void analyticsQuery.refetch();
            }}
            tintColor={colors.primary}
          />
        }
      >
        <Card style={styles.card}>
          <View style={styles.badgesRow}>
            <Badge label={campaign.status} variant={STATUS_VARIANTS[campaign.status]} />
            <Badge label={campaign.priority} variant="primary" />
            <Badge label={campaign.category} variant="neutral" />
          </View>
          <Text style={styles.title}>{campaign.title}</Text>
          <Text style={styles.body}>{campaign.body}</Text>
          <Text style={styles.metaText}>Channels: {campaign.channels.join(', ')}</Text>
          <Text style={styles.metaText}>
            Audience Criteria: {campaign.targetCriteria?.targetType || 'ALL'}
          </Text>
          {Boolean(campaign.deepLink) && (
            <Text style={styles.metaText}>Deep Link: {campaign.deepLink}</Text>
          )}
          {Boolean(campaign.actionButtonText) && (
            <Text style={styles.metaText}>
              Action Button: {campaign.actionButtonText} ({campaign.actionButtonUrl || '—'})
            </Text>
          )}
          <Text style={styles.metaText}>
            Created: {formatDateTime(campaign.createdAt, timezone)} ({timezone})
          </Text>
          {campaign.scheduledAt && (
            <Text style={styles.metaText}>
              Scheduled: {formatDateTime(campaign.scheduledAt, timezone)} ({timezone})
            </Text>
          )}
          {campaign.sentAt && (
            <Text style={styles.metaText}>
              Submitted to Outbox: {formatDateTime(campaign.sentAt, timezone)} ({timezone})
            </Text>
          )}
        </Card>

        {Boolean(actionSuccess) && (
          <Card style={styles.successBanner}>
            <Text style={styles.successText}>{actionSuccess}</Text>
          </Card>
        )}

        {Boolean(actionError) && (
          <Card style={styles.errorBanner}>
            <Text style={styles.errorText}>{actionError}</Text>
          </Card>
        )}

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Campaign Actions</Text>
          <View style={styles.actionsStack}>
            {isEditable && canCreate && (
              <Button
                title="Edit Campaign"
                variant="outline"
                disabled={isMutating}
                onPress={() =>
                  navigation.navigate('AdminNotificationForm', {
                    conferenceEditionId,
                    mode: 'edit',
                    campaignId: campaign.id,
                  })
                }
              />
            )}

            {isEditable && canSend && (
              <Button
                title="Send Now"
                variant="primary"
                disabled={isMutating}
                isLoading={isMutating}
                onPress={() =>
                  confirmAndRun(
                    'Send notification campaign now?',
                    `Broadcast "${campaign.name}" immediately to targeted audience (${campaign.targetCriteria?.targetType || 'ALL'})?`,
                    () => adminNotificationsApi.sendCampaign(conferenceEditionId, campaign.id),
                    'Broadcast initiated.',
                  )
                }
              />
            )}

            {isEditable && canSchedule && (
              <Button
                title={
                  campaign.status === 'SCHEDULED'
                    ? 'Reschedule Campaign'
                    : 'Schedule Campaign'
                }
                variant="secondary"
                disabled={isMutating}
                onPress={openScheduleModal}
              />
            )}

            {isCancellable && canCancel && (
              <Button
                title="Cancel Campaign"
                variant="outline"
                disabled={isMutating}
                onPress={() =>
                  confirmAndRun(
                    'Cancel campaign?',
                    `Cancel "${campaign.name}"? Scheduled execution will be stopped.`,
                    () => adminNotificationsApi.cancelCampaign(conferenceEditionId, campaign.id),
                    'Campaign cancelled.',
                  )
                }
              />
            )}

            {canCreate && (
              <Button
                title="Duplicate as Draft"
                variant="outline"
                disabled={isMutating}
                onPress={() =>
                  void executeAction(async () => {
                    const copy = await adminNotificationsApi.duplicateCampaign(
                      conferenceEditionId,
                      campaign.id,
                    );
                    navigation.replace('AdminNotificationDetail', {
                      conferenceEditionId,
                      campaignId: copy.id,
                    });
                  })
                }
              />
            )}
          </View>
        </Card>

        {canAnalytics ? (
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Delivery Telemetry & Analytics</Text>
            <Text style={styles.semanticNote}>
              Created → Queued (Outbox) → Provider Accepted (FCM/outbox processed) → In-App Read. Provider acceptance does not prove device receipt.
            </Text>

            {analyticsQuery.isLoading ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : analytics ? (
              <>
                <View style={styles.metricsGrid}>
                  <View style={styles.metricCell}>
                    <Text style={styles.metricLabel}>TARGETED</Text>
                    <Text style={styles.metricValue}>{analytics.targetedRecipients}</Text>
                  </View>
                  <View style={styles.metricCell}>
                    <Text style={styles.metricLabel}>QUEUED OUTBOX</Text>
                    <Text style={styles.metricValue}>{analytics.queuedDeliveries}</Text>
                  </View>
                  <View style={styles.metricCell}>
                    <Text style={styles.metricLabel}>PROVIDER ACCEPTED</Text>
                    <Text style={styles.metricValue}>{analytics.providerAccepted}</Text>
                  </View>
                  <View style={styles.metricCell}>
                    <Text style={styles.metricLabel}>FAILED OUTBOX</Text>
                    <Text style={styles.metricValue}>{analytics.failedDeliveries}</Text>
                  </View>
                  <View style={styles.metricCell}>
                    <Text style={styles.metricLabel}>IN-APP READ</Text>
                    <Text style={styles.metricValue}>{analytics.inAppReadCount}</Text>
                  </View>
                </View>

                <Text style={styles.subSectionTitle}>Channel Summary</Text>
                {Object.entries(analytics.channelBreakdown).map(([channel, stats]) => (
                  <View key={channel} style={styles.channelRow}>
                    <Text style={styles.channelName}>{channel}</Text>
                    <Text style={styles.metaText}>
                      Accepted/Enqueued: {stats.sent} • Failed: {stats.failed}
                    </Text>
                  </View>
                ))}

                {analytics.failedDeliveries > 0 && canSend && (
                  <Button
                    title="Retry Failed Deliveries"
                    variant="primary"
                    disabled={isMutating}
                    isLoading={isMutating}
                    onPress={() =>
                      confirmAndRun(
                        'Retry failed deliveries?',
                        `Re-queue ${analytics.failedDeliveries} failed outbox items for this campaign?`,
                        async () => {
                          const res = await adminNotificationsApi.retryCampaign(
                            conferenceEditionId,
                            campaign.id,
                          );
                          setActionSuccess(`Re-queued ${res.retriedCount} failed deliveries.`);
                        },
                        'Failed deliveries queued for retry.',
                      )
                    }
                    style={styles.retryCta}
                  />
                )}

                <Text style={styles.subSectionTitle}>Recent Provider Delivery Attempts</Text>
                {analytics.recentDeliveries.length === 0 ? (
                  <Text style={styles.mutedText}>
                    No device push telemetry attempts recorded yet.
                  </Text>
                ) : (
                  analytics.recentDeliveries.slice(0, 15).map((attempt) => (
                    <View key={attempt.id} style={styles.deliveryRow}>
                      <View style={styles.deliveryTop}>
                        <Text style={styles.deliveryName}>
                          {attempt.recipientName} ({attempt.platform})
                        </Text>
                        <Badge
                          label={attempt.status}
                          variant={
                            attempt.status === 'FAILED'
                              ? 'error'
                              : attempt.status === 'SENT' || attempt.status === 'DELIVERED'
                                ? 'success'
                                : 'neutral'
                          }
                        />
                      </View>
                      {Boolean(attempt.failureMessage) && (
                        <Text style={styles.errorText}>{attempt.failureMessage}</Text>
                      )}
                      {Boolean(attempt.lastAttemptAt) && (
                        <Text style={styles.metaText}>
                          Attempted: {formatDateTime(attempt.lastAttemptAt, timezone)}
                        </Text>
                      )}
                    </View>
                  ))
                )}
              </>
            ) : (
              <Text style={styles.mutedText}>Telemetry data unavailable.</Text>
            )}
          </Card>
        ) : (
          <Card style={styles.card}>
            <Text style={styles.mutedText}>
              Delivery telemetry requires notification analytics read access.
            </Text>
          </Card>
        )}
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
            <Text style={styles.sectionTitle}>Schedule Notification</Text>
            <Text style={styles.mutedText}>
              Conference timezone ({timezone}) — YYYY-MM-DDTHH:mm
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
            <Text style={styles.subSectionTitle}>Recurrence</Text>
            <View style={styles.chipsRow}>
              {(['NONE', 'DAILY', 'WEEKLY'] as const).map((freq) => {
                const active = recurringFreq === freq;
                return (
                  <TouchableOpacity
                    key={freq}
                    activeOpacity={0.75}
                    onPress={() => setRecurringFreq(freq)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {freq}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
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
      flexWrap: 'wrap',
      gap: spacing.xs,
      marginBottom: 4,
    },
    title: {
      ...typography.h2,
      color: colors.textPrimary,
    },
    body: {
      ...typography.body,
      color: colors.textPrimary,
      lineHeight: 22,
    },
    sectionTitle: {
      ...typography.h3,
      fontSize: 15,
      color: colors.textPrimary,
    },
    subSectionTitle: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.textSecondary,
      marginTop: spacing.xs,
    },
    metaText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    semanticNote: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textMuted,
    },
    actionsStack: {
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    metricsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    metricCell: {
      width: '48%',
      padding: spacing.sm,
      borderRadius: borderRadius.md,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#e2e8f0',
    },
    metricLabel: {
      fontSize: 10,
      fontWeight: '800',
      color: colors.textSecondary,
    },
    metricValue: {
      ...typography.h3,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    channelRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: 4,
    },
    channelName: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    retryCta: {
      marginTop: spacing.xs,
    },
    deliveryRow: {
      paddingVertical: 6,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? colors.border : '#f1f5f9',
      gap: 2,
    },
    deliveryTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: spacing.xs,
    },
    deliveryName: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textPrimary,
      flex: 1,
    },
    successBanner: {
      padding: spacing.md,
      borderColor: colors.success,
      borderWidth: 1,
    },
    successText: {
      ...typography.caption,
      color: colors.success,
      fontWeight: '600',
    },
    errorBanner: {
      padding: spacing.md,
      borderColor: colors.error,
      borderWidth: 1,
    },
    errorTitle: {
      ...typography.h3,
      color: colors.error,
    },
    errorText: {
      ...typography.caption,
      color: colors.error,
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
    },
    chipsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    chip: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 5,
      borderRadius: borderRadius.full,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#cbd5e1',
    },
    chipActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    chipText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    chipTextActive: {
      color: '#ffffff',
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
