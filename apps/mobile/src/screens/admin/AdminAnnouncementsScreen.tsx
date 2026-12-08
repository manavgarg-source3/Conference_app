import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { adminAnnouncementsApi } from '../../api/admin-announcements.api';
import { Header, Card, Badge, Button, Input, StaffAccessGuard } from '../../components';
import { PriorityBadge } from '../../features/announcements/components';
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
  AdminAnnouncementRecord,
  AnnouncementAudience,
  AnnouncementPriority,
  AnnouncementStatus,
} from '../../types/announcement';
import type { RootStackParamList } from '../../types/navigation';

const AUDIENCE_LABELS: Record<AnnouncementAudience, string> = {
  ALL_MEMBERS: 'All members',
  PARTICIPANTS: 'Participants',
  SPEAKERS: 'Speakers',
  VOLUNTEERS: 'Volunteers',
  ORGANIZERS: 'Organizers',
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

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function formatDateTime(value: string | null, timezone: string): string {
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

interface AdminAnnouncementsScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'AdminAnnouncements'>;
  route: RouteProp<RootStackParamList, 'AdminAnnouncements'>;
}

export const AdminAnnouncementsScreen: React.FC<AdminAnnouncementsScreenProps> = ({
  navigation,
  route,
}) => {
  const { conferenceEditionId } = route.params;
  const { selectedMembership } = useAuth();

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminAnnouncements}
      screenTitle="Announcements"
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
      <AdminAnnouncementsContent navigation={navigation} route={route} />
    </StaffAccessGuard>
  );
};

