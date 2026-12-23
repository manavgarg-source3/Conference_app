import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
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
  Input,
  KeyboardAwareModalView,
  StaffAccessGuard,
} from '../../components';
import { adminStaffApi } from '../../api/admin-staff.api';
import { useAuth } from '../../features/auth/AuthContext';
import { useStaffPermissions } from '../../features/auth/PermissionContext';
import {
  extractStaffApiError,
  formatStaffDateTime,
  formatStaffTierLabel,
  getRiskBadgeVariant,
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
import type { PermissionOverrideEffect } from '../../types/staff';

type StaffPermissionsRouteProp = RouteProp<RootStackParamList, 'StaffPermissionsPortal'>;
type NavProp = NativeStackNavigationProp<RootStackParamList>;

const LEGACY_HIDDEN_PREFIXES = ['volunteer.', 'transport.'] as const;

function isHiddenLegacyPermission(code: string): boolean {
  return LEGACY_HIDDEN_PREFIXES.some((prefix) => code.startsWith(prefix));
}

type PermissionFilterMode = 'ALL' | 'ACTIVE' | 'OVERRIDES';

const StaffPermissionsPortalContent: React.FC<{
  conferenceEditionId: string;
  membershipId: string;
}> = ({ conferenceEditionId, membershipId }) => {
  const navigation = useNavigation<NavProp>();
  const queryClient = useQueryClient();
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { user } = useAuth();
  const { hasAnyPermission, refreshPermissions } = useStaffPermissions();

  const [selectedRoleCode, setSelectedRoleCode] = useState('STAFF');
  const [desiredEffective, setDesiredEffective] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<PermissionFilterMode>('ALL');
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [overrideReason, setOverrideReason] = useState('');
  const [bannerError, setBannerError] = useState<string | null>(null);

  const hydratedVersionRef = useRef<string | null>(null);
  const handledForbiddenRef = useRef(false);

  const portalQuery = useQuery({
    queryKey: ['staff-permissions', conferenceEditionId, membershipId],
    queryFn: () => adminStaffApi.getStaffPermissions(conferenceEditionId, membershipId),
    enabled: Boolean(conferenceEditionId && membershipId),
    retry: false,
  });

  useEffect(() => {
    const err = portalQuery.error as { response?: { status?: number } } | null;
    if (err?.response?.status === 403 && !handledForbiddenRef.current) {
      handledForbiddenRef.current = true;
      void refreshPermissions();
    } else if (!portalQuery.error) {
      handledForbiddenRef.current = false;
    }
  }, [portalQuery.error, refreshPermissions]);

  useEffect(() => {
    const data = portalQuery.data;
    if (!data) return;
    const key = `${data.staff.membershipId}:${data.permissionsVersion}`;
    if (hydratedVersionRef.current === key) return;
    hydratedVersionRef.current = key;

    setSelectedRoleCode(data.assignedRoleCodes[0] ?? 'STAFF');
    setDesiredEffective(new Set(data.effectivePermissions));
    setBannerError(null);
  }, [portalQuery.data]);

  const data = portalQuery.data;
  const isSelf = Boolean(user?.id && data?.staff.userId === user.id);
  const hasPermissionWriteAccess = hasAnyPermission([
    'staff.permissions.manage',
    'role.manage',
  ]);
  const canManage = hasPermissionWriteAccess && !isSelf;

  const actorSet = useMemo(
    () => new Set(data?.actorPermissionCodes ?? []),
    [data?.actorPermissionCodes]
  );

  const originalGrantedSet = useMemo(
    () => new Set(data?.grantedPermissions ?? []),
    [data?.grantedPermissions]
  );

  const originalDeniedSet = useMemo(
    () => new Set(data?.deniedPermissions ?? []),
    [data?.deniedPermissions]
  );

  const activeRoleInheritedSet = useMemo(() => {
    if (!data) return new Set<string>();
    const selectedRole = data.availableRoles.find((r) => r.code === selectedRoleCode);
    if (selectedRole) {
      return new Set(selectedRole.permissionCodes);
    }
    return new Set(data.inheritedPermissions);
  }, [data, selectedRoleCode]);

  const visibleCategories = useMemo(() => {
    if (!data) return [];
    return data.categories
      .map((cat) => ({
        ...cat,
        permissions: cat.permissions.filter((p) => !isHiddenLegacyPermission(p.code)),
      }))
      .filter((cat) => cat.permissions.length > 0);
  }, [data]);

  const allVisiblePermissionCodes = useMemo(
    () => visibleCategories.flatMap((cat) => cat.permissions.map((p) => p.code)),
    [visibleCategories]
  );

  const computedOverrides = useMemo(() => {
    if (!data) return [] as Array<{ permissionCode: string; effect: PermissionOverrideEffect }>;
    const allCodes = data.categories.flatMap((c) => c.permissions.map((p) => p.code));
    const diffs: Array<{ permissionCode: string; effect: PermissionOverrideEffect }> = [];

    for (const code of allCodes) {
      const want = desiredEffective.has(code);
      const inherited = activeRoleInheritedSet.has(code);
      const wasGranted = originalGrantedSet.has(code);
      const wasDenied = originalDeniedSet.has(code);

      if (want && !inherited) {
        if (!wasGranted) {
          diffs.push({ permissionCode: code, effect: 'GRANT' });
        }
      } else if (!want && inherited) {
        if (!wasDenied) {
          diffs.push({ permissionCode: code, effect: 'DENY' });
        }
      } else if (wasGranted || wasDenied) {
        diffs.push({ permissionCode: code, effect: 'RESET' });
      }
    }

    return diffs;
  }, [
    activeRoleInheritedSet,
    data,
    desiredEffective,
    originalDeniedSet,
    originalGrantedSet,
  ]);

  const initialRoleCode = data?.assignedRoleCodes[0] ?? 'STAFF';
  const roleChanged = Boolean(data && selectedRoleCode !== initialRoleCode);
  const hasUnsavedChanges = roleChanged || computedOverrides.length > 0;

  const effectiveVisibleCount = useMemo(
    () => allVisiblePermissionCodes.filter((c) => desiredEffective.has(c)).length,
    [allVisiblePermissionCodes, desiredEffective]
  );

  const overrideSummary = useMemo(() => {
    let grants = 0;
    let denies = 0;
    for (const code of allVisiblePermissionCodes) {
      const want = desiredEffective.has(code);
      const inherited = activeRoleInheritedSet.has(code);
      if (want && !inherited) grants += 1;
      if (!want && inherited) denies += 1;
    }
    return { grants, denies };
  }, [activeRoleInheritedSet, allVisiblePermissionCodes, desiredEffective]);

  const saveMutation = useMutation({
    mutationFn: () =>
      adminStaffApi.updateStaffPermissions(conferenceEditionId, membershipId, {
        roleCodes: [selectedRoleCode],
        overrides: computedOverrides,
        reason: overrideReason.trim() || undefined,
        expectedPermissionsVersion: data?.permissionsVersion,
      }),
    onSuccess: async () => {
      setSaveModalOpen(false);
      setOverrideReason('');
      setBannerError(null);
      hydratedVersionRef.current = null;
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['staff-permissions', conferenceEditionId, membershipId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['staff-detail', conferenceEditionId, membershipId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['staff-directory', conferenceEditionId],
        }),
        refreshPermissions(),
      ]);
      Alert.alert('Permissions Updated', 'Role and permission overrides have been saved.');
    },
    onError: (error) => {
      setSaveModalOpen(false);
      const parsed = extractStaffApiError(error, 'Failed to save permission changes.');
      if (parsed.status === 403) {
        void refreshPermissions();
      }
      setBannerError(parsed.message);
      Alert.alert('Save Failed', parsed.message);
    },
  });

  const handleSelectRole = (nextRoleCode: string) => {
    if (!data || !canManage || nextRoleCode === selectedRoleCode) return;
    const nextRole = data.availableRoles.find((r) => r.code === nextRoleCode);
    if (!nextRole) return;

    const currentManualGrants = new Set<string>();
    const currentManualDenies = new Set<string>();
    for (const code of desiredEffective) {
      if (!activeRoleInheritedSet.has(code)) {
        currentManualGrants.add(code);
      }
    }
    for (const code of activeRoleInheritedSet) {
      if (!desiredEffective.has(code)) {
        currentManualDenies.add(code);
      }
    }

    const nextEffective = new Set<string>();
    for (const code of nextRole.permissionCodes) {
      if (!currentManualDenies.has(code)) {
        nextEffective.add(code);
      }
    }
    for (const code of currentManualGrants) {
      nextEffective.add(code);
    }

    setSelectedRoleCode(nextRoleCode);
    setDesiredEffective(nextEffective);
    setBannerError(null);
  };

  const handleTogglePermission = (code: string) => {
    if (!canManage || !actorSet.has(code)) return;
    setDesiredEffective((prev) => {
      const next = new Set(prev);
      if (next.has(code)) {
        next.delete(code);
      } else {
        next.add(code);
      }
      return next;
    });
    setBannerError(null);
  };

  const handleResetPermissionToInherited = (code: string) => {
    if (!canManage || !actorSet.has(code)) return;
    setDesiredEffective((prev) => {
      const next = new Set(prev);
      if (activeRoleInheritedSet.has(code)) {
        next.add(code);
      } else {
        next.delete(code);
      }
      return next;
    });
    setBannerError(null);
  };

  const handleCategoryBulkToggle = (categoryPermissions: string[], enable: boolean) => {
    if (!canManage) return;
    setDesiredEffective((prev) => {
      const next = new Set(prev);
      for (const code of categoryPermissions) {
        if (!actorSet.has(code)) continue;
        if (enable) {
          next.add(code);
        } else {
          next.delete(code);
        }
      }
      return next;
    });
    setBannerError(null);
  };

  const handleResetAllUnsaved = () => {
    if (!data) return;
    setSelectedRoleCode(data.assignedRoleCodes[0] ?? 'STAFF');
    setDesiredEffective(new Set(data.effectivePermissions));
    setBannerError(null);
  };

  const parsedError = portalQuery.error
    ? extractStaffApiError(portalQuery.error, 'Could not load staff permissions.')
    : null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <Header
        title="Staff Permissions"
        subtitle={data ? `${data.staff.fullName} (${data.staff.registrationId})` : 'Access control'}
        onBack={() => navigation.goBack()}
      />

      {portalQuery.isLoading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.stateMessage}>Loading permission matrix...</Text>
        </View>
      ) : parsedError || !data ? (
        <View style={styles.centerState}>
          <Card style={styles.stateCard}>
            <Text style={styles.errorTitle}>
              {parsedError?.status === 403 ? 'Access Denied' : 'Unable to Load Permissions'}
            </Text>
            <Text style={styles.stateMessage}>
              {parsedError?.message ?? 'Permission data unavailable.'}
            </Text>
            <Button title="Retry" onPress={() => void portalQuery.refetch()} />
          </Card>
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.scrollContent}>
            {Boolean(bannerError) && (
              <Card style={styles.bannerErrorCard}>
                <Text style={styles.bannerErrorText} testID="permissions-banner-error">
                  {bannerError}
                </Text>
              </Card>
            )}

            {isSelf && (
              <Card style={styles.noticeCard}>
                <Text style={styles.noticeTitle}>Self-Modification Locked</Text>
                <Text style={styles.noticeBody}>
                  You are viewing your own staff account. Changing your own role or
                  permissions is blocked for security.
                </Text>
              </Card>
            )}

            {!isSelf && !hasPermissionWriteAccess && (
              <Card style={styles.noticeCard}>
                <Text style={styles.noticeTitle}>Read-Only Access</Text>
                <Text style={styles.noticeBody}>
                  You have view access to staff permissions, but require
                  staff.permissions.manage or role.manage to make changes.
                </Text>
              </Card>
            )}

            <Card style={styles.sectionCard}>
              <View style={styles.summaryHeaderRow}>
                <View style={styles.flexOne}>
                  <Text style={styles.staffName}>{data.staff.fullName}</Text>
                  <Text style={styles.staffSub}>
                    {formatStaffTierLabel(data.staff.staffTier)} • Permissions v
                    {data.permissionsVersion}
                  </Text>
                </View>
                <Badge
                  label={`${effectiveVisibleCount} Active`}
                  variant="primary"
                />
              </View>
              <View style={styles.summaryStatsRow}>
                <Badge label={`Role: ${selectedRoleCode}`} variant="neutral" />
                <Badge
                  label={`+${overrideSummary.grants} GRANT`}
                  variant={overrideSummary.grants > 0 ? 'success' : 'neutral'}
                />
                <Badge
                  label={`-${overrideSummary.denies} DENY`}
                  variant={overrideSummary.denies > 0 ? 'error' : 'neutral'}
                />
              </View>
            </Card>

            <Card style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Conference Role</Text>
              <Text style={styles.helperCopy}>
                Switching roles swaps default inherited permissions while preserving custom
                overrides.
              </Text>
              <View style={styles.roleList}>
                {data.availableRoles.map((role) => {
                  const selected = selectedRoleCode === role.code;
                  return (
                    <TouchableOpacity
                      key={role.code}
                      disabled={!canManage}
                      onPress={() => handleSelectRole(role.code)}
                      style={[
                        styles.roleOption,
                        selected && styles.roleOptionActive,
                        !canManage && styles.disabledControl,
                      ]}
                      testID={`portal-role-${role.code}`}
                    >
                      <View style={styles.roleTitleRow}>
                        <Text
                          style={[
                            styles.roleName,
                            selected && styles.roleNameActive,
                          ]}
                        >
                          {role.name}
                        </Text>
                        <Text style={styles.rolePermCount}>
                          {role.permissionCodes.length} defaults
                        </Text>
                      </View>
                      {Boolean(role.description) && (
                        <Text style={styles.helperCopy}>{role.description}</Text>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Card>

            <Card style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Filter Permissions</Text>
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search permission name, code, or action..."
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
                testID="permissions-search-input"
              />
              <View style={styles.filterChipsRow}>
                {(
                  [
                    { key: 'ALL', label: 'All' },
                    { key: 'ACTIVE', label: 'Granted Only' },
                    { key: 'OVERRIDES', label: 'Overrides' },
                  ] as const
                ).map((item) => {
                  const active = filterMode === item.key;
                  return (
                    <TouchableOpacity
                      key={item.key}
                      style={[styles.filterChip, active && styles.filterChipActive]}
                      onPress={() => setFilterMode(item.key)}
                      testID={`permissions-filter-${item.key.toLowerCase()}`}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          active && styles.filterChipTextActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Card>

            {visibleCategories.map((group) => {
              const filteredPerms = group.permissions.filter((perm) => {
                const want = desiredEffective.has(perm.code);
                const inherited = activeRoleInheritedSet.has(perm.code);
                const isOverride = want !== inherited;

                if (filterMode === 'ACTIVE' && !want) return false;
                if (filterMode === 'OVERRIDES' && !isOverride) return false;
                if (searchQuery.trim()) {
                  const q = searchQuery.trim().toLowerCase();
                  return (
                    perm.name.toLowerCase().includes(q) ||
                    perm.code.toLowerCase().includes(q) ||
                    perm.description.toLowerCase().includes(q)
                  );
                }
                return true;
              });

              if (filteredPerms.length === 0) return null;

              const isCollapsed = Boolean(collapsedCategories[group.category]);
              const categoryActiveCount = group.permissions.filter((p) =>
                desiredEffective.has(p.code)
              ).length;
              const categoryCodes = group.permissions.map((p) => p.code);

              return (
                <Card key={group.category} style={styles.categoryCard}>
                  <TouchableOpacity
                    style={styles.categoryHeader}
                    onPress={() =>
                      setCollapsedCategories((prev) => ({
                        ...prev,
                        [group.category]: !prev[group.category],
                      }))
                    }
                    testID={`perm-category-toggle-${group.category}`}
                  >
                    <View style={styles.flexOne}>
                      <Text style={styles.categoryTitle}>{group.label}</Text>
                      <Text style={styles.helperCopy}>
                        {categoryActiveCount} of {group.permissions.length} enabled
                      </Text>
                    </View>
                    <Text style={styles.chevronText}>
                      {isCollapsed ? 'Expand +' : 'Collapse −'}
                    </Text>
                  </TouchableOpacity>

                  {!isCollapsed && (
                    <View style={styles.categoryBody}>
                      {canManage && (
                        <View style={styles.bulkActionsRow}>
                          <TouchableOpacity
                            style={styles.bulkActionBtn}
                            onPress={() => handleCategoryBulkToggle(categoryCodes, true)}
                            testID={`perm-category-select-all-${group.category}`}
                          >
                            <Text style={styles.bulkActionText}>Select All Held</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.bulkActionBtn}
                            onPress={() => handleCategoryBulkToggle(categoryCodes, false)}
                            testID={`perm-category-clear-${group.category}`}
                          >
                            <Text style={styles.bulkActionText}>Clear Held</Text>
                          </TouchableOpacity>
                        </View>
                      )}

                      {filteredPerms.map((perm) => {
                        const isDesired = desiredEffective.has(perm.code);
                        const isInherited = activeRoleInheritedSet.has(perm.code);
                        const isGrantOverride = isDesired && !isInherited;
                        const isDenyOverride = !isDesired && isInherited;
                        const isLockedByActor = !actorSet.has(perm.code);
                        const isLocked = !canManage || isLockedByActor;

                        const stateBadge: {
                          label: string;
                          variant: 'primary' | 'success' | 'warning' | 'error' | 'neutral';
                        } = isGrantOverride
                          ? { label: 'GRANT Override', variant: 'success' }
                          : isDenyOverride
                            ? { label: 'DENY Override', variant: 'error' }
                            : isDesired && isInherited
                              ? { label: 'Inherited', variant: 'primary' }
                              : { label: 'Not Granted', variant: 'neutral' };

                        return (
                          <View
                            key={perm.code}
                            style={[
                              styles.permRow,
                              isLockedByActor && styles.permRowLocked,
                            ]}
                            testID={`perm-row-${perm.code}`}
                          >
                            <View style={styles.permHeaderRow}>
                              <View style={styles.flexOne}>
                                <Text style={styles.permName}>{perm.name}</Text>
                                <Text style={styles.permCode}>{perm.code}</Text>
                              </View>
                              <Badge
                                label={perm.riskLevel}
                                variant={getRiskBadgeVariant(perm.riskLevel)}
                              />
                            </View>

                            <Text style={styles.permDesc}>{perm.description}</Text>

                            <View style={styles.permControlsRow}>
                              <View style={styles.permStatusWrap}>
                                <Badge
                                  label={stateBadge.label}
                                  variant={stateBadge.variant}
                                />
                                {isLockedByActor && (
                                  <Badge label="Locked (Not Held)" variant="warning" />
                                )}
                              </View>

                              {!isLocked && (
                                <View style={styles.permButtonsGroup}>
                                  {(isGrantOverride || isDenyOverride) && (
                                    <TouchableOpacity
                                      style={styles.resetChip}
                                      onPress={() =>
                                        handleResetPermissionToInherited(perm.code)
                                      }
                                      testID={`perm-reset-${perm.code}`}
                                    >
                                      <Text style={styles.resetChipText}>Reset</Text>
                                    </TouchableOpacity>
                                  )}

                                  <TouchableOpacity
                                    style={[
                                      styles.togglePill,
                                      isDesired
                                        ? styles.togglePillOn
                                        : styles.togglePillOff,
                                    ]}
                                    onPress={() => handleTogglePermission(perm.code)}
                                    testID={`perm-toggle-${perm.code}`}
                                  >
                                    <Text
                                      style={[
                                        styles.togglePillText,
                                        isDesired
                                          ? styles.togglePillTextOn
                                          : styles.togglePillTextOff,
                                      ]}
                                    >
                                      {isDesired
                                        ? isInherited
                                          ? 'Deny'
                                          : 'Revoke'
                                        : isInherited
                                          ? 'Allow'
                                          : 'Grant'}
                                    </Text>
                                  </TouchableOpacity>
                                </View>
                              )}
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </Card>
              );
            })}

            <Card style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Recent Permission Audit Logs</Text>
              {data.auditLogs.length === 0 ? (
                <Text style={styles.helperCopy}>No permission changes recorded yet.</Text>
              ) : (
                data.auditLogs.map((log) => (
                  <View key={log.id} style={styles.auditItem}>
                    <Text style={styles.auditAction}>{log.action}</Text>
                    <Text style={styles.helperCopy}>
                      {log.actorUser ? `${log.actorUser.name}` : 'System'} •{' '}
                      {formatStaffDateTime(log.createdAt)}
                    </Text>
                  </View>
                ))
              )}
            </Card>
          </ScrollView>

          {canManage && (
            <View style={styles.stickyFooter}>
              <Button
                title="Discard"
                variant="outline"
                disabled={!hasUnsavedChanges || saveMutation.isPending}
                onPress={handleResetAllUnsaved}
                style={styles.footerBtn}
              />
              <Button
                title={
                  hasUnsavedChanges
                    ? `Save Changes (${computedOverrides.length + (roleChanged ? 1 : 0)})`
                    : 'No Changes'
                }
                disabled={!hasUnsavedChanges || saveMutation.isPending}
                isLoading={saveMutation.isPending}
                onPress={() => {
                  setOverrideReason('');
                  setSaveModalOpen(true);
                }}
                style={styles.footerBtnPrimary}
                testID="permissions-save-btn"
              />
            </View>
          )}
        </>
      )}

      <Modal visible={saveModalOpen} transparent animationType="fade">
        <KeyboardAwareModalView style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={styles.modalTitle}>Confirm Permission Changes</Text>
            <Text style={styles.modalDescription}>
              {roleChanged
                ? `Role will update to ${selectedRoleCode}. `
                : ''}
              {computedOverrides.length} permission override change(s) will be applied to{' '}
              {data?.staff.fullName}.
            </Text>
            <Input
              label="Change Reason (Optional)"
              value={overrideReason}
              onChangeText={setOverrideReason}
              placeholder="Reason for audit history"
              multiline
              testID="permissions-reason-input"
            />
            <View style={styles.modalButtons}>
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => setSaveModalOpen(false)}
                style={styles.footerBtn}
              />
              <Button
                title="Confirm Save"
                isLoading={saveMutation.isPending}
                onPress={() => saveMutation.mutate()}
                style={styles.footerBtn}
                testID="permissions-confirm-save-btn"
              />
            </View>
          </Card>
        </KeyboardAwareModalView>
      </Modal>
    </SafeAreaView>
  );
};

export const StaffPermissionsPortalScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<StaffPermissionsRouteProp>();
  const { selectedMembership } = useAuth();
  const conferenceEditionId =
    route.params?.conferenceEditionId ?? selectedMembership?.conferenceEditionId ?? '';
  const membershipId = route.params?.membershipId ?? '';

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.StaffPermissionsPortal}
      screenTitle="Staff Permissions"
      onGoBack={() => navigation.goBack()}
    >
      <StaffPermissionsPortalContent
        conferenceEditionId={conferenceEditionId}
        membershipId={membershipId}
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
      paddingBottom: 110,
    },
    sectionCard: {
      padding: spacing.md,
      gap: spacing.xs,
    },
    sectionTitle: {
      ...typography.h3,
      color: colors.textPrimary,
    },
    helperCopy: {
      ...typography.caption,
      color: colors.textSecondary,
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
    noticeCard: {
      padding: spacing.md,
      backgroundColor: colors.warningLight,
      borderColor: colors.warning,
      gap: 4,
    },
    noticeTitle: {
      ...typography.bodySmall,
      fontWeight: '700',
      color: colors.warningText,
    },
    noticeBody: {
      ...typography.caption,
      color: colors.warningText,
    },
    summaryHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    staffName: {
      ...typography.h3,
      color: colors.textPrimary,
    },
    staffSub: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: 2,
    },
    summaryStatsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
      marginTop: spacing.xs,
    },
    roleList: {
      gap: spacing.xs,
      marginTop: spacing.xs,
    },
    roleOption: {
      padding: spacing.sm,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSubtle,
      gap: 2,
    },
    roleOptionActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
    },
    disabledControl: {
      opacity: 0.72,
    },
    roleTitleRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    roleName: {
      ...typography.bodySmall,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    roleNameActive: {
      color: colors.primary,
    },
    rolePermCount: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    searchInput: {
      height: 42,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: borderRadius.md,
      paddingHorizontal: spacing.sm,
      color: colors.textPrimary,
    },
    filterChipsRow: {
      flexDirection: 'row',
      gap: spacing.xs,
      marginTop: spacing.xs,
    },
    filterChip: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 6,
      borderRadius: borderRadius.full,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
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
    categoryCard: {
      padding: spacing.md,
      gap: spacing.sm,
    },
    categoryHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    categoryTitle: {
      ...typography.body,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    chevronText: {
      ...typography.caption,
      color: colors.primary,
      fontWeight: '700',
    },
    categoryBody: {
      gap: spacing.sm,
      paddingTop: spacing.xs,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    bulkActionsRow: {
      flexDirection: 'row',
      gap: spacing.xs,
    },
    bulkActionBtn: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 6,
      borderRadius: borderRadius.sm,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
    },
    bulkActionText: {
      ...typography.caption,
      color: colors.primary,
      fontWeight: '700',
    },
    permRow: {
      padding: spacing.sm,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      gap: 6,
    },
    permRowLocked: {
      opacity: 0.72,
      backgroundColor: colors.surfaceSubtle,
    },
    permHeaderRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: spacing.xs,
    },
    permName: {
      ...typography.bodySmall,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    permCode: {
      ...typography.caption,
      color: colors.textMuted,
    },
    permDesc: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    permControlsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.xs,
      flexWrap: 'wrap',
    },
    permStatusWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    permButtonsGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    resetChip: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 6,
      borderRadius: borderRadius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSubtle,
    },
    resetChipText: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '700',
    },
    togglePill: {
      paddingHorizontal: spacing.md,
      paddingVertical: 6,
      borderRadius: borderRadius.sm,
      borderWidth: 1,
    },
    togglePillOn: {
      backgroundColor: colors.errorLight,
      borderColor: colors.error,
    },
    togglePillOff: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    togglePillText: {
      ...typography.caption,
      fontWeight: '700',
    },
    togglePillTextOn: {
      color: colors.errorText,
    },
    togglePillTextOff: {
      color: colors.textInverse,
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
    stickyFooter: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      flexDirection: 'row',
      gap: spacing.sm,
      padding: spacing.md,
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    footerBtn: {
      flex: 1,
    },
    footerBtnPrimary: {
      flex: 2,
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
    modalDescription: {
      ...typography.bodySmall,
      color: colors.textSecondary,
    },
    modalButtons: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
  });
