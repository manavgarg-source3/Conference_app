import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  ScrollView,
  Share,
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
  StaffAccessGuard,
} from '../../components';
import { adminParticipantsApi } from '../../api/admin-participants.api';
import { useAuth } from '../../features/auth/AuthContext';
import { useStaffPermissions } from '../../features/auth/PermissionContext';
import { STAFF_ROUTE_REQUIRED_PERMISSIONS } from '../../navigation/staff-navigation';
import {
  extractParticipantApiError,
  getAccountStatusBadgeVariant,
  getActivationStatusBadgeVariant,
  getMembershipStatusBadgeVariant,
  getParticipantInitials,
} from '../../features/participants/participant-ui';
import {
  borderRadius,
  spacing,
  useAppTheme,
  type ThemeColors,
  type ThemeTypography,
} from '../../theme';
import type { RootStackParamList } from '../../types/navigation';
import type {
  MembershipStatus,
  ParticipantAccountStatus,
  ParticipantActivationStatus,
  ParticipantDirectoryFilters,
  ParticipantDirectoryRecord,
} from '../../types/participants';

type StaffParticipantsRouteProp = RouteProp<RootStackParamList, 'StaffParticipants'>;
type NavProp = NativeStackNavigationProp<RootStackParamList>;

const MEMBERSHIP_STATUS_OPTIONS: ReadonlyArray<{
  value?: MembershipStatus;
  label: string;
}> = [
  { value: undefined, label: 'All' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const ACCOUNT_STATUS_OPTIONS: ReadonlyArray<{
  value?: ParticipantAccountStatus;
  label: string;
}> = [
  { value: undefined, label: 'All Accounts' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'LOCKED', label: 'Locked' },
];

const ACTIVATION_STATUS_OPTIONS: ReadonlyArray<{
  value?: ParticipantActivationStatus;
  label: string;
}> = [
  { value: undefined, label: 'All Activation' },
  { value: 'ACTIVATED', label: 'Activated' },
  { value: 'PENDING', label: 'Pending' },
];

const SORT_OPTIONS: ReadonlyArray<{
  sortBy?: 'createdAt' | 'name' | 'registrationId';
  sortOrder?: 'asc' | 'desc';
  label: string;
}> = [
  { sortBy: undefined, sortOrder: undefined, label: 'Newest' },
  { sortBy: 'name', sortOrder: 'asc', label: 'Name A–Z' },
  { sortBy: 'registrationId', sortOrder: 'asc', label: 'Reg ID A–Z' },
];

const StaffParticipantsContent: React.FC<{ conferenceEditionId: string }> = ({
  conferenceEditionId,
}) => {
  const navigation = useNavigation<NavProp>();
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { hasPermission, refreshPermissions } = useStaffPermissions();

  const canRead = hasPermission('participant.read');
  const canCreate = hasPermission('participant.create');
  const canExport = hasPermission('participant.export');

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [membershipStatus, setMembershipStatus] = useState<MembershipStatus | undefined>();
  const [accountStatus, setAccountStatus] = useState<ParticipantAccountStatus | undefined>();
  const [activationStatus, setActivationStatus] = useState<ParticipantActivationStatus | undefined>();
  const [category, setCategory] = useState<string | undefined>();
  const [sortBy, setSortBy] = useState<'createdAt' | 'name' | 'registrationId' | undefined>();
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc' | undefined>();
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<'csv' | 'pdf' | null>(null);

  const limit = 20;

  // Reset filters cleanly on conference edition switch
  useEffect(() => {
    setSearchInput('');
    setAppliedSearch('');
    setPage(1);
    setMembershipStatus(undefined);
    setAccountStatus(undefined);
    setActivationStatus(undefined);
    setCategory(undefined);
    setSortBy(undefined);
    setSortOrder(undefined);
    setShowMoreFilters(false);
  }, [conferenceEditionId]);

  const queryParams: ParticipantDirectoryFilters = {
    page,
    limit,
    search: appliedSearch,
    ...(membershipStatus ? { membershipStatus } : {}),
    ...(accountStatus ? { accountStatus } : {}),
    ...(activationStatus ? { activationStatus } : {}),
    ...(category ? { category } : {}),
    ...(sortBy ? { sortBy } : {}),
    ...(sortOrder ? { sortOrder } : {}),
  };

  const {
    data,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ['staff-participants', conferenceEditionId, queryParams],
    queryFn: () => adminParticipantsApi.listParticipants(conferenceEditionId, queryParams),
    enabled: Boolean(conferenceEditionId && canRead),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['staff-participant-categories', conferenceEditionId],
    queryFn: () =>
      adminParticipantsApi.listCategories
        ? adminParticipantsApi.listCategories(conferenceEditionId, { includeInactive: false })
        : Promise.resolve([]),
    enabled: Boolean(conferenceEditionId && canRead && showMoreFilters),
  });

  // Detect backend 403 permission changes and refresh effective permissions without logging out
  useEffect(() => {
    const status = (error as { response?: { status?: number } } | null)?.response?.status;
    if (status === 403) {
      void refreshPermissions();
    }
  }, [error, refreshPermissions]);

  const handleApplySearch = () => {
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setAppliedSearch('');
    setPage(1);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setAppliedSearch('');
    setPage(1);
    setMembershipStatus(undefined);
    setAccountStatus(undefined);
    setActivationStatus(undefined);
    setCategory(undefined);
    setSortBy(undefined);
    setSortOrder(undefined);
  };

  const handleExport = async (format: 'csv' | 'pdf') => {
    if (!canExport || exportingFormat !== null) return;
    setExportingFormat(format);
    try {
      if (format === 'csv') {
        const result = await adminParticipantsApi.exportCsv(conferenceEditionId, queryParams);
        await Share.share({
          title: result.filename,
          message: result.content,
        });
      } else {
        const result = await adminParticipantsApi.exportPdf(conferenceEditionId, queryParams);
        await Share.share({
          title: result.filename,
          message: `Participant PDF export ready: ${result.filename} (${Math.max(1, Math.round(result.byteLength / 1024))} KB)`,
          url: `data:application/pdf;base64,${result.base64}`,
        });
      }
    } catch (err) {
      const parsed = extractParticipantApiError(err, `Failed to export ${format.toUpperCase()}.`);
      if (parsed.status === 403) void refreshPermissions();
      Alert.alert('Export Failed', parsed.message);
    } finally {
      setExportingFormat(null);
    }
  };

  const hasActiveFilters = Boolean(
    appliedSearch ||
      membershipStatus ||
      accountStatus ||
      activationStatus ||
      category ||
      sortBy
  );
  const extraFilterCount = [accountStatus, activationStatus, category, sortBy].filter(Boolean).length;

  const participants = data?.participants ?? [];
  const pagination = data?.pagination;
  const apiStatus = (error as { response?: { status?: number } } | null)?.response?.status;

  const renderParticipant = ({ item }: { item: ParticipantDirectoryRecord }) => {
    const orgLine = [item.designation, item.affiliation].filter(Boolean).join(' · ');

    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() =>
          navigation.navigate('StaffParticipantDetail', {
            conferenceEditionId,
            membershipId: item.membershipId,
          })
        }
        testID={`participant-row-${item.participantId}`}
      >
        <Card variant="outlined" style={styles.participantCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarInitials}>{getParticipantInitials(item.name)}</Text>
            </View>

            <View style={styles.cardTitleGroup}>
              <View style={styles.titleTopRow}>
                <Text style={styles.participantName} numberOfLines={2}>
                  {item.name}
                </Text>
                <Badge
                  label={item.membershipStatus}
                  variant={getMembershipStatusBadgeVariant(item.membershipStatus)}
                />
              </View>
              {orgLine ? (
                <Text style={styles.orgLine} numberOfLines={1}>
                  {orgLine}
                </Text>
              ) : null}
              <Text style={styles.participantEmail} numberOfLines={1}>
                {item.email}
                {item.phone ? ` · ${item.phone}` : ''}
              </Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <Text style={styles.metaText}>Reg ID: {item.registrationId}</Text>
            {item.participantCategory ? (
              <Badge label={item.participantCategory} variant="primary" />
            ) : null}
            {item.activationStatus ? (
              <Badge
                label={item.activationStatus}
                variant={getActivationStatusBadgeVariant(item.activationStatus)}
              />
            ) : null}
            {item.accountStatus && item.accountStatus !== item.membershipStatus ? (
              <Badge
                label={`Account: ${item.accountStatus}`}
                variant={getAccountStatusBadgeVariant(item.accountStatus)}
              />
            ) : null}
          </View>
        </Card>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>← Back</Text>
        </TouchableOpacity>
        <View style={styles.titleBlock}>
          <Text style={styles.screenTitle}>Participants</Text>
          {pagination ? (
            <Text style={styles.countSubtext}>
              {pagination.total} participant{pagination.total === 1 ? '' : 's'}
            </Text>
          ) : null}
        </View>
        {canCreate ? (
          <TouchableOpacity
            onPress={() =>
              navigation.navigate('StaffParticipantForm', {
                conferenceEditionId,
                mode: 'create',
              })
            }
            style={styles.addBtn}
            testID="staff-participants-add-btn"
          >
            <Text style={styles.addBtnText}>+ Add</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.readOnlyBadge} testID="staff-participants-readonly-badge">
            <Text style={styles.readOnlyBadgeText}>Read-Only</Text>
          </View>
        )}
      </View>

      {/* Permission-Gated Export Bar */}
      {canExport && (
        <View style={styles.exportRow} testID="participants-export-bar">
          <Button
            title={exportingFormat === 'csv' ? 'Exporting CSV...' : 'Export CSV'}
            variant="outline"
            disabled={exportingFormat !== null}
            isLoading={exportingFormat === 'csv'}
            onPress={() => void handleExport('csv')}
            style={styles.exportBtn}
            testID="participants-export-csv-btn"
          />
          <Button
            title={exportingFormat === 'pdf' ? 'Exporting PDF...' : 'Export PDF'}
            variant="outline"
            disabled={exportingFormat !== null}
            isLoading={exportingFormat === 'pdf'}
            onPress={() => void handleExport('pdf')}
            style={styles.exportBtn}
            testID="participants-export-pdf-btn"
          />
        </View>
      )}

      {/* Search & Filter Strip */}
      <View style={styles.searchSection}>
        <View style={styles.searchBar}>
          <TextInput
            value={searchInput}
            onChangeText={setSearchInput}
            placeholder="Search name, email, or registration ID"
            placeholderTextColor={colors.textMuted}
            onSubmitEditing={handleApplySearch}
            returnKeyType="search"
            style={styles.searchInput}
            testID="participant-search-input"
          />
          {searchInput.length > 0 ? (
            <TouchableOpacity
              onPress={handleClearSearch}
              style={styles.clearSearchBtn}
              accessibilityLabel="Clear search"
            >
              <Text style={styles.clearSearchText}>✕</Text>
            </TouchableOpacity>
          ) : null}
          <Button
            title="Search"
            variant="secondary"
            onPress={handleApplySearch}
            testID="participant-search-btn"
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {MEMBERSHIP_STATUS_OPTIONS.map((opt) => {
            const active = membershipStatus === opt.value;
            return (
              <TouchableOpacity
                key={opt.label}
                onPress={() => {
                  setMembershipStatus(opt.value);
                  setPage(1);
                }}
                style={[styles.filterChip, active && styles.filterChipActive]}
                testID={`participant-status-filter-${opt.value ?? 'ALL'}`}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}

          <TouchableOpacity
            onPress={() => setShowMoreFilters((prev) => !prev)}
            style={[
              styles.filterChip,
              (showMoreFilters || extraFilterCount > 0) && styles.filterChipActive,
            ]}
            testID="participant-more-filters-btn"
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
          <Card variant="outlined" style={styles.moreFiltersCard} testID="participant-more-filters-panel">
            <Text style={styles.filterGroupLabel}>Account Status</Text>
            <View style={styles.wrapChipsRow}>
              {ACCOUNT_STATUS_OPTIONS.map((opt) => {
                const active = accountStatus === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.label}
                    onPress={() => {
                      setAccountStatus(opt.value);
                      setPage(1);
                    }}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.filterGroupLabel}>Activation Status</Text>
            <View style={styles.wrapChipsRow}>
              {ACTIVATION_STATUS_OPTIONS.map((opt) => {
                const active = activationStatus === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.label}
                    onPress={() => {
                      setActivationStatus(opt.value);
                      setPage(1);
                    }}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {categories.length > 0 && (
              <>
                <Text style={styles.filterGroupLabel}>Category</Text>
                <View style={styles.wrapChipsRow}>
                  <TouchableOpacity
                    onPress={() => {
                      setCategory(undefined);
                      setPage(1);
                    }}
                    style={[styles.filterChip, !category && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, !category && styles.filterChipTextActive]}>
                      All Categories
                    </Text>
                  </TouchableOpacity>
                  {categories.map((cat) => {
                    const active = category === cat.name;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        onPress={() => {
                          setCategory(cat.name);
                          setPage(1);
                        }}
                        style={[styles.filterChip, active && styles.filterChipActive]}
                      >
                        <Text
                          style={[styles.filterChipText, active && styles.filterChipTextActive]}
                        >
                          {cat.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            <Text style={styles.filterGroupLabel}>Sort</Text>
            <View style={styles.wrapChipsRow}>
              {SORT_OPTIONS.map((opt) => {
                const active = sortBy === opt.sortBy && sortOrder === opt.sortOrder;
                return (
                  <TouchableOpacity
                    key={opt.label}
                    onPress={() => {
                      setSortBy(opt.sortBy);
                      setSortOrder(opt.sortOrder);
                      setPage(1);
                    }}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                      {opt.label}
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
                testID="participant-reset-filters-btn"
              />
            )}
          </Card>
        )}
      </View>

      {isLoading ? (
        <View style={styles.centered} testID="participants-loading-state">
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.helperText}>Loading participants...</Text>
        </View>
      ) : error ? (
        <Card variant="outlined" style={styles.errorCard} testID="participants-error-state">
          <Text style={styles.errorTitle}>
            {apiStatus === 403 ? 'Access Restricted' : 'Failed to load participants'}
          </Text>
          <Text style={styles.helperText}>
            {apiStatus === 403
              ? 'Backend denied access to this participant list. Your permissions have been refreshed.'
              : 'Please check your connection and try again.'}
          </Text>
          <Button
            title="Retry"
            variant="outline"
            onPress={() => void refetch()}
            testID="participants-retry-btn"
          />
        </Card>
      ) : (
        <FlatList
          data={participants}
          keyExtractor={(item) => item.membershipId || item.participantId}
          renderItem={renderParticipant}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={isFetching && !isLoading}
              onRefresh={() => void refetch()}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <Card variant="outlined" style={styles.emptyCard} testID="participants-empty-state">
              <Text style={styles.emptyTitle}>
                {hasActiveFilters ? 'No Matching Participants' : 'No Participants Registered'}
              </Text>
              <Text style={styles.helperText}>
                {hasActiveFilters
                  ? 'Clear your search or filters to see other participants.'
                  : 'Add or invite participants to build the attendee directory.'}
              </Text>
              {hasActiveFilters ? (
                <Button title="Clear Filters" variant="outline" onPress={handleResetFilters} />
              ) : canCreate ? (
                <Button
                  title="Add First Participant"
                  variant="primary"
                  onPress={() =>
                    navigation.navigate('StaffParticipantForm', {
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
              <View style={styles.paginationRow} testID="participants-pagination">
                <Button
                  title="Previous"
                  variant="outline"
                  disabled={page <= 1}
                  onPress={() => setPage((p) => Math.max(1, p - 1))}
                />
                <Text style={styles.paginationText}>
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total})
                </Text>
                <Button
                  title="Next"
                  variant="outline"
                  disabled={page >= pagination.totalPages}
                  onPress={() => setPage((p) => p + 1)}
                />
              </View>
            ) : pagination ? (
              <Text style={styles.totalCountText}>Total participants: {pagination.total}</Text>
            ) : undefined
          }
        />
      )}
    </SafeAreaView>
  );
};

export const StaffParticipantsScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<StaffParticipantsRouteProp>();
  const { conferenceEditionId } = route.params;
  const { selectedMembership } = useAuth();

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.StaffParticipants}
      screenTitle="Participants"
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
      <StaffParticipantsContent conferenceEditionId={conferenceEditionId} />
    </StaffAccessGuard>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      backgroundColor: colors.surface,
    },
    backBtn: {
      paddingVertical: spacing.xs,
      paddingRight: spacing.sm,
      minHeight: 40,
      justifyContent: 'center',
    },
    backBtnText: {
      ...typography.body,
      color: colors.primary,
      fontWeight: '600',
    },
    titleBlock: {
      alignItems: 'center',
    },
    screenTitle: {
      ...typography.h3,
      color: colors.textPrimary,
    },
    countSubtext: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    addBtn: {
      backgroundColor: colors.primary,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      borderRadius: borderRadius.md,
      minHeight: 36,
      justifyContent: 'center',
    },
    addBtnText: {
      ...typography.caption,
      color: colors.textInverse,
      fontWeight: '700',
    },
    readOnlyBadge: {
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
      borderRadius: borderRadius.sm,
    },
    readOnlyBadgeText: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    exportRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
    },
    exportBtn: {
      flex: 1,
    },
    searchSection: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      paddingBottom: spacing.xs,
      gap: spacing.sm,
    },
    searchBar: {
      flexDirection: 'row',
      gap: spacing.xs,
      alignItems: 'center',
    },
    searchInput: {
      flex: 1,
      minHeight: 44,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: borderRadius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      color: colors.textPrimary,
      backgroundColor: colors.surface,
    },
    clearSearchBtn: {
      minHeight: 44,
      minWidth: 32,
      justifyContent: 'center',
      alignItems: 'center',
    },
    clearSearchText: {
      ...typography.body,
      color: colors.textMuted,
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
    listContent: {
      padding: spacing.lg,
      gap: spacing.md,
      paddingBottom: spacing.huge,
    },
    participantCard: {
      padding: spacing.md,
      gap: spacing.sm,
    },
    cardHeaderRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.md,
    },
    avatarCircle: {
      width: 44,
      height: 44,
      borderRadius: borderRadius.md,
      backgroundColor: colors.primaryLight,
      justifyContent: 'center',
      alignItems: 'center',
    },
    avatarInitials: {
      ...typography.bodySecondary,
      fontWeight: '700',
      color: colors.primary,
    },
    cardTitleGroup: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    titleTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: spacing.xs,
    },
    participantName: {
      ...typography.body,
      fontWeight: '700',
      color: colors.textPrimary,
      flex: 1,
    },
    orgLine: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    participantEmail: {
      ...typography.caption,
      color: colors.textMuted,
    },
    metaRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: spacing.xs,
    },
    metaText: {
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
    totalCountText: {
      ...typography.caption,
      color: colors.textMuted,
      textAlign: 'center',
      marginTop: spacing.sm,
    },
  });
