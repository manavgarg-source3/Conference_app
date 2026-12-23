import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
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
import { adminStaffApi } from '../../api/admin-staff.api';
import { useAuth } from '../../features/auth/AuthContext';
import { useStaffPermissions } from '../../features/auth/PermissionContext';
import {
  extractStaffApiError,
  formatStaffDateTime,
  formatStaffTierLabel,
  getStaffInitials,
  getStaffLifecycleBadge,
} from '../../features/staff/staff-ui';
import { isValidStaffHttpUrl } from '../../features/staff/staff-validation';
import { STAFF_ROUTE_REQUIRED_PERMISSIONS } from '../../navigation/staff-navigation';
import {
  borderRadius,
  spacing,
  useAppTheme,
  type ThemeColors,
  type ThemeTypography,
} from '../../theme';
import type { RootStackParamList } from '../../types/navigation';

type StaffDetailRouteProp = RouteProp<RootStackParamList, 'StaffDetail'>;
type NavProp = NativeStackNavigationProp<RootStackParamList>;

const DetailRow: React.FC<{ label: string; value: string; styles: ReturnType<typeof createStyles> }> = ({
  label,
  value,
  styles,
}) => (
  <View style={styles.detailRow}>
    <Text style={styles.detailLabel}>{label}</Text>
    <Text style={styles.detailValue}>{value || '—'}</Text>
  </View>
);

