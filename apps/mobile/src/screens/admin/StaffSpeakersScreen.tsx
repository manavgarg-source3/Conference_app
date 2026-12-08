import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import {
  AppText as Text,
  AppTextInput as TextInput,
  Badge,
  Button,
  Card,
  Header,
  StaffAccessGuard,
} from '../../components';
import { adminSpeakersApi } from '../../api/admin-speakers.api';
import { useAuth } from '../../features/auth/AuthContext';
import { useStaffPermissions } from '../../features/auth/PermissionContext';
import { STAFF_ROUTE_REQUIRED_PERMISSIONS } from '../../navigation/staff-navigation';
import {
  getSpeakerInitials,
  getSpeakerStatusBadgeVariant,
  SPEAKER_STATUS_LABELS,
} from '../../features/speakers/speaker-ui';
import {
  borderRadius,
  spacing,
  useAppTheme,
  type ThemeColors,
  type ThemeTypography,
} from '../../theme';
import type { RootStackParamList } from '../../types/navigation';
import type {
  SpeakerAccountStatus,
  SpeakerDirectoryFilters,
  SpeakerRecord,
  SpeakerStatus,
} from '../../types/speakers';

type StaffSpeakersRouteProp = RouteProp<RootStackParamList, 'StaffSpeakers'>;
type NavProp = NativeStackNavigationProp<RootStackParamList>;

const STATUS_FILTER_OPTIONS: ReadonlyArray<{ value?: SpeakerStatus; label: string }> = [
  { value: undefined, label: 'All' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'INVITED', label: 'Invited' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'DECLINED', label: 'Declined' },
  { value: 'WITHDRAWN', label: 'Withdrawn' },
];

const SESSION_FILTER_OPTIONS: ReadonlyArray<{
  value?: 'ASSIGNED' | 'UNASSIGNED';
  label: string;
}> = [
  { value: undefined, label: 'All Sessions' },
  { value: 'ASSIGNED', label: 'Assigned' },
  { value: 'UNASSIGNED', label: 'Unassigned' },
];

const ACCOUNT_STATUS_OPTIONS: ReadonlyArray<{
  value?: SpeakerAccountStatus;
  label: string;
}> = [
  { value: undefined, label: 'All Accounts' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'SUSPENDED', label: 'Suspended' },
];

const SORT_OPTIONS: ReadonlyArray<{
  sortBy: NonNullable<SpeakerDirectoryFilters['sortBy']>;
  sortOrder: NonNullable<SpeakerDirectoryFilters['sortOrder']>;
  label: string;
}> = [
  { sortBy: 'createdAt', sortOrder: 'desc', label: 'Newest' },
  { sortBy: 'name', sortOrder: 'asc', label: 'Name A–Z' },
  { sortBy: 'displayName', sortOrder: 'asc', label: 'Display A–Z' },
  { sortBy: 'status', sortOrder: 'asc', label: 'Status' },
];

const DEFAULT_FILTERS: SpeakerDirectoryFilters = {
  page: 1,
  limit: 20,
  sortBy: 'createdAt',
  sortOrder: 'desc',
};