const AdminAnnouncementsContent: React.FC<AdminAnnouncementsScreenProps> = ({
  navigation,
  route,
}) => {
  const { colors, typography, isDark } = useAppTheme();
  const styles = createStyles(colors, typography, isDark);
  const { conferenceEditionId } = route.params;
  const { memberships } = useAuth();
  const { hasPermission, refreshPermissions } = useStaffPermissions();

  const canRead =
    hasPermission('announcement.admin.read') || hasPermission('announcement.manage');
  const canCreate =
    hasPermission('announcement.create') || hasPermission('announcement.manage');

  const activeConference = memberships.find(
    (m) => m.conferenceEditionId === conferenceEditionId,
  )?.conference;
  const timezone = activeConference?.timezone || 'UTC';

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<AnnouncementStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<AnnouncementPriority | ''>('');
  const [fromDateInput, setFromDateInput] = useState('');
  const [toDateInput, setToDateInput] = useState('');
  const [appliedFromIso, setAppliedFromIso] = useState<string | undefined>(undefined);
  const [appliedToIso, setAppliedToIso] = useState<string | undefined>(undefined);
  const [dateError, setDateError] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setSearchQuery('');
    setStatusFilter('');
    setPriorityFilter('');
    setFromDateInput('');
    setToDateInput('');
    setAppliedFromIso(undefined);
    setAppliedToIso(undefined);
    setDateError(null);
    setPage(1);
  }, [conferenceEditionId]);

  const queryFilters = useMemo(
    () => ({
      page,
      limit: 20,
      q: searchQuery.trim() || undefined,
      status: statusFilter || undefined,
      priority: priorityFilter || undefined,
      publishedFrom: appliedFromIso,
      publishedTo: appliedToIso,
    }),
    [page, searchQuery, statusFilter, priorityFilter, appliedFromIso, appliedToIso],
  );

  const {
    data,
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin', 'announcements', conferenceEditionId, queryFilters],
    queryFn: () => adminAnnouncementsApi.list(conferenceEditionId, queryFilters),
    enabled: Boolean(conferenceEditionId && canRead),
  });

  useEffect(() => {
    const status = (error as { response?: { status?: number } } | null)?.response?.status;
    if (status === 403) {
      void refreshPermissions();
    }
  }, [error, refreshPermissions]);

  const handleApplyDates = () => {
    const f = fromDateInput.trim();
    const t = toDateInput.trim();
    if (f && !DATE_RE.test(f)) {
      setDateError('From date must be YYYY-MM-DD.');
      return;
    }
    if (t && !DATE_RE.test(t)) {
      setDateError('To date must be YYYY-MM-DD.');
      return;
    }
    if (f && t && f > t) {
      setDateError('Published From must be on or before Published To.');
      return;
    }
    setDateError(null);
    setAppliedFromIso(f ? new Date(`${f}T00:00:00.000Z`).toISOString() : undefined);
    setAppliedToIso(
      t ? new Date(new Date(`${t}T00:00:00.000Z`).getTime() + 86_399_999).toISOString() : undefined,
    );
    setPage(1);
  };

  const renderHeader = () => {
    const metrics = data?.metrics;
    return (
      <View style={styles.listHeader}>
        {/* Server-side aggregate metrics */}
        <View style={styles.metricsGrid}>
          {[
            { label: 'TOTAL', value: metrics?.total },
            { label: 'DRAFT', value: metrics?.draft },
            { label: 'SCHEDULED', value: metrics?.scheduled },
            { label: 'PUBLISHED', value: metrics?.published },
            { label: 'ARCHIVED', value: metrics?.archived },
            { label: 'UNREAD', value: metrics?.unreadRecipients },
          ].map((item) => (
            <Card key={item.label} style={styles.metricCard}>
              <Text style={styles.metricLabel}>{item.label}</Text>
              <Text style={styles.metricValue}>
                {isLoading ? '—' : Number(item.value ?? 0)}
              </Text>
            </Card>
          ))}
        </View>

        {/* Filters */}
        <Card style={styles.filterCard}>
          <Input
            value={searchQuery}
            onChangeText={(txt) => {
              setSearchQuery(txt);
              setPage(1);
            }}
            placeholder="Search title, summary, or content..."
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Text style={styles.filterSectionLabel}>STATUS</Text>
          <View style={styles.chipsRow}>
            {(['', 'DRAFT', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED', 'CANCELLED'] as const).map(
              (status) => {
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
              },
            )}
          </View>

          <Text style={styles.filterSectionLabel}>PRIORITY</Text>
          <View style={styles.chipsRow}>
            {(['', 'NORMAL', 'IMPORTANT', 'URGENT'] as const).map((priority) => {
              const active = priorityFilter === priority;
              return (
                <TouchableOpacity
                  key={priority || 'ALL_P'}
                  activeOpacity={0.75}
                  onPress={() => {
                    setPriorityFilter(priority);
                    setPage(1);
                  }}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {priority || 'ALL'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.filterSectionLabel}>PUBLISHED DATE WINDOW (OPTIONAL)</Text>
          <View style={styles.dateInputsRow}>
            <View style={styles.dateInputWrap}>
              <Input
                value={fromDateInput}
                onChangeText={setFromDateInput}
                placeholder="From YYYY-MM-DD"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
            <View style={styles.dateInputWrap}>
              <Input
                value={toDateInput}
                onChangeText={setToDateInput}
                placeholder="To YYYY-MM-DD"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
          </View>
          {dateError && <Text style={styles.errorText}>{dateError}</Text>}
          <View style={styles.dateActionsRow}>
            <Button
              title="Apply Dates"
              variant="outline"
              onPress={handleApplyDates}
              style={styles.halfBtn}
            />
            <Button
              title="Clear Filters"
              variant="secondary"
              onPress={() => {
                setSearchQuery('');
                setStatusFilter('');
                setPriorityFilter('');
                setFromDateInput('');
                setToDateInput('');
                setAppliedFromIso(undefined);
                setAppliedToIso(undefined);
                setDateError(null);
                setPage(1);
              }}
              style={styles.halfBtn}
            />
          </View>
        </Card>
      </View>
    );
  };

  const renderItem = ({ item }: { item: AdminAnnouncementRecord }) => {
    const audienceSummary = item.audiences.map((a) => AUDIENCE_LABELS[a]).join(', ');
    const trackNames = item.tracks.map((t) => t.name).join(', ');
    const timingLabel =
      item.status === 'SCHEDULED' && item.scheduledAt
        ? `Scheduled: ${formatDateTime(item.scheduledAt, timezone)} (${timezone})`
        : item.publishedAt
          ? `Published: ${formatDateTime(item.publishedAt, timezone)} (${timezone})`
          : `Created: ${formatDateTime(item.createdAt, timezone)}`;

    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() =>
          navigation.navigate('AdminAnnouncementDetail', {
            conferenceEditionId,
            announcementId: item.id,
          })
        }
        style={styles.itemTouch}
      >
        <Card style={styles.itemCard}>
          <View style={styles.itemTopRow}>
            <Badge label={item.status} variant={STATUS_VARIANTS[item.status]} />
            <PriorityBadge priority={item.priority} />
          </View>

          <Text style={styles.itemTitle} numberOfLines={2}>
            {item.title}
          </Text>

          <Text style={styles.itemPreview} numberOfLines={2}>
            {item.summary || item.body}
          </Text>

          <Text style={styles.itemMeta}>Audience: {audienceSummary || '—'}</Text>
          {Boolean(trackNames) && (
            <Text style={styles.itemMeta}>Tracks: {trackNames}</Text>
          )}
          <Text style={styles.itemMeta}>{timingLabel}</Text>
          {Boolean(item.authorName) && (
            <Text style={styles.itemMeta}>Author: {item.authorName}</Text>
          )}
        </Card>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header
        title="Announcements"
        subtitle={activeConference?.editionCode || 'Admin directory'}
        onBack={() => navigation.goBack()}
        rightAction={
          canCreate
            ? {
                label: '+ New',
                onPress: () =>
                  navigation.navigate('AdminAnnouncementForm', {
                    conferenceEditionId,
                    mode: 'create',
                  }),
              }
            : undefined
        }
      />

      {error ? (
        <View style={styles.centerBox}>
          <Text style={styles.errorTitle}>Failed to Load Announcements</Text>
          <Text style={styles.errorText}>
            {(error as any)?.response?.data?.message ||
              (error as Error)?.message ||
              'Unable to load announcements right now.'}
          </Text>
          <Button
            title="Retry"
            variant="primary"
            onPress={() => {
              void refetch();
            }}
            style={styles.retryBtn}
          />
        </View>
      ) : (
        <FlatList
          data={data?.announcements ?? []}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refetch();
              }}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            isLoading ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={styles.mutedText}>Loading announcements...</Text>
              </View>
            ) : (
              <Card style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No Announcements Found</Text>
                <Text style={styles.mutedText}>
                  Create a draft announcement or adjust your filters.
                </Text>
              </Card>
            )
          }
          ListFooterComponent={
            data && data.pagination.totalPages > 1 ? (
              <View style={styles.paginationRow}>
                <Button
                  title="Previous"
                  variant="outline"
                  disabled={page <= 1}
                  onPress={() => setPage((p) => Math.max(1, p - 1))}
                  style={styles.halfBtn}
                />
                <Text style={styles.paginationLabel}>
                  Page {data.pagination.page} / {data.pagination.totalPages} ({data.pagination.total})
                </Text>
                <Button
                  title="Next"
                  variant="outline"
                  disabled={page >= data.pagination.totalPages}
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
    listContent: {
      padding: spacing.md,
      paddingBottom: spacing.huge,
    },
    listHeader: {
      gap: spacing.md,
      marginBottom: spacing.md,
    },
    metricsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    metricCard: {
      width: '31.5%',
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
    filterCard: {
      padding: spacing.md,
      borderRadius: borderRadius.lg,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#eef2f6',
      gap: spacing.xs,
    },
    filterSectionLabel: {
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.7,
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
    dateInputsRow: {
      flexDirection: 'row',
      gap: spacing.xs,
    },
    dateInputWrap: {
      flex: 1,
    },
    dateActionsRow: {
      flexDirection: 'row',
      gap: spacing.xs,
      marginTop: spacing.xs,
    },
    halfBtn: {
      flex: 1,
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
    itemPreview: {
      ...typography.bodySecondary,
      color: colors.textSecondary,
    },
    itemMeta: {
      ...typography.caption,
      color: colors.textMuted,
      marginTop: 2,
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
    retryBtn: {
      minWidth: 140,
      marginTop: spacing.xs,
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