const StaffDetailContent: React.FC<{
  conferenceEditionId: string;
  membershipId: string;
}> = ({ conferenceEditionId, membershipId }) => {
  const navigation = useNavigation<NavProp>();
  const queryClient = useQueryClient();
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { user } = useAuth();
  const { hasAnyPermission, hasPermission, refreshPermissions } = useStaffPermissions();

  const canUpdate = hasPermission('staff.update');
  const canManageStatus = hasPermission('staff.status.manage');
  const canDelete = hasPermission('staff.delete');
  const canManagePermissions = hasAnyPermission(['staff.permissions.manage', 'role.manage']);

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [statusReason, setStatusReason] = useState('');
  const [statusReasonError, setStatusReasonError] = useState<string | null>(null);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState('');

  const handledForbiddenRef = useRef(false);

  const detailQuery = useQuery({
    queryKey: ['staff-detail', conferenceEditionId, membershipId],
    queryFn: () => adminStaffApi.getStaffDetail(conferenceEditionId, membershipId),
    enabled: Boolean(conferenceEditionId && membershipId),
    retry: false,
  });

  useEffect(() => {
    const err = detailQuery.error as { response?: { status?: number } } | null;
    if (err?.response?.status === 403 && !handledForbiddenRef.current) {
      handledForbiddenRef.current = true;
      void refreshPermissions();
    } else if (!detailQuery.error) {
      handledForbiddenRef.current = false;
    }
  }, [detailQuery.error, refreshPermissions]);

  const statusMutation = useMutation({
    mutationFn: (payload: { isActive: boolean; reason: string; expectedVersion?: number }) =>
      adminStaffApi.updateStaffStatus(conferenceEditionId, membershipId, payload),
    onSuccess: async () => {
      setStatusModalOpen(false);
      setStatusReason('');
      setStatusReasonError(null);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['staff-detail', conferenceEditionId, membershipId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['staff-directory', conferenceEditionId],
        }),
      ]);
    },
    onError: (error) => {
      const parsed = extractStaffApiError(error, 'Failed to update staff status.');
      if (parsed.status === 403) {
        void refreshPermissions();
      }
      Alert.alert('Status Update Failed', parsed.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (reason?: string) =>
      adminStaffApi.deleteStaff(conferenceEditionId, membershipId, reason),
    onSuccess: async () => {
      setDeleteModalOpen(false);
      await queryClient.invalidateQueries({
        queryKey: ['staff-directory', conferenceEditionId],
      });
      navigation.goBack();
    },
    onError: (error) => {
      const parsed = extractStaffApiError(error, 'Failed to delete staff member.');
      if (parsed.status === 403) {
        void refreshPermissions();
      }
      Alert.alert('Delete Failed', parsed.message);
    },
  });

  const handleOpenLink = async (url: string | null) => {
    if (!url || !isValidStaffHttpUrl(url)) {
      Alert.alert('Invalid Link', 'This profile URL is not valid.');
      return;
    }
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Unable to Open Link', 'Could not launch external browser.');
    }
  };

  const parsedError = detailQuery.error
    ? extractStaffApiError(detailQuery.error, 'Could not load staff details.')
    : null;

  const staff = detailQuery.data?.staff;
  const auditLogs = detailQuery.data?.auditLogs ?? [];
  const isSelf = Boolean(user?.id && staff?.userId === user.id);
  const isPendingMembership = staff?.membershipStatus === 'PENDING';

  const handleConfirmStatusChange = () => {
    if (!staff) return;
    const trimmed = statusReason.trim();
    if (trimmed.length < 2) {
      setStatusReasonError('Please provide a reason (at least 2 characters).');
      return;
    }
    setStatusReasonError(null);
    statusMutation.mutate({
      isActive: !staff.isActive,
      reason: trimmed,
      expectedVersion: staff.version,
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <Header
        title="Staff Profile"
        subtitle={staff?.registrationId ?? 'Member details & access'}
        onBack={() => navigation.goBack()}
      />

      {detailQuery.isLoading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.stateMessage}>Loading staff profile...</Text>
        </View>
      ) : parsedError || !staff ? (
        <View style={styles.centerState}>
          <Card style={styles.stateCard}>
            <Text style={styles.errorTitle}>
              {parsedError?.status === 403 ? 'Access Denied' : 'Unable to Load Staff'}
            </Text>
            <Text style={styles.stateMessage}>
              {parsedError?.message ?? 'Staff record could not be found.'}
            </Text>
            <Button title="Retry" onPress={() => void detailQuery.refetch()} />
          </Card>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={detailQuery.isRefetching}
              onRefresh={() => void detailQuery.refetch()}
              tintColor={colors.primary}
            />
          }
        >
          <Card style={styles.sectionCard}>
            <View style={styles.heroRow}>
              {staff.avatarUrl ? (
                <Image source={{ uri: staff.avatarUrl }} style={styles.avatarImage} />
              ) : (
                <View style={styles.avatarFallback}>
                  <Text style={styles.avatarText}>{getStaffInitials(staff.fullName)}</Text>
                </View>
              )}

              <View style={styles.heroInfo}>
                <View style={styles.nameRow}>
                  <Text style={styles.heroName}>{staff.fullName}</Text>
                  {isSelf && <Badge label="You" variant="primary" />}
                </View>
                <Text style={styles.heroEmail}>{staff.email}</Text>
                <Text style={styles.heroRegId}>ID: {staff.registrationId}</Text>
              </View>
            </View>

            <View style={styles.badgeRow}>
              <Badge
                label={getStaffLifecycleBadge(staff).label}
                variant={getStaffLifecycleBadge(staff).variant}
              />
              <Badge label={formatStaffTierLabel(staff.staffTier)} variant="primary" />
              {staff.roles.map((r) => (
                <Badge key={r.id} label={r.name} variant="neutral" />
              ))}
              <Badge
                label={
                  staff.showOnMobileApp
                    ? 'Directory: Visible on App'
                    : 'Directory: Hidden on App'
                }
                variant={staff.showOnMobileApp ? 'success' : 'neutral'}
              />
            </View>

            {isSelf && (
              <View style={styles.noticeBox}>
                <Text style={styles.noticeText}>
                  Your own staff account: activating, deactivating, or editing your own
                  permissions is blocked for security.
                </Text>
              </View>
            )}
          </Card>

          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Actions</Text>
            <View style={styles.actionGrid}>
              <Button
                title={canManagePermissions ? 'Manage Permissions' : 'View Access'}
                onPress={() =>
                  navigation.navigate('StaffPermissionsPortal', {
                    conferenceEditionId,
                    membershipId: staff.membershipId,
                  })
                }
                testID="staff-detail-permissions-btn"
              />

              {canUpdate && (
                <Button
                  title="Edit Profile"
                  variant="outline"
                  onPress={() =>
                    navigation.navigate('StaffForm', {
                      conferenceEditionId,
                      mode: 'edit',
                      membershipId: staff.membershipId,
                    })
                  }
                  testID="staff-detail-edit-btn"
                />
              )}

              {canManageStatus && (
                <View style={styles.actionWithHint}>
                  <Button
                    title={staff.isActive ? 'Deactivate Staff' : 'Activate Staff'}
                    variant={staff.isActive ? 'secondary' : 'primary'}
                    disabled={isSelf || isPendingMembership || statusMutation.isPending}
                    onPress={() => {
                      setStatusReason('');
                      setStatusReasonError(null);
                      setStatusModalOpen(true);
                    }}
                    testID="staff-detail-status-btn"
                  />
                  {isPendingMembership && (
                    <Text style={styles.hintText}>
                      Pending staff must accept their invitation before activation.
                    </Text>
                  )}
                </View>
              )}

              {canDelete && (
                <Button
                  title="Remove Staff"
                  variant="danger"
                  disabled={isSelf || deleteMutation.isPending}
                  onPress={() => {
                    setDeleteReason('');
                    setDeleteModalOpen(true);
                  }}
                  testID="staff-detail-delete-btn"
                />
              )}
            </View>
          </Card>

          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Profile & Contact</Text>
            <DetailRow label="Phone" value={staff.phone ?? '—'} styles={styles} />
            <DetailRow label="Designation" value={staff.designation ?? '—'} styles={styles} />
            <DetailRow label="Department" value={staff.department ?? '—'} styles={styles} />
            <DetailRow
              label="Staff Tier"
              value={formatStaffTierLabel(staff.staffTier)}
              styles={styles}
            />
            <DetailRow
              label="Display Order"
              value={String(staff.displayOrder)}
              styles={styles}
            />
            <DetailRow
              label="Directory Visibility"
              value={
                staff.showOnMobileApp
                  ? 'Visible in Public App Directory (display only)'
                  : 'Hidden from Public App Directory'
              }
              styles={styles}
            />
          </Card>

          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Access & Account Lifecycle</Text>
            <DetailRow
              label="Roles"
              value={staff.roles.map((r) => r.name).join(', ') || 'None'}
              styles={styles}
            />
            <DetailRow
              label="Effective Permissions"
              value={String(staff.effectivePermissionCount)}
              styles={styles}
            />
            <DetailRow
              label="Custom Overrides"
              value={String(staff.overrideCount)}
              styles={styles}
            />
            <DetailRow
              label="Membership Status"
              value={staff.membershipStatus}
              styles={styles}
            />
            <DetailRow label="Account Status" value={staff.accountStatus} styles={styles} />
            <DetailRow
              label="Invitation Status"
              value={staff.invitationStatus ?? 'N/A'}
              styles={styles}
            />
            <DetailRow
              label="Created"
              value={formatStaffDateTime(staff.createdAt)}
              styles={styles}
            />
            <DetailRow
              label="Updated"
              value={formatStaffDateTime(staff.updatedAt)}
              styles={styles}
            />
          </Card>

          {(staff.linkedinUrl || staff.academicProfileUrl || staff.googleScholarUrl) && (
            <Card style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>External Profiles</Text>
              <View style={styles.linksColumn}>
                {staff.linkedinUrl && (
                  <Button
                    title="Open LinkedIn Profile"
                    variant="outline"
                    onPress={() => void handleOpenLink(staff.linkedinUrl)}
                  />
                )}
                {staff.academicProfileUrl && (
                  <Button
                    title="Open Academic Profile"
                    variant="outline"
                    onPress={() => void handleOpenLink(staff.academicProfileUrl)}
                  />
                )}
                {staff.googleScholarUrl && (
                  <Button
                    title="Open Google Scholar"
                    variant="outline"
                    onPress={() => void handleOpenLink(staff.googleScholarUrl)}
                  />
                )}
              </View>
            </Card>
          )}

          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Recent Audit History</Text>
            {auditLogs.length === 0 ? (
              <Text style={styles.mutedText}>No audit log entries recorded yet.</Text>
            ) : (
              auditLogs.map((log) => (
                <View key={log.id} style={styles.auditItem}>
                  <Text style={styles.auditAction}>{log.action}</Text>
                  <Text style={styles.auditMeta}>
                    {log.actorUser ? `${log.actorUser.name} (${log.actorUser.email})` : 'System'} •{' '}
                    {formatStaffDateTime(log.createdAt)}
                  </Text>
                </View>
              ))
            )}
          </Card>
        </ScrollView>
      )}

      <Modal visible={statusModalOpen} transparent animationType="fade">
        <KeyboardAwareModalView style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {staff?.isActive ? 'Deactivate Staff Member' : 'Activate Staff Member'}
            </Text>
            <Text style={styles.modalDescription}>
              {staff?.isActive
                ? 'Deactivating revokes active staff sessions and blocks conference admin access immediately.'
                : 'Reactivating restores conference staff access according to assigned permissions.'}
            </Text>
            <Input
              label="Reason *"
              value={statusReason}
              onChangeText={(text) => {
                setStatusReason(text);
                if (statusReasonError) setStatusReasonError(null);
              }}
              placeholder="Explain why status is changing (min 2 chars)"
              error={statusReasonError ?? undefined}
              multiline
              testID="staff-status-reason-input"
            />
            <View style={styles.modalButtons}>
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => setStatusModalOpen(false)}
                style={styles.modalBtn}
              />
              <Button
                title={staff?.isActive ? 'Confirm Deactivate' : 'Confirm Activate'}
                variant={staff?.isActive ? 'danger' : 'primary'}
                isLoading={statusMutation.isPending}
                onPress={handleConfirmStatusChange}
                style={styles.modalBtn}
                testID="staff-status-confirm-btn"
              />
            </View>
          </Card>
        </KeyboardAwareModalView>
      </Modal>

      <Modal visible={deleteModalOpen} transparent animationType="fade">
        <KeyboardAwareModalView style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={styles.modalTitle}>Remove Staff Member?</Text>
            <Text style={styles.modalDescription}>
              This removes {staff?.fullName}&apos;s conference staff membership and revokes
              access for this edition.
            </Text>
            <Input
              label="Reason (Optional)"
              value={deleteReason}
              onChangeText={setDeleteReason}
              placeholder="Optional reason for audit log"
              multiline
              testID="staff-delete-reason-input"
            />
            <View style={styles.modalButtons}>
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => setDeleteModalOpen(false)}
                style={styles.modalBtn}
              />
              <Button
                title="Confirm Remove"
                variant="danger"
                isLoading={deleteMutation.isPending}
                onPress={() => deleteMutation.mutate(deleteReason.trim() || undefined)}
                style={styles.modalBtn}
                testID="staff-delete-confirm-btn"
              />
            </View>
          </Card>
        </KeyboardAwareModalView>
      </Modal>
    </SafeAreaView>
  );
};

