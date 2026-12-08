import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { adminNotificationsApi } from '../../api/admin-notifications.api';
import { Header, Card, Badge, Button, Input, StaffAccessGuard } from '../../components';
import { useAuth } from '../../features/auth/AuthContext';
import { useStaffPermissions } from '../../features/auth/PermissionContext';
import { STAFF_ROUTE_REQUIRED_PERMISSIONS } from '../../navigation/staff-navigation';
import {
  spacing,
  borderRadius,
  useAppTheme,
  type ThemeColors,
  type ThemeTypography,
} from '../../theme';
import type {
  CampaignRecord,
  CampaignStatus,
  NotificationCategory,
} from '../../types/notification';
import type { RootStackParamList } from '../../types/navigation';

type MainTab = 'campaigns' | 'scheduled' | 'settings';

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

const CATEGORY_FILTER_OPTIONS: Array<NotificationCategory | ''> = [
  '',
  'GENERAL',
  'IMPORTANT_ANNOUNCEMENT',
  'PROGRAMME_SCHEDULE',
  'SESSION_REMINDER',
  'TRANSPORT',
  'EMERGENCY',
];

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

interface AdminNotificationsScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'AdminNotifications'>;
  route: RouteProp<RootStackParamList, 'AdminNotifications'>;
}

export const AdminNotificationsScreen: React.FC<AdminNotificationsScreenProps> = ({
  navigation,
  route,
}) => {
  const { conferenceEditionId } = route.params;
  const { selectedMembership } = useAuth();

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminNotifications}
      screenTitle="Notifications Center"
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
      <AdminNotificationsContent navigation={navigation} route={route} />
    </StaffAccessGuard>
  );
};

