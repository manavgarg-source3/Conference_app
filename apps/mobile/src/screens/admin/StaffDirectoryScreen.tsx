import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AppText as Text,
  AppTextInput as TextInput,
  Badge,
  Button,
  Card,
  Header,
  StaffAccessGuard,
} from '../../components';
import { adminStaffApi } from '../../api/admin-staff.api';
import { useAuth } from '../../features/auth/AuthContext';
import { useStaffPermissions } from '../../features/auth/PermissionContext';
import {
  extractStaffApiError,
  formatStaffTierLabel,
  getStaffInitials,
  getStaffLifecycleBadge,
} from '../../features/staff/staff-ui';
import { STAFF_ROUTE_REQUIRED_PERMISSIONS } from '../../navigation/staff-navigation';
import {
  borderRadius,
  spacing,
  useAppTheme,
  type ThemeColors,
  type ThemeTypography,
} from '../../theme';
import type { RootStackParamList } from '../../types/navigation';
import type { StaffTier } from '../../types/permissions';
import {
  STAFF_TIERS,
  type StaffDirectoryItem,
  type StaffListFilters,
} from '../../types/staff';

type StaffDirectoryRouteProp = RouteProp<RootStackParamList, 'StaffDirectory'>;
type NavProp = NativeStackNavigationProp<RootStackParamList>;

const STATUS_OPTIONS: ReadonlyArray<{
  value: '' | 'ACTIVE' | 'PENDING' | 'INACTIVE';
  label: string;
}> = [
  { value: '', label: 'All' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'INACTIVE', label: 'Inactive' },
];

const SORT_BY_OPTIONS: ReadonlyArray<{
  value: NonNullable<StaffListFilters['sortBy']>;
  label: string;
}> = [
  { value: 'displayOrder', label: 'Display Order' },
  { value: 'name', label: 'Name' },
  { value: 'createdAt', label: 'Newest' },
  { value: 'registrationId', label: 'Staff ID' },
];