export const StaffDetailScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<StaffDetailRouteProp>();
  const { selectedMembership } = useAuth();
  const conferenceEditionId =
    route.params?.conferenceEditionId ?? selectedMembership?.conferenceEditionId ?? '';
  const membershipId = route.params?.membershipId ?? '';

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.StaffDetail}
      screenTitle="Staff Profile"
      onGoBack={() => navigation.goBack()}
    >
      <StaffDetailContent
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
    scrollContent: {
      padding: spacing.md,
      gap: spacing.md,
      paddingBottom: spacing.xxl,
    },
    sectionCard: {
      padding: spacing.md,
    },
    sectionTitle: {
      ...typography.h3,
      color: colors.textPrimary,
      marginBottom: spacing.sm,
    },
    heroRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    avatarImage: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: colors.surfaceSubtle,
    },
    avatarFallback: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: {
      ...typography.h3,
      color: colors.primary,
    },
    heroInfo: {
      flex: 1,
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      flexWrap: 'wrap',
    },
    heroName: {
      ...typography.h2,
      color: colors.textPrimary,
    },
    heroEmail: {
      ...typography.bodySmall,
      color: colors.textSecondary,
      marginTop: 2,
    },
    heroRegId: {
      ...typography.caption,
      color: colors.textMuted,
      marginTop: 2,
    },
    badgeRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginTop: spacing.md,
    },
    noticeBox: {
      marginTop: spacing.md,
      padding: spacing.sm,
      borderRadius: borderRadius.md,
      backgroundColor: colors.primaryLight,
    },
    noticeText: {
      ...typography.caption,
      color: colors.primaryDark,
    },
    actionGrid: {
      gap: spacing.sm,
    },
    actionWithHint: {
      gap: 4,
    },
    hintText: {
      ...typography.caption,
      color: colors.textSecondary,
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
    linksColumn: {
      gap: spacing.sm,
    },
    auditItem: {
      paddingVertical: spacing.xs,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    auditAction: {
      ...typography.bodySmall,
      color: colors.textPrimary,
      fontWeight: '600',
    },
    auditMeta: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: 2,
    },
    mutedText: {
      ...typography.bodySmall,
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
    modalDescription: {
      ...typography.bodySmall,
      color: colors.textSecondary,
    },
    modalButtons: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    modalBtn: {
      flex: 1,
    },
  });