const AdminNotificationsContent: React.FC<AdminNotificationsScreenProps> = ({
  navigation,
  route,
}) => {
  const { colors, typography, isDark } = useAppTheme();
  const styles = createStyles(colors, typography, isDark);
  const { conferenceEditionId } = route.params;
  const queryClient = useQueryClient();
  const { memberships } = useAuth();
  const { hasPermission, refreshPermissions } = useStaffPermissions();

  const canManage = hasPermission('notification.campaign.manage');
  const canRead = hasPermission('notification.campaign.read') || canManage;
  const canCreate = hasPermission('notification.campaign.create') || canManage;
  const canManageSettings = canManage || hasPermission('programme.manage');

  const activeConference = memberships.find(
    (m) => m.conferenceEditionId === conferenceEditionId,
  )?.conference;
  const timezone = activeConference?.timezone || 'UTC';

  const [activeTab, setActiveTab] = useState<MainTab>('campaigns');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<CampaignStatus | ''>('');
  const [categoryFilter, setCategoryFilter] = useState<NotificationCategory | ''>('');
  const [page, setPage] = useState(1);
  const [settingsReason, setSettingsReason] = useState('');
  const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);

  const mutatingRef = useRef(false);
  const editionRef = useRef(conferenceEditionId);

  useEffect(() => {
    editionRef.current = conferenceEditionId;
    mutatingRef.current = false;
    setActiveTab('campaigns');
    setSearchQuery('');
    setStatusFilter('');
    setCategoryFilter('');
    setPage(1);
    setSettingsReason('');
    setIsUpdatingSettings(false);
  }, [conferenceEditionId]);

  const overviewQuery = useQuery({
    queryKey: ['admin', 'notifications', conferenceEditionId, 'overview'],
    queryFn: () => adminNotificationsApi.getOverview(conferenceEditionId),
    enabled: Boolean(conferenceEditionId && canRead),
  });

  const filters = useMemo(
    () => ({
      page,
      limit: 20,
      status: activeTab === 'scheduled' ? ('SCHEDULED' as const) : statusFilter || undefined,
      category: categoryFilter || undefined,
      search: searchQuery.trim() || undefined,
    }),
    [page, activeTab, statusFilter, categoryFilter, searchQuery],
  );

  const campaignsQuery = useQuery({
    queryKey: ['admin', 'notifications', conferenceEditionId, 'campaigns', filters],
    queryFn: () => adminNotificationsApi.listCampaigns(conferenceEditionId, filters),
    enabled: Boolean(conferenceEditionId && canRead && activeTab !== 'settings'),
  });

  const reminderSettingsQuery = useQuery({
    queryKey: ['admin', 'notifications', conferenceEditionId, 'reminder-settings'],
    queryFn: () => adminNotificationsApi.getSessionReminderSettings(conferenceEditionId, 7),
    enabled: Boolean(conferenceEditionId && canRead && activeTab === 'settings'),
  });

  useEffect(() => {
    const errors = [
      overviewQuery.error,
      campaignsQuery.error,
      reminderSettingsQuery.error,
    ];
    for (const err of errors) {
      const status = (err as { response?: { status?: number } } | null)?.response?.status;
      if (status === 403) {
        void refreshPermissions();
        break;
      }
    }
  }, [
    overviewQuery.error,
    campaignsQuery.error,
    reminderSettingsQuery.error,
    refreshPermissions,
  ]);

  const toggleReminderSetting = async (nextEnabled: boolean) => {
    if (!canManageSettings || mutatingRef.current) return;
    const reqEdition = conferenceEditionId;
    mutatingRef.current = true;
    setIsUpdatingSettings(true);
    try {
      await adminNotificationsApi.updateSessionReminderSettings(reqEdition, {
        enabled: nextEnabled,
        reason: settingsReason.trim() || undefined,
      });
      if (editionRef.current !== reqEdition) return;
      setSettingsReason('');
      await queryClient.invalidateQueries({
        queryKey: ['admin', 'notifications', reqEdition],
      });
    } catch (err: any) {
      if (err?.response?.status === 403) void refreshPermissions();
      Alert.alert(
        'Settings update failed',
        err?.response?.data?.message || err?.message || 'Unable to update settings.',
      );
    } finally {
      mutatingRef.current = false;
      setIsUpdatingSettings(false);
    }
  };

  const overview = overviewQuery.data;

  const renderCampaignHeader = () => (
    <View style={styles.headerBlock}>
      {/* Server-authoritative Overview Metrics */}
      <View style={styles.metricsGrid}>
        {[
          { label: 'TOTAL', value: overview?.totalCampaigns },
          { label: 'DRAFTS', value: overview?.draftCampaigns },
          { label: 'SCHEDULED', value: overview?.scheduledCampaigns },
          { label: 'SENT', value: overview?.sentCampaigns },
          { label: 'FAILED', value: overview?.failedCampaigns },
          { label: 'ACTIVE DEVICES', value: overview?.totalActiveDevices },
          {
            label: 'OUTBOX RATE',
            value:
              overview !== undefined ? `${overview.overallDeliverySuccessRate}%` : undefined,
          },
          {
            label: 'IN-APP READ',
            value: overview !== undefined ? `${overview.openOrReadRate}%` : undefined,
          },
        ].map((kpi) => (
          <Card key={kpi.label} style={styles.metricCard}>
            <Text style={styles.metricLabel}>{kpi.label}</Text>
            <Text style={styles.metricValue}>
              {overviewQuery.isLoading ? '—' : kpi.value ?? 0}
            </Text>
          </Card>
        ))}
      </View>

      <Text style={styles.semanticNote}>
        Outbox rate tracks provider/queue submission, not physical device receipt. In-App Read tracks opened notices.
      </Text>

      <View style={styles.quickBar}>
        <Button
          title="Manage Templates"
          variant="outline"
          onPress={() =>
            navigation.navigate('AdminNotificationTemplates', { conferenceEditionId })
          }
          style={styles.halfBtn}
        />
        {canCreate && (
          <Button
            title="+ Compose"
            variant="primary"
            onPress={() =>
              navigation.navigate('AdminNotificationForm', {
                conferenceEditionId,
                mode: 'create',
              })
            }
            style={styles.halfBtn}
          />
        )}
      </View>

      {activeTab === 'campaigns' && (
        <Card style={styles.filterCard}>
          <Input
            value={searchQuery}
            onChangeText={(txt) => {
              setSearchQuery(txt);
              setPage(1);
            }}
            placeholder="Search campaign name or title..."
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Text style={styles.filterLabel}>STATUS</Text>
          <View style={styles.chipsRow}>
            {(
              [
                '',
                'DRAFT',
                'SCHEDULED',
                'SENDING',
                'SENT',
                'PARTIALLY_FAILED',
                'FAILED',
                'CANCELLED',
              ] as const
            ).map((status) => {
              const active = statusFilter === status;
              return (
                <TouchableOpacity
                  key={status || 'ALL'}
                  activeOpacity={0.75}
                  onPress={() => {
                    setStatusFilter(status);
                    setPage(1);
                  }}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {status || 'ALL'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.filterLabel}>CATEGORY</Text>
          <View style={styles.chipsRow}>
            {CATEGORY_FILTER_OPTIONS.map((cat) => {
              const active = categoryFilter === cat;
              return (
                <TouchableOpacity
                  key={cat || 'ALL_CAT'}
                  activeOpacity={0.75}
                  onPress={() => {
                    setCategoryFilter(cat);
                    setPage(1);
                  }}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {cat || 'ALL'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>
      )}
    </View>
  );

  const renderCampaignItem = ({ item }: { item: CampaignRecord }) => {
    const timingText =
      item.status === 'SCHEDULED' && item.scheduledAt
        ? `Scheduled: ${formatDateTime(item.scheduledAt, item.timezone || timezone)}`
        : item.sentAt
          ? `Submitted: ${formatDateTime(item.sentAt, timezone)}`
          : `Created: ${formatDateTime(item.createdAt, timezone)}`;

    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() =>
          navigation.navigate('AdminNotificationDetail', {
            conferenceEditionId,
            campaignId: item.id,
          })
        }
        style={styles.itemTouch}
      >
        <Card style={styles.itemCard}>
          <View style={styles.itemTopRow}>
            <Badge label={item.status} variant={STATUS_VARIANTS[item.status]} />
            <Badge label={item.category} variant="neutral" />
          </View>

          <Text style={styles.itemTitle} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={styles.itemSubtitle} numberOfLines={2}>
            {item.title} — {item.body}
          </Text>
          <Text style={styles.itemMeta}>
            Channels: {item.channels.join(', ')} • Target: {item.targetCriteria?.targetType || 'ALL'}
          </Text>
          <Text style={styles.itemMeta}>{timingText}</Text>
          <Text style={styles.itemMeta}>
            Recipients: {item.actualRecipients || item.estimatedRecipients}
            {item.createdBy?.name ? ` • By ${item.createdBy.name}` : ''}
          </Text>
        </Card>
      </TouchableOpacity>
    );
  };

  const renderSettingsTab = () => {
    const settings = reminderSettingsQuery.data;
    return (
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={reminderSettingsQuery.isRefetching}
            onRefresh={() => {
              void reminderSettingsQuery.refetch();
            }}
            tintColor={colors.primary}
          />
        }
      >
        {reminderSettingsQuery.isLoading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.mutedText}>Loading session reminder settings...</Text>
          </View>
        ) : settings ? (
          <>
            <Card style={styles.filterCard}>
              <View style={styles.itemTopRow}>
                <Text style={styles.sectionTitle}>Automatic Session Reminders</Text>
                <Badge
                  label={settings.enabled ? 'ENABLED' : 'PAUSED'}
                  variant={settings.enabled ? 'success' : 'warning'}
                />
              </View>
              <Text style={styles.itemMeta}>
                Offset: {settings.offsetMinutes} min before session start • Scheduler:{' '}
                {settings.schedulerHealth}
              </Text>
              <Text style={styles.itemMeta}>
                Enqueued ({settings.metrics.periodDays}d): {settings.metrics.enqueuedCount} •
                Suppressed: {settings.metrics.suppressedOrCancelledCount} • Failed:{' '}
                {settings.metrics.failedDeliveriesCount}
              </Text>
              {canManageSettings && (
                <>
                  <Input
                    value={settingsReason}
                    onChangeText={setSettingsReason}
                    placeholder="Optional audit reason for toggling..."
                  />
                  <Button
                    title={
                      settings.enabled
                        ? 'Pause Session Reminders'
                        : 'Enable Session Reminders'
                    }
                    variant={settings.enabled ? 'outline' : 'primary'}
                    disabled={isUpdatingSettings}
                    isLoading={isUpdatingSettings}
                    onPress={() => {
                      Alert.alert(
                        settings.enabled
                          ? 'Pause Session Reminders?'
                          : 'Enable Session Reminders?',
                        settings.enabled
                          ? 'Pending reminders will be suppressed for this conference edition.'
                          : 'Bookmarked session reminders will resume automatically.',
                        [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Confirm',
                            onPress: () => {
                              void toggleReminderSetting(!settings.enabled);
                            },
                          },
                        ],
                      );
                    }}
                  />
                </>
              )}
            </Card>

            <Card style={styles.filterCard}>
              <Text style={styles.sectionTitle}>Recent Settings Audit Log</Text>
              {settings.recentAuditLogs.length === 0 ? (
                <Text style={styles.mutedText}>No recent setting changes recorded.</Text>
              ) : (
                settings.recentAuditLogs.map((log) => (
                  <View key={log.id} style={styles.auditRow}>
                    <Text style={styles.itemMeta}>
                      {log.actorName || log.actorEmail || 'System'}:{' '}
                      {String(log.previousValue)} → {String(log.newValue)}
                    </Text>
                    {Boolean(log.reason) && (
                      <Text style={styles.itemMeta}>Reason: {log.reason}</Text>
                    )}
                    <Text style={styles.itemMeta}>
                      {formatDateTime(log.createdAt, timezone)}
                    </Text>
                  </View>
                ))
              )}
            </Card>
          </>
        ) : (
          <Card style={styles.emptyCard}>
            <Text style={styles.errorText}>
              Unable to load session reminder settings right now.
            </Text>
          </Card>
        )}
      </ScrollView>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header
        title="Notifications Center"
        subtitle={activeConference?.editionCode || 'Campaigns & Push Telemetry'}
        onBack={() => navigation.goBack()}
        rightAction={
          canCreate
            ? {
                label: '+ Compose',
                onPress: () =>
                  navigation.navigate('AdminNotificationForm', {
                    conferenceEditionId,
                    mode: 'create',
                  }),
              }
            : undefined
        }
      />

      <View style={styles.tabsRow}>
        {(
          [
            { id: 'campaigns', label: 'Campaigns' },
            { id: 'scheduled', label: 'Scheduled' },
            { id: 'settings', label: 'Reminders' },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              activeOpacity={0.75}
              onPress={() => {
                setActiveTab(tab.id);
                setPage(1);
              }}
              style={[styles.tabButton, active && styles.tabButtonActive]}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {activeTab === 'settings' ? (
        renderSettingsTab()
      ) : campaignsQuery.error ? (
        <View style={styles.centerBox}>
          <Text style={styles.errorTitle}>Failed to Load Campaigns</Text>
          <Text style={styles.errorText}>
            {(campaignsQuery.error as any)?.response?.data?.message ||
              (campaignsQuery.error as Error)?.message ||
              'Unable to load notification campaigns.'}
          </Text>
          <Button
            title="Retry"
            variant="primary"
            onPress={() => {
              void campaignsQuery.refetch();
            }}
          />
        </View>
      ) : (
        <FlatList
          data={campaignsQuery.data?.items ?? []}
          keyExtractor={(item) => item.id}
          renderItem={renderCampaignItem}
          ListHeaderComponent={renderCampaignHeader}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={campaignsQuery.isRefetching || overviewQuery.isRefetching}
              onRefresh={() => {
                void overviewQuery.refetch();
                void campaignsQuery.refetch();
              }}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            campaignsQuery.isLoading ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={styles.mutedText}>Loading notification campaigns...</Text>
              </View>
            ) : (
              <Card style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No Notification Campaigns</Text>
                <Text style={styles.mutedText}>
                  {activeTab === 'scheduled'
                    ? 'There are no scheduled notification campaigns queued.'
                    : 'Compose a new notification campaign or clear your filters.'}
                </Text>
              </Card>
            )
          }
          ListFooterComponent={
            campaignsQuery.data && campaignsQuery.data.totalPages > 1 ? (
              <View style={styles.paginationRow}>
                <Button
                  title="Previous"
                  variant="outline"
                  disabled={page <= 1}
                  onPress={() => setPage((p) => Math.max(1, p - 1))}
                  style={styles.halfBtn}
                />
                <Text style={styles.paginationLabel}>
                  Page {campaignsQuery.data.page} / {campaignsQuery.data.totalPages} (
                  {campaignsQuery.data.total})
                </Text>
                <Button
                  title="Next"
                  variant="outline"
                  disabled={page >= campaignsQuery.data.totalPages}
                  onPress={() => setPage((p) => p + 1)}
                  style={styles.halfBtn}
                />
              </View>
            ) : undefined
          }
        />
      )}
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
    tabsRow: {
      flexDirection: 'row',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      gap: spacing.xs,
    },
    tabButton: {
      flex: 1,
      paddingVertical: spacing.sm,
      borderRadius: borderRadius.md,
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#cbd5e1',
    },
    tabButtonActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    tabText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    tabTextActive: {
      color: '#ffffff',
    },
    scrollContent: {
      padding: spacing.md,
      paddingBottom: spacing.huge,
      gap: spacing.sm,
    },
    headerBlock: {
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    metricsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    metricCard: {
      width: '48%',
      padding: spacing.sm,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#eef2f6',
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
      marginTop: 2,
    },
    semanticNote: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textMuted,
    },
    quickBar: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    halfBtn: {
      flex: 1,
    },
    filterCard: {
      padding: spacing.md,
      borderRadius: borderRadius.lg,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#eef2f6',
      gap: spacing.xs,
    },
    filterLabel: {
      fontSize: 10,
      fontWeight: '800',
      color: colors.textSecondary,
      marginTop: spacing.xs,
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
      backgroundColor: colors.surface,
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
    itemTouch: {
      marginBottom: spacing.sm,
    },
    itemCard: {
      padding: spacing.md,
      borderRadius: borderRadius.lg,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#eef2f6',
      gap: 4,
    },
    itemTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 4,
    },
    itemTitle: {
      ...typography.h3,
      fontSize: 16,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    itemSubtitle: {
      ...typography.bodySecondary,
      color: colors.textSecondary,
    },
    itemMeta: {
      ...typography.caption,
      color: colors.textMuted,
    },
    sectionTitle: {
      ...typography.h3,
      fontSize: 15,
      color: colors.textPrimary,
    },
    auditRow: {
      paddingVertical: 6,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? colors.border : '#f1f5f9',
      gap: 2,
    },
    centerBox: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
      gap: spacing.sm,
    },
    emptyCard: {
      padding: spacing.xl,
      alignItems: 'center',
      gap: spacing.xs,
    },
    emptyTitle: {
      ...typography.h3,
      color: colors.textSecondary,
    },
    mutedText: {
      ...typography.caption,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    errorTitle: {
      ...typography.h3,
      color: colors.error,
    },
    errorText: {
      ...typography.caption,
      color: colors.error,
      textAlign: 'center',
    },
    paginationRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    paginationLabel: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textSecondary,
    },
  });