const StaffSpeakersContent: React.FC<{ conferenceEditionId: string }> = ({
  conferenceEditionId,
}) => {
  const navigation = useNavigation<NavProp>();
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { hasAnyPermission, refreshPermissions } = useStaffPermissions();

  const canRead = hasAnyPermission(['speaker.read', 'speaker.manage']);
  const canCreate = hasAnyPermission(['speaker.create', 'speaker.manage']);

  const [filters, setFilters] = useState<SpeakerDirectoryFilters>(DEFAULT_FILTERS);
  const [searchInput, setSearchInput] = useState('');
  const [countryInput, setCountryInput] = useState('');
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  // Reset filters cleanly if conference edition context changes
  useEffect(() => {
    setFilters(DEFAULT_FILTERS);
    setSearchInput('');
    setCountryInput('');
    setShowMoreFilters(false);
  }, [conferenceEditionId]);

  const {
    data: overviewData,
    refetch: refetchOverview,
  } = useQuery({
    queryKey: ['staff-speakers-overview', conferenceEditionId],
    queryFn: () => adminSpeakersApi.getOverview(conferenceEditionId),
    enabled: Boolean(conferenceEditionId && canRead),
  });

  const {
    data,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ['staff-speakers', conferenceEditionId, filters],
    queryFn: () => adminSpeakersApi.listSpeakers(conferenceEditionId, filters),
    enabled: Boolean(conferenceEditionId && canRead),
  });

  useEffect(() => {
    const status = (error as { response?: { status?: number } } | null)?.response?.status;
    if (status === 403) {
      void refreshPermissions();
    }
  }, [error, refreshPermissions]);

  const handleApplySearch = () => {
    const trimmed = searchInput.trim();
    setFilters((prev) => ({
      ...prev,
      search: trimmed || undefined,
      page: 1,
    }));
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setFilters((prev) => ({
      ...prev,
      search: undefined,
      page: 1,
    }));
  };

  const handleApplyCountry = () => {
    const trimmed = countryInput.trim();
    setFilters((prev) => ({
      ...prev,
      country: trimmed || undefined,
      page: 1,
    }));
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setCountryInput('');
    setFilters(DEFAULT_FILTERS);
  };

  const applyQuickKpiFilter = (patch: Partial<SpeakerDirectoryFilters>) => {
    setFilters((prev) => ({
      ...prev,
      status: undefined,
      invitationStatus: undefined,
      sessionFilter: undefined,
      accountStatus: undefined,
      missingProfile: undefined,
      ...patch,
      page: 1,
    }));
  };

  const hasActiveFilters = Boolean(
    filters.search ||
      filters.status ||
      filters.speakerType ||
      filters.country ||
      filters.invitationStatus ||
      filters.sessionFilter ||
      filters.accountStatus ||
      filters.missingProfile
  );

  const extraFilterCount = [
    filters.sessionFilter,
    filters.accountStatus,
    filters.country,
    filters.invitationStatus,
  ].filter(Boolean).length;

  const speakers = data?.speakers ?? [];
  const pagination = data?.pagination;
  const apiStatus = (error as { response?: { status?: number } } | null)?.response?.status;

  const renderSpeakerCard = ({ item }: { item: SpeakerRecord }) => {
    const primaryName = item.displayName || item.name;
    const roleLine = [item.designation, item.affiliation].filter(Boolean).join(' · ');
    const isRevoked =
      item.accountStatus === 'SUSPENDED' || item.membershipStatus === 'SUSPENDED';

    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() =>
          navigation.navigate('StaffSpeakerDetail', {
            conferenceEditionId,
            speakerId: item.id,
          })
        }
        testID={`speaker-card-${item.id}`}
      >
        <Card variant="outlined" style={styles.speakerCard}>
          <View style={styles.cardTopRow}>
            {item.photoUrl ? (
              <Image
                source={{ uri: item.photoUrl }}
                style={styles.avatarImage}
                accessibilityLabel={`${primaryName} photo`}
              />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitials}>{getSpeakerInitials(primaryName)}</Text>
              </View>
            )}

            <View style={styles.cardMain}>
              <View style={styles.nameRow}>
                <Text style={styles.speakerName} numberOfLines={2}>
                  {primaryName}
                </Text>
                <Badge
                  label={SPEAKER_STATUS_LABELS[item.status] ?? item.status}
                  variant={getSpeakerStatusBadgeVariant(item.status)}
                />
              </View>

              {roleLine ? (
                <Text style={styles.roleLine} numberOfLines={2}>
                  {roleLine}
                </Text>
              ) : null}

              <Text style={styles.emailText} numberOfLines={1}>
                {item.email}
              </Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <Text style={styles.regIdText}>{item.registrationId}</Text>
            {item.speakerType ? (
              <Badge label={item.speakerType} variant="neutral" />
            ) : null}
            <Badge
              label={`${item.assignedSessionsCount} session${item.assignedSessionsCount === 1 ? '' : 's'}`}
              variant="neutral"
            />
            {isRevoked ? <Badge label="Account Revoked" variant="error" /> : null}
          </View>
        </Card>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header
        title="Speakers"
        subtitle={
          pagination ? `${pagination.total} matching speaker${pagination.total === 1 ? '' : 's'}` : undefined
        }
        onBack={() => navigation.goBack()}
        rightAction={
          canCreate
            ? {
                label: '+ Add',
                onPress: () =>
                  navigation.navigate('StaffSpeakerForm', {
                    conferenceEditionId,
                    mode: 'create',
                  }),
              }
            : undefined
        }
      />

      {/* Compact Overview KPIs */}
      {overviewData?.kpis ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.kpiRow}
          style={styles.kpiScroll}
        >
          <TouchableOpacity
            style={[styles.kpiChip, !hasActiveFilters && styles.kpiChipActive]}
            onPress={() => applyQuickKpiFilter({})}
            testID="speaker-kpi-total"
          >
            <Text style={styles.kpiValue}>{overviewData.kpis.totalSpeakers}</Text>
            <Text style={styles.kpiLabel}>Total</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.kpiChip, filters.status === 'CONFIRMED' && styles.kpiChipActive]}
            onPress={() => applyQuickKpiFilter({ status: 'CONFIRMED' })}
            testID="speaker-kpi-confirmed"
          >
            <Text style={styles.kpiValue}>{overviewData.kpis.activeSpeakers}</Text>
            <Text style={styles.kpiLabel}>Confirmed</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.kpiChip, filters.invitationStatus === 'SENT' && styles.kpiChipActive]}
            onPress={() => applyQuickKpiFilter({ invitationStatus: 'SENT' })}
          >
            <Text style={styles.kpiValue}>{overviewData.kpis.pendingInvitations}</Text>
            <Text style={styles.kpiLabel}>Pending Invite</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.kpiChip, filters.sessionFilter === 'UNASSIGNED' && styles.kpiChipActive]}
            onPress={() => applyQuickKpiFilter({ sessionFilter: 'UNASSIGNED' })}
          >
            <Text style={styles.kpiValue}>{overviewData.kpis.speakersWithoutSessions}</Text>
            <Text style={styles.kpiLabel}>Unassigned</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.kpiChip, filters.accountStatus === 'SUSPENDED' && styles.kpiChipActive]}
            onPress={() => applyQuickKpiFilter({ accountStatus: 'SUSPENDED' })}
          >
            <Text style={styles.kpiValue}>{overviewData.kpis.revokedAccounts}</Text>
            <Text style={styles.kpiLabel}>Revoked</Text>
          </TouchableOpacity>
        </ScrollView>
      ) : null}

      {/* Search & Filter Trigger */}
      <View style={styles.searchSection}>
        <View style={styles.searchRow}>
          <TextInput
            value={searchInput}
            onChangeText={setSearchInput}
            placeholder="Search name, email, or Speaker ID"
            placeholderTextColor={colors.textMuted}
            onSubmitEditing={handleApplySearch}
            returnKeyType="search"
            style={styles.searchInput}
            testID="speaker-search-input"
          />
          {searchInput.length > 0 ? (
            <TouchableOpacity
              onPress={handleClearSearch}
              style={styles.clearIconBtn}
              accessibilityLabel="Clear search"
              testID="speaker-search-clear"
            >
              <Text style={styles.clearIconText}>✕</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            onPress={handleApplySearch}
            style={styles.searchActionBtn}
            testID="speaker-search-btn"
          >
            <Text style={styles.searchActionText}>Search</Text>
          </TouchableOpacity>
        </View>

        {/* Status Quick Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {STATUS_FILTER_OPTIONS.map((opt) => {
            const active = filters.status === opt.value;
            return (
              <TouchableOpacity
                key={opt.label}
                onPress={() =>
                  setFilters((prev) => ({
                    ...prev,
                    status: opt.value,
                    page: 1,
                  }))
                }
                style={[styles.filterChip, active && styles.filterChipActive]}
                testID={`speaker-status-filter-${opt.value ?? 'ALL'}`}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}

          <TouchableOpacity
            onPress={() => setShowMoreFilters((prev) => !prev)}
            style={[styles.filterChip, (showMoreFilters || extraFilterCount > 0) && styles.filterChipActive]}
            testID="speaker-more-filters-btn"
          >
            <Text
              style={[
                styles.filterChipText,
                (showMoreFilters || extraFilterCount > 0) && styles.filterChipTextActive,
              ]}
            >
              More{extraFilterCount > 0 ? ` (${extraFilterCount})` : ''}
            </Text>
          </TouchableOpacity>
        </ScrollView>

        {showMoreFilters && (
          <Card variant="outlined" style={styles.moreFiltersCard} testID="speaker-more-filters-panel">
            <Text style={styles.filterGroupLabel}>Session Assignment</Text>
            <View style={styles.wrapChipsRow}>
              {SESSION_FILTER_OPTIONS.map((opt) => {
                const active = filters.sessionFilter === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.label}
                    onPress={() =>
                      setFilters((prev) => ({ ...prev, sessionFilter: opt.value, page: 1 }))
                    }
                    style={[styles.filterChip, active && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.filterGroupLabel}>Account Status</Text>
            <View style={styles.wrapChipsRow}>
              {ACCOUNT_STATUS_OPTIONS.map((opt) => {
                const active = filters.accountStatus === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.label}
                    onPress={() =>
                      setFilters((prev) => ({ ...prev, accountStatus: opt.value, page: 1 }))
                    }
                    style={[styles.filterChip, active && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.filterGroupLabel}>Country & Sort</Text>
            <View style={styles.countryRow}>
              <TextInput
                value={countryInput}
                onChangeText={setCountryInput}
                placeholder="Country (e.g. India)"
                placeholderTextColor={colors.textMuted}
                onSubmitEditing={handleApplyCountry}
                style={styles.countryInput}
                testID="speaker-country-filter-input"
              />
              <TouchableOpacity onPress={handleApplyCountry} style={styles.searchActionBtn}>
                <Text style={styles.searchActionText}>Apply</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.wrapChipsRow}>
              {SORT_OPTIONS.map((opt) => {
                const active =
                  filters.sortBy === opt.sortBy && filters.sortOrder === opt.sortOrder;
                return (
                  <TouchableOpacity
                    key={opt.label}
                    onPress={() =>
                      setFilters((prev) => ({
                        ...prev,
                        sortBy: opt.sortBy,
                        sortOrder: opt.sortOrder,
                        page: 1,
                      }))
                    }
                    style={[styles.filterChip, active && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                      Sort: {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {hasActiveFilters && (
              <Button
                title="Reset All Filters"
                variant="outline"
                onPress={handleResetFilters}
                testID="speaker-reset-filters-btn"
              />
            )}
          </Card>
        )}
      </View>

      {/* Main Directory List */}
      {isLoading ? (
        <View style={styles.centered} testID="speakers-loading-state">
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.helperText}>Loading speakers...</Text>
        </View>
      ) : error ? (
        <Card variant="outlined" style={styles.errorCard} testID="speakers-error-state">
          <Text style={styles.errorTitle}>
            {apiStatus === 403 ? 'Access Restricted' : 'Could Not Load Speakers'}
          </Text>
          <Text style={styles.helperText}>
            {apiStatus === 403
              ? 'Backend denied access to the speaker directory. Your permissions have been refreshed.'
              : 'Please verify your network connection and try again.'}
          </Text>
          <Button
            title="Retry"
            variant="outline"
            onPress={() => {
              void refetch();
              void refetchOverview();
            }}
            testID="speakers-retry-btn"
          />
        </Card>
      ) : (
        <FlatList
          data={speakers}
          keyExtractor={(item) => item.id}
          renderItem={renderSpeakerCard}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={isFetching && !isLoading}
              onRefresh={() => {
                void refetch();
                void refetchOverview();
              }}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <Card variant="outlined" style={styles.emptyCard} testID="speakers-empty-state">
              <Text style={styles.emptyTitle}>
                {hasActiveFilters ? 'No Matching Speakers' : 'No Speakers Registered Yet'}
              </Text>
              <Text style={styles.helperText}>
                {hasActiveFilters
                  ? 'Try clearing your search or status filters to see other speakers.'
                  : 'Add or invite speakers to build the conference speaker roster.'}
              </Text>
              {hasActiveFilters ? (
                <Button title="Clear Filters" variant="outline" onPress={handleResetFilters} />
              ) : canCreate ? (
                <Button
                  title="Invite First Speaker"
                  variant="primary"
                  onPress={() =>
                    navigation.navigate('StaffSpeakerForm', {
                      conferenceEditionId,
                      mode: 'create',
                    })
                  }
                />
              ) : null}
            </Card>
          }
          ListFooterComponent={
            pagination && pagination.totalPages > 1 ? (
              <View style={styles.paginationRow} testID="speakers-pagination">
                <Button
                  title="Previous"
                  variant="outline"
                  disabled={(filters.page ?? 1) <= 1}
                  onPress={() =>
                    setFilters((prev) => ({
                      ...prev,
                      page: Math.max(1, (prev.page ?? 1) - 1),
                    }))
                  }
                />
                <Text style={styles.paginationText}>
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total})
                </Text>
                <Button
                  title="Next"
                  variant="outline"
                  disabled={(filters.page ?? 1) >= pagination.totalPages}
                  onPress={() =>
                    setFilters((prev) => ({
                      ...prev,
                      page: (prev.page ?? 1) + 1,
                    }))
                  }
                />
              </View>
            ) : undefined
          }
        />
      )}
    </SafeAreaView>
  );
};