const StaffDirectoryContent: React.FC<{
  conferenceEditionId: string;
}> = ({ conferenceEditionId }) => {
  const navigation = useNavigation<NavProp>();
  const queryClient = useQueryClient();
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { user } = useAuth();
  const { hasPermission, refreshPermissions } = useStaffPermissions();

  const canCreate = hasPermission('staff.create');
  const canUpdate = hasPermission('staff.update');

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | 'ACTIVE' | 'PENDING' | 'INACTIVE'>('');
  const [tierFilter, setTierFilter] = useState<StaffTier | ''>('');
  const [roleFilter, setRoleFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [sortBy, setSortBy] = useState<NonNullable<StaffListFilters['sortBy']>>('displayOrder');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  const lastEditionRef = useRef(conferenceEditionId);
  const handledForbiddenRef = useRef(false);

  useEffect(() => {
    if (lastEditionRef.current !== conferenceEditionId) {
      lastEditionRef.current = conferenceEditionId;
      handledForbiddenRef.current = false;
      setSearchInput('');
      setAppliedSearch('');
      setStatusFilter('');
      setTierFilter('');
      setRoleFilter('');
      setDepartmentFilter('');
      setSortBy('displayOrder');
      setSortOrder('asc');
      setPage(1);
    }
  }, [conferenceEditionId]);

  const filters: StaffListFilters = useMemo(
    () => ({
      page,
      limit: 20,
      search: appliedSearch || undefined,
      status: statusFilter || undefined,
      tier: tierFilter || undefined,
      role: roleFilter || undefined,
      department: departmentFilter || undefined,
      sortBy,
      sortOrder,
    }),
    [appliedSearch, departmentFilter, page, roleFilter, sortBy, sortOrder, statusFilter, tierFilter]
  );

  const staffQuery = useQuery({
    queryKey: ['staff-directory', conferenceEditionId, filters],
    queryFn: () => adminStaffApi.listStaff(conferenceEditionId, filters),
    enabled: Boolean(conferenceEditionId),
    retry: false,
  });

  useEffect(() => {
    const err = staffQuery.error as { response?: { status?: number } } | null;
    if (err?.response?.status === 403 && !handledForbiddenRef.current) {
      handledForbiddenRef.current = true;
      void refreshPermissions();
    } else if (!staffQuery.error) {
      handledForbiddenRef.current = false;
    }
  }, [staffQuery.error, refreshPermissions]);

  const reorderMutation = useMutation({
    mutationFn: (items: Array<{ membershipId: string; displayOrder: number }>) =>
      adminStaffApi.reorderStaff(conferenceEditionId, items),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['staff-directory', conferenceEditionId],
      });
    },
    onError: (error) => {
      const parsed = extractStaffApiError(error, 'Failed to update staff display order.');
      if (parsed.status === 403) {
        void refreshPermissions();
      }
      Alert.alert('Reorder Failed', parsed.message);
    },
  });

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
    setStatusFilter('');
    setTierFilter('');
    setRoleFilter('');
    setDepartmentFilter('');
    setSortBy('displayOrder');
    setSortOrder('asc');
    setPage(1);
  };

  const hasActiveFilters = Boolean(
    appliedSearch ||
      statusFilter ||
      tierFilter ||
      roleFilter ||
      departmentFilter ||
      sortBy !== 'displayOrder' ||
      sortOrder !== 'asc'
  );

  const items = staffQuery.data?.items ?? [];
  const summary = staffQuery.data?.summary;
  const pagination = staffQuery.data?.pagination;
  const availableRoles = summary?.roles ?? [];
  const availableDepartments = summary?.departments ?? [];

  const canReorderItems = canUpdate && sortBy === 'displayOrder' && items.length > 1;

  const handleMoveItem = (index: number, direction: 'up' | 'down') => {
    if (!canReorderItems || reorderMutation.isPending) return;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= items.length) return;

    const current = items[index];
    const target = items[targetIndex];
    const currentOrder = current.displayOrder;
    const targetOrder = target.displayOrder;

    const payload =
      currentOrder !== targetOrder
        ? [
            { membershipId: current.membershipId, displayOrder: targetOrder },
            { membershipId: target.membershipId, displayOrder: currentOrder },
          ]
        : items.map((entry, idx) => {
            if (idx === index) {
              return { membershipId: entry.membershipId, displayOrder: targetIndex };
            }
            if (idx === targetIndex) {
              return { membershipId: entry.membershipId, displayOrder: index };
            }
            return { membershipId: entry.membershipId, displayOrder: idx };
          });

    reorderMutation.mutate(payload);
  };

  const renderStaffItem = ({ item, index }: { item: StaffDirectoryItem; index: number }) => {
    const lifecycle = getStaffLifecycleBadge(item);
    const isSelf = Boolean(user?.id && item.userId === user.id);

    return (
      <TouchableOpacity
        activeOpacity={0.82}
        onPress={() =>
          navigation.navigate('StaffDetail', {
            conferenceEditionId,
            membershipId: item.membershipId,
          })
        }
        testID={`staff-card-${item.membershipId}`}
      >
        <Card
          style={[
            styles.staffCard,
            !item.isActive && styles.staffCardInactive,
          ]}
        >
          <View style={styles.cardTopRow}>
            {item.avatarUrl ? (
              <Image source={{ uri: item.avatarUrl }} style={styles.avatarImage} />
            ) : (
              <View
                style={[
                  styles.avatarFallback,
                  !item.isActive && styles.avatarFallbackInactive,
                ]}
              >
                <Text style={styles.avatarText}>{getStaffInitials(item.fullName)}</Text>
              </View>
            )}

            <View style={styles.cardMainInfo}>
              <View style={styles.nameRow}>
                <Text style={styles.staffName} numberOfLines={1}>
                  {item.fullName}
                </Text>
                {isSelf && <Badge label="You" variant="primary" />}
                <Badge label={lifecycle.label} variant={lifecycle.variant} />
              </View>

              <Text style={styles.staffMetaLine} numberOfLines={1}>
                {item.registrationId} • {item.email}
              </Text>

              {(item.designation || item.department) && (
                <Text style={styles.staffRoleLine} numberOfLines={1}>
                  {[item.designation, item.department].filter(Boolean).join(' • ')}
                </Text>
              )}
            </View>
          </View>

          <View style={styles.badgeRow}>
            <Badge label={formatStaffTierLabel(item.staffTier)} variant="primary" />
            {item.roles.map((r) => (
              <Badge key={r.id} label={r.name} variant="neutral" />
            ))}
            <Badge
              label={
                item.showOnMobileApp
                  ? 'Directory: Visible on App'
                  : 'Directory: Hidden on App'
              }
              variant={item.showOnMobileApp ? 'success' : 'neutral'}
            />
          </View>

          <View style={styles.cardFooterRow}>
            <Text style={styles.footerStats}>
              Order #{item.displayOrder} • {item.effectivePermissionCount} perms •{' '}
              {item.overrideCount} overrides
            </Text>

            {canReorderItems && (
              <View style={styles.reorderGroup}>
                <TouchableOpacity
                  style={[
                    styles.reorderButton,
                    (index === 0 || reorderMutation.isPending) &&
                      styles.reorderButtonDisabled,
                  ]}
                  disabled={index === 0 || reorderMutation.isPending}
                  onPress={() => handleMoveItem(index, 'up')}
                  accessibilityLabel={`Move ${item.fullName} up`}
                  testID={`staff-move-up-${item.membershipId}`}
                >
                  <Text style={styles.reorderButtonText}>↑</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.reorderButton,
                    (index === items.length - 1 || reorderMutation.isPending) &&
                      styles.reorderButtonDisabled,
                  ]}
                  disabled={index === items.length - 1 || reorderMutation.isPending}
                  onPress={() => handleMoveItem(index, 'down')}
                  accessibilityLabel={`Move ${item.fullName} down`}
                  testID={`staff-move-down-${item.membershipId}`}
                >
                  <Text style={styles.reorderButtonText}>↓</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </Card>
      </TouchableOpacity>
    );
  };

  const renderHeaderSection = () => (
    <View style={styles.listHeader}>
      {summary && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.kpiRow}
        >
          <View style={styles.kpiCard}>
            <Text style={styles.kpiValue}>{summary.total}</Text>
            <Text style={styles.kpiLabel}>Total Staff</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiValue, { color: colors.successText }]}>
              {summary.active}
            </Text>
            <Text style={styles.kpiLabel}>Active</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiValue, { color: colors.warningText }]}>
              {summary.pending}
            </Text>
            <Text style={styles.kpiLabel}>Pending</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiValue, { color: colors.errorText }]}>
              {summary.inactive}
            </Text>
            <Text style={styles.kpiLabel}>Inactive</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiValue, { color: colors.primary }]}>
              {summary.visibleOnMobileApp}
            </Text>
            <Text style={styles.kpiLabel}>Directory Visible</Text>
          </View>
        </ScrollView>
      )}

      <View style={styles.searchRow}>
        <TextInput
          value={searchInput}
          onChangeText={setSearchInput}
          onSubmitEditing={handleApplySearch}
          returnKeyType="search"
          placeholder="Search name, email, ID, designation..."
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
          testID="staff-search-input"
        />
        {Boolean(searchInput || appliedSearch) && (
          <TouchableOpacity
            onPress={handleClearSearch}
            style={styles.searchActionBtn}
            testID="staff-search-clear"
          >
            <Text style={styles.searchActionText}>Clear</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          onPress={handleApplySearch}
          style={styles.searchSubmitBtn}
          testID="staff-search-submit"
        >
          <Text style={styles.searchSubmitText}>Search</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.filterToolbar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {STATUS_OPTIONS.map((option) => {
            const active = statusFilter === option.value;
            return (
              <TouchableOpacity
                key={option.label}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => {
                  setStatusFilter(option.value);
                  setPage(1);
                }}
                testID={`staff-status-filter-${option.label.toLowerCase()}`}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <TouchableOpacity
          onPress={() => setShowMoreFilters((prev) => !prev)}
          style={[styles.moreButton, showMoreFilters && styles.moreButtonActive]}
          testID="staff-more-filters-toggle"
        >
          <Text style={[styles.moreButtonText, showMoreFilters && styles.moreButtonTextActive]}>
            {showMoreFilters ? 'Less' : 'More'}
          </Text>
        </TouchableOpacity>
      </View>

      {showMoreFilters && (
        <Card style={styles.advancedFiltersCard}>
          <Text style={styles.filterSectionLabel}>Staff Tier</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            <TouchableOpacity
              style={[styles.chip, tierFilter === '' && styles.chipActive]}
              onPress={() => {
                setTierFilter('');
                setPage(1);
              }}
            >
              <Text style={[styles.chipText, tierFilter === '' && styles.chipTextActive]}>
                All Tiers
              </Text>
            </TouchableOpacity>
            {STAFF_TIERS.map((tier) => {
              const active = tierFilter === tier;
              return (
                <TouchableOpacity
                  key={tier}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => {
                    setTierFilter(tier);
                    setPage(1);
                  }}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {formatStaffTierLabel(tier)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {availableRoles.length > 0 && (
            <>
              <Text style={[styles.filterSectionLabel, styles.filterSectionGap]}>Role</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                <TouchableOpacity
                  style={[styles.chip, roleFilter === '' && styles.chipActive]}
                  onPress={() => {
                    setRoleFilter('');
                    setPage(1);
                  }}
                >
                  <Text style={[styles.chipText, roleFilter === '' && styles.chipTextActive]}>
                    All Roles
                  </Text>
                </TouchableOpacity>
                {availableRoles.map((r) => {
                  const active = roleFilter === r.code;
                  return (
                    <TouchableOpacity
                      key={r.code}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => {
                        setRoleFilter(r.code);
                        setPage(1);
                      }}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {r.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </>
          )}

          {availableDepartments.length > 0 && (
            <>
              <Text style={[styles.filterSectionLabel, styles.filterSectionGap]}>Department</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                <TouchableOpacity
                  style={[styles.chip, departmentFilter === '' && styles.chipActive]}
                  onPress={() => {
                    setDepartmentFilter('');
                    setPage(1);
                  }}
                >
                  <Text
                    style={[
                      styles.chipText,
                      departmentFilter === '' && styles.chipTextActive,
                    ]}
                  >
                    All Departments
                  </Text>
                </TouchableOpacity>
                {availableDepartments.map((dept) => {
                  const active = departmentFilter === dept;
                  return (
                    <TouchableOpacity
                      key={dept}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => {
                        setDepartmentFilter(dept);
                        setPage(1);
                      }}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {dept}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </>
          )}

          <Text style={[styles.filterSectionLabel, styles.filterSectionGap]}>Sort By</Text>
          <View style={styles.sortRow}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {SORT_BY_OPTIONS.map((opt) => {
                const active = sortBy === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => {
                      setSortBy(opt.value);
                      setPage(1);
                    }}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TouchableOpacity
              style={styles.sortOrderBtn}
              onPress={() => {
                setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
                setPage(1);
              }}
            >
              <Text style={styles.sortOrderText}>{sortOrder.toUpperCase()}</Text>
            </TouchableOpacity>
          </View>

          {hasActiveFilters && (
            <Button
              title="Reset Filters"
              variant="outline"
              onPress={handleResetFilters}
              style={styles.resetFiltersBtn}
            />
          )}
        </Card>
      )}
    </View>
  );

  const parsedError = staffQuery.error
    ? extractStaffApiError(staffQuery.error, 'Could not load staff directory.')
    : null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <Header
        title="Staff Management"
        subtitle={
          pagination ? `${pagination.total} staff member(s)` : 'Conference team & permissions'
        }
        onBack={() => navigation.goBack()}
        rightAction={
          canCreate
            ? {
                label: '+ Add',
                onPress: () =>
                  navigation.navigate('StaffForm', {
                    conferenceEditionId,
                    mode: 'create',
                    availableRoles,
                  }),
              }
            : undefined
        }
      />

      {staffQuery.isLoading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.stateMessage}>Loading staff directory...</Text>
        </View>
      ) : parsedError ? (
        <View style={styles.centerState}>
          <Card style={styles.stateCard}>
            <Text style={styles.errorTitle}>
              {parsedError.status === 403 ? 'Access Denied' : 'Unable to Load Staff'}
            </Text>
            <Text style={styles.stateMessage}>{parsedError.message}</Text>
            <Button title="Retry" onPress={() => void staffQuery.refetch()} />
          </Card>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.membershipId}
          renderItem={renderStaffItem}
          ListHeaderComponent={renderHeaderSection()}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={staffQuery.isRefetching}
              onRefresh={() => void staffQuery.refetch()}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <Card style={styles.stateCard}>
              <Text style={styles.emptyTitle}>
                {hasActiveFilters ? 'No Matching Staff Found' : 'No Staff Members Yet'}
              </Text>
              <Text style={styles.stateMessage}>
                {hasActiveFilters
                  ? 'Adjust your search or filters to view other staff members.'
                  : 'Add organizers, coordinators, and operational staff for this edition.'}
              </Text>
              {hasActiveFilters ? (
                <Button title="Reset Filters" variant="outline" onPress={handleResetFilters} />
              ) : canCreate ? (
                <Button
                  title="+ Add Staff Member"
                  onPress={() =>
                    navigation.navigate('StaffForm', {
                      conferenceEditionId,
                      mode: 'create',
                      availableRoles,
                    })
                  }
                />
              ) : null}
            </Card>
          }
          ListFooterComponent={
            pagination && pagination.totalPages > 1 ? (
              <View style={styles.paginationRow}>
                <Button
                  title="Previous"
                  variant="outline"
                  disabled={pagination.page <= 1}
                  onPress={() => setPage((p) => Math.max(1, p - 1))}
                  style={styles.pageBtn}
                />
                <Text style={styles.pageIndicator}>
                  Page {pagination.page} of {pagination.totalPages}
                </Text>
                <Button
                  title="Next"
                  variant="outline"
                  disabled={pagination.page >= pagination.totalPages}
                  onPress={() => setPage((p) => p + 1)}
                  style={styles.pageBtn}
                />
              </View>
            ) : undefined
          }
        />
      )}
    </SafeAreaView>
  );
};

export const StaffDirectoryScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<StaffDirectoryRouteProp>();
  const { selectedMembership } = useAuth();
  const conferenceEditionId =
    route.params?.conferenceEditionId ?? selectedMembership?.conferenceEditionId ?? '';

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.StaffDirectory}
      screenTitle="Staff Management"
      onGoBack={() => navigation.goBack()}
    >
      <StaffDirectoryContent conferenceEditionId={conferenceEditionId} />
    </StaffAccessGuard>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    listContent: {
      padding: spacing.md,
      paddingBottom: spacing.xxl,
    },
    listHeader: {
      marginBottom: spacing.md,
      gap: spacing.sm,
    },
    kpiRow: {
      gap: spacing.sm,
      paddingBottom: spacing.xs,
    },
    kpiCard: {
      backgroundColor: colors.surface,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      minWidth: 96,
    },
    kpiValue: {
      ...typography.h3,
      color: colors.textPrimary,
    },
    kpiLabel: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    searchInput: {
      flex: 1,
      height: 44,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: borderRadius.md,
      paddingHorizontal: spacing.sm,
      color: colors.textPrimary,
    },
    searchActionBtn: {
      paddingHorizontal: spacing.sm,
      height: 44,
      justifyContent: 'center',
    },
    searchActionText: {
      ...typography.bodySmall,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    searchSubmitBtn: {
      backgroundColor: colors.primary,
      borderRadius: borderRadius.md,
      paddingHorizontal: spacing.md,
      height: 44,
      justifyContent: 'center',
    },
    searchSubmitText: {
      ...typography.bodySmall,
      color: colors.textInverse,
      fontWeight: '600',
    },
    filterToolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    chipRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      paddingRight: spacing.xs,
    },
    chip: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 6,
      borderRadius: borderRadius.full,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    chipActive: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    chipText: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    chipTextActive: {
      color: colors.primary,
    },
    moreButton: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 6,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    moreButtonActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
    },
    moreButtonText: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '700',
    },
    moreButtonTextActive: {
      color: colors.primary,
    },
    advancedFiltersCard: {
      padding: spacing.md,
    },
    filterSectionLabel: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textSecondary,
      marginBottom: spacing.xs,
    },
    filterSectionGap: {
      marginTop: spacing.sm,
    },
    sortRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    sortOrderBtn: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 6,
      borderRadius: borderRadius.md,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
    },
    sortOrderText: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    resetFiltersBtn: {
      marginTop: spacing.md,
    },
    staffCard: {
      marginBottom: spacing.sm,
      padding: spacing.md,
    },
    staffCardInactive: {
      opacity: 0.78,
      borderColor: colors.error,
      backgroundColor: colors.surfaceSubtle,
    },
    cardTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    avatarImage: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.surfaceSubtle,
    },
    avatarFallback: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarFallbackInactive: {
      backgroundColor: colors.errorLight,
    },
    avatarText: {
      ...typography.body,
      fontWeight: '700',
      color: colors.primary,
    },
    cardMainInfo: {
      flex: 1,
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
    },
    staffName: {
      ...typography.body,
      fontWeight: '700',
      color: colors.textPrimary,
      flexShrink: 1,
    },
    staffMetaLine: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: 2,
    },
    staffRoleLine: {
      ...typography.bodySmall,
      color: colors.textPrimary,
      marginTop: 2,
    },
    badgeRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginTop: spacing.sm,
    },
    cardFooterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.sm,
      paddingTop: spacing.xs,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    footerStats: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    reorderGroup: {
      flexDirection: 'row',
      gap: spacing.xs,
    },
    reorderButton: {
      width: 32,
      height: 28,
      borderRadius: borderRadius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    reorderButtonDisabled: {
      opacity: 0.4,
    },
    reorderButtonText: {
      ...typography.bodySmall,
      fontWeight: '700',
      color: colors.textPrimary,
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
    emptyTitle: {
      ...typography.h3,
      color: colors.textPrimary,
      textAlign: 'center',
    },
    errorTitle: {
      ...typography.h3,
      color: colors.errorText,
      textAlign: 'center',
    },
    stateMessage: {
      ...typography.bodySmall,
      color: colors.textSecondary,
      textAlign: 'center',
      marginBottom: spacing.xs,
    },
    paginationRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.md,
      gap: spacing.sm,
    },
    pageBtn: {
      minWidth: 96,
    },
    pageIndicator: {
      ...typography.bodySmall,
      color: colors.textSecondary,
      fontWeight: '600',
    },
  });