export const StaffSpeakersScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<StaffSpeakersRouteProp>();
  const { conferenceEditionId } = route.params;
  const { selectedMembership } = useAuth();

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.StaffSpeakers}
      screenTitle="Speakers"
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
      <StaffSpeakersContent conferenceEditionId={conferenceEditionId} />
    </StaffAccessGuard>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    kpiScroll: {
      flexGrow: 0,
      maxHeight: 74,
    },
    kpiRow: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      paddingBottom: spacing.xs,
      gap: spacing.sm,
      alignItems: 'center',
    },
    kpiChip: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: borderRadius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      minWidth: 82,
      alignItems: 'center',
    },
    kpiChipActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
    },
    kpiValue: {
      ...typography.h3,
      fontSize: 16,
      color: colors.textPrimary,
    },
    kpiLabel: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textSecondary,
    },
    searchSection: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      paddingBottom: spacing.xs,
      gap: spacing.sm,
    },
    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    searchInput: {
      flex: 1,
      minHeight: 44,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: borderRadius.md,
      paddingHorizontal: spacing.md,
      color: colors.textPrimary,
      backgroundColor: colors.surface,
    },
    clearIconBtn: {
      minHeight: 44,
      minWidth: 36,
      justifyContent: 'center',
      alignItems: 'center',
    },
    clearIconText: {
      ...typography.body,
      color: colors.textMuted,
    },
    searchActionBtn: {
      minHeight: 44,
      paddingHorizontal: spacing.md,
      backgroundColor: colors.primary,
      borderRadius: borderRadius.md,
      justifyContent: 'center',
      alignItems: 'center',
    },
    searchActionText: {
      ...typography.caption,
      color: colors.textInverse,
      fontWeight: '700',
    },
    chipsRow: {
      gap: spacing.xs,
      paddingVertical: 2,
    },
    wrapChipsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    filterChip: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      borderRadius: borderRadius.full,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      minHeight: 34,
      justifyContent: 'center',
    },
    filterChipActive: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    filterChipText: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    filterChipTextActive: {
      color: colors.primary,
    },
    moreFiltersCard: {
      padding: spacing.md,
      gap: spacing.sm,
    },
    filterGroupLabel: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    countryRow: {
      flexDirection: 'row',
      gap: spacing.xs,
      alignItems: 'center',
    },
    countryInput: {
      flex: 1,
      minHeight: 42,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: borderRadius.md,
      paddingHorizontal: spacing.md,
      color: colors.textPrimary,
      backgroundColor: colors.background,
    },
    listContent: {
      padding: spacing.lg,
      gap: spacing.md,
      paddingBottom: spacing.huge,
    },
    speakerCard: {
      padding: spacing.md,
      gap: spacing.sm,
    },
    cardTopRow: {
      flexDirection: 'row',
      gap: spacing.md,
      alignItems: 'flex-start',
    },
    avatarImage: {
      width: 48,
      height: 48,
      borderRadius: borderRadius.md,
      backgroundColor: colors.surfaceSubtle,
    },
    avatarFallback: {
      width: 48,
      height: 48,
      borderRadius: borderRadius.md,
      backgroundColor: colors.primaryLight,
      justifyContent: 'center',
      alignItems: 'center',
    },
    avatarInitials: {
      ...typography.body,
      fontWeight: '700',
      color: colors.primary,
    },
    cardMain: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    nameRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: spacing.xs,
    },
    speakerName: {
      ...typography.body,
      fontWeight: '700',
      color: colors.textPrimary,
      flex: 1,
    },
    roleLine: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    emailText: {
      ...typography.caption,
      color: colors.textMuted,
    },
    metaRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: spacing.xs,
    },
    regIdText: {
      ...typography.caption,
      color: colors.primary,
      fontWeight: '700',
    },
    centered: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.xl,
    },
    helperText: {
      ...typography.body,
      color: colors.textSecondary,
      marginTop: spacing.xs,
      textAlign: 'center',
    },
    errorCard: {
      margin: spacing.lg,
      padding: spacing.lg,
      gap: spacing.sm,
    },
    errorTitle: {
      ...typography.h3,
      color: colors.error,
    },
    emptyCard: {
      padding: spacing.xl,
      alignItems: 'center',
      gap: spacing.sm,
    },
    emptyTitle: {
      ...typography.h3,
      color: colors.textPrimary,
      textAlign: 'center',
    },
    paginationRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: spacing.sm,
      gap: spacing.sm,
    },
    paginationText: {
      ...typography.caption,
      color: colors.textSecondary,
      flex: 1,
      textAlign: 'center',
    },
  });
