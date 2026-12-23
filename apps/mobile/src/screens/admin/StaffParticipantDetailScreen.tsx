import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
  AppTextInput as TextInput,
  Badge,
  Button,
  Card,
  Header,
  KeyboardAwareModalView,
  StaffAccessGuard,
} from '../../components';
import { adminParticipantsApi } from '../../api/admin-participants.api';
import { useAuth } from '../../features/auth/AuthContext';
import { useStaffPermissions } from '../../features/auth/PermissionContext';
import { STAFF_ROUTE_REQUIRED_PERMISSIONS } from '../../navigation/staff-navigation';
import {
  extractParticipantApiError,
  formatParticipantDateTime,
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

type StaffParticipantDetailRouteProp = RouteProp<
  RootStackParamList,
  'StaffParticipantDetail'
>;
type NavProp = NativeStackNavigationProp<RootStackParamList>;

const InfoRow: React.FC<{
  label: string;
  value?: string | null;
  styles: ReturnType<typeof createStyles>;
}> = ({ label, value, styles }) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <View style={styles.infoValueWrap}>
      <Text style={value ? styles.infoValue : styles.infoPlaceholder}>
        {value || 'Not provided'}
      </Text>
    </View>
  </View>
);

const StaffParticipantDetailContent: React.FC<{
  conferenceEditionId: string;
  membershipId: string;
}> = ({ conferenceEditionId, membershipId }) => {
  const navigation = useNavigation<NavProp>();
  const queryClient = useQueryClient();
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { selectedMembership } = useAuth();
  const { hasPermission, refreshPermissions } = useStaffPermissions();

  const canRead = hasPermission('participant.read');
  const canUpdate = hasPermission('participant.update');
  const canInvite = hasPermission('invitation.create');
  const canRevoke = hasPermission('participant.revoke');

  const [resendOpen, setResendOpen] = useState(false);
  const [revokeAccountOpen, setRevokeAccountOpen] = useState(false);
  const [reactivateOpen, setReactivateOpen] = useState(false);
  const [revokeMembershipOpen, setRevokeMembershipOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const {
    data: participant,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ['staff-participant-detail', conferenceEditionId, membershipId],
    queryFn: () =>
      adminParticipantsApi.getParticipantDetail(conferenceEditionId, membershipId),
    enabled: Boolean(conferenceEditionId && membershipId && canRead),
  });

  useEffect(() => {
    const status = (error as { response?: { status?: number } } | null)?.response?.status;
    if (status === 403) {
      void refreshPermissions();
    }
  }, [error, refreshPermissions]);

  const invalidateParticipantQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ['staff-participant-detail', conferenceEditionId, membershipId],
      }),
      queryClient.invalidateQueries({
        queryKey: ['staff-participants', conferenceEditionId],
      }),
    ]);
  };

  const resendMutation = useMutation({
    mutationFn: () =>
      adminParticipantsApi.resendInvitation(conferenceEditionId, membershipId),
    onSuccess: async () => {
      setResendOpen(false);
      setActionError(null);
      await invalidateParticipantQueries();
      Alert.alert('Invitation Sent', 'A new single-use activation email was sent.');
    },
    onError: (err) => {
      const parsed = extractParticipantApiError(err, 'Failed to resend invitation.');
      if (parsed.status === 403) void refreshPermissions();
      setActionError(parsed.message);
    },
  });

  const revokeAccountMutation = useMutation({
    mutationFn: (revokeReason: string) =>
      adminParticipantsApi.revokeAccount(conferenceEditionId, membershipId, revokeReason),
    onSuccess: async () => {
      setRevokeAccountOpen(false);
      setReason('');
      setActionError(null);
      await invalidateParticipantQueries();
      Alert.alert(
        'Account Revoked',
        'Login access disabled while preserving registration and attendance history.'
      );
    },
    onError: (err) => {
      const parsed = extractParticipantApiError(err, 'Failed to revoke account.');
      if (parsed.status === 403) void refreshPermissions();
      setActionError(parsed.message);
    },
  });

  const reactivateMutation = useMutation({
    mutationFn: (reactivateReason?: string) =>
      adminParticipantsApi.reactivateAccount(
        conferenceEditionId,
        membershipId,
        reactivateReason
      ),
    onSuccess: async () => {
      setReactivateOpen(false);
      setReason('');
      setActionError(null);
      await invalidateParticipantQueries();
      Alert.alert('Account Reactivated', 'Participant access has been restored.');
    },
    onError: (err) => {
      const parsed = extractParticipantApiError(err, 'Failed to reactivate account.');
      if (parsed.status === 403) void refreshPermissions();
      setActionError(parsed.message);
    },
  });

  const revokeMembershipMutation = useMutation({
    mutationFn: (cancelReason: string) =>
      adminParticipantsApi.revokeMembership(
        conferenceEditionId,
        membershipId,
        cancelReason
      ),
    onSuccess: async () => {
      setRevokeMembershipOpen(false);
      setReason('');
      setActionError(null);
      await invalidateParticipantQueries();
      Alert.alert(
        'Membership Revoked',
        'Conference membership status updated to CANCELLED.'
      );
    },
    onError: (err) => {
      const parsed = extractParticipantApiError(err, 'Failed to revoke membership.');
      if (parsed.status === 403) void refreshPermissions();
      setActionError(parsed.message);
    },
  });

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <Header title="Participant Profile" onBack={() => navigation.goBack()} />
        <View style={styles.centered} testID="participant-detail-loading">
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.helperText}>Loading participant details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !participant) {
    const parsedErr = extractParticipantApiError(error, 'Failed to load participant details.');
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <Header title="Participant Profile" onBack={() => navigation.goBack()} />
        <Card variant="outlined" style={styles.errorCard} testID="participant-detail-error">
          <Text style={styles.errorTitle}>
            {parsedErr.status === 404
              ? 'Participant Not Found'
              : parsedErr.status === 403
                ? 'Access Restricted'
                : 'Could Not Load Participant'}
          </Text>
          <Text style={styles.helperText}>{parsedErr.message}</Text>
          {parsedErr.status !== 404 && (
            <Button title="Retry" variant="outline" onPress={() => void refetch()} />
          )}
        </Card>
      </SafeAreaView>
    );
  }

  const isRevoked =
    participant.membershipStatus === 'SUSPENDED' ||
    participant.accountStatus === 'SUSPENDED';
  const canResend =
    canInvite &&
    participant.activationStatus === 'PENDING' &&
    participant.accountStatus === 'PENDING' &&
    participant.membershipStatus !== 'CANCELLED' &&
    !isRevoked;
  const showRevokeAccount =
    canRevoke && !isRevoked && participant.membershipStatus !== 'CANCELLED';
  const showReactivateAccount = canRevoke && isRevoked;
  const showRevokeMembership =
    canRevoke && participant.membershipStatus !== 'CANCELLED';
  const hasAnyAction =
    canUpdate ||
    canResend ||
    showRevokeAccount ||
    showReactivateAccount ||
    showRevokeMembership;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header
        title={participant.name}
        subtitle={`Reg ID: ${participant.registrationId}`}
        onBack={() => navigation.goBack()}
        rightAction={
          canUpdate
            ? {
                label: 'Edit',
                onPress: () =>
                  navigation.navigate('StaffParticipantForm', {
                    conferenceEditionId,
                    mode: 'edit',
                    membershipId: participant.membershipId,
                  }),
              }
            : undefined
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading}
            onRefresh={() => void refetch()}
            tintColor={colors.primary}
          />
        }
      >
        {/* Hero Card */}
        <Card variant="elevated" style={styles.sectionCard}>
          <View style={styles.heroRow}>
            <View style={styles.heroAvatar}>
              <Text style={styles.heroInitials}>
                {getParticipantInitials(participant.name)}
              </Text>
            </View>
            <View style={styles.heroMeta}>
              <Text style={styles.heroName}>{participant.name}</Text>
              {(participant.designation || participant.affiliation) && (
                <Text style={styles.heroSub}>
                  {[participant.designation, participant.affiliation]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              )}
              <Text style={styles.regIdCode}>Reg ID: {participant.registrationId}</Text>
            </View>
          </View>

          <View style={styles.badgesRow}>
            <Badge
              label={`Membership: ${participant.membershipStatus}`}
              variant={getMembershipStatusBadgeVariant(participant.membershipStatus)}
            />
            <Badge
              label={`Account: ${participant.accountStatus}`}
              variant={getAccountStatusBadgeVariant(participant.accountStatus)}
            />
            <Badge
              label={participant.activationStatus}
              variant={getActivationStatusBadgeVariant(participant.activationStatus)}
            />
            {participant.participantCategory ? (
              <Badge label={participant.participantCategory} variant="primary" />
            ) : null}
          </View>

          {hasAnyAction && (
            <View style={styles.actionsWrap} testID="participant-actions-panel">
              {canUpdate && (
                <Button
                  title="Edit Participant"
                  variant="outline"
                  onPress={() =>
                    navigation.navigate('StaffParticipantForm', {
                      conferenceEditionId,
                      mode: 'edit',
                      membershipId: participant.membershipId,
                    })
                  }
                  testID="participant-edit-btn"
                />
              )}

              {canResend && (
                <Button
                  title="Resend Invitation"
                  variant="secondary"
                  onPress={() => {
                    setActionError(null);
                    setResendOpen(true);
                  }}
                  testID="participant-resend-invite-btn"
                />
              )}

              {showRevokeAccount && (
                <Button
                  title="Revoke Account Access"
                  variant="danger"
                  onPress={() => {
                    setActionError(null);
                    setReason('');
                    setRevokeAccountOpen(true);
                  }}
                  testID="participant-revoke-account-btn"
                />
              )}

              {showReactivateAccount && (
                <Button
                  title="Reactivate Account"
                  variant="primary"
                  onPress={() => {
                    setActionError(null);
                    setReason('');
                    setReactivateOpen(true);
                  }}
                  testID="participant-reactivate-account-btn"
                />
              )}

              {showRevokeMembership && (
                <Button
                  title="Cancel Membership"
                  variant="outline"
                  onPress={() => {
                    setActionError(null);
                    setReason('');
                    setRevokeMembershipOpen(true);
                  }}
                  testID="participant-revoke-membership-btn"
                />
              )}
            </View>
          )}
        </Card>

        {/* Personal Information */}
        <Card variant="outlined" style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Personal Information</Text>
          <InfoRow label="Full Name" value={participant.name} styles={styles} />
          <InfoRow label="Email" value={participant.email} styles={styles} />
          <InfoRow label="Phone" value={participant.phone} styles={styles} />
          <InfoRow label="Gender" value={participant.gender} styles={styles} />
          <InfoRow label="City" value={participant.city} styles={styles} />
          <InfoRow label="Country" value={participant.country} styles={styles} />
        </Card>

        {/* Organization Information */}
        <Card variant="outlined" style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Organization Information</Text>
          <InfoRow
            label="Organization / Affiliation"
            value={participant.affiliation}
            styles={styles}
          />
          <InfoRow
            label="Designation / Title"
            value={participant.designation}
            styles={styles}
          />
          <InfoRow label="Department" value={participant.department} styles={styles} />
        </Card>

        {/* Registration Information */}
        <Card variant="outlined" style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Registration Information</Text>
          <InfoRow
            label="Conference Edition"
            value={
              selectedMembership?.conference
                ? `${selectedMembership.conference.name} (${selectedMembership.conference.editionCode})`
                : conferenceEditionId
            }
            styles={styles}
          />
          <InfoRow
            label="Registration ID"
            value={participant.registrationId}
            styles={styles}
          />
          <InfoRow
            label="Category"
            value={participant.participantCategory}
            styles={styles}
          />
          <InfoRow
            label="Pass / Access Type"
            value={
              participant.passType === 'WORKSHOP_ONLY'
                ? 'Workshop Only'
                : participant.passType === 'CONFERENCE_ONLY'
                  ? 'Conference Only'
                  : 'Conference + Workshop'
            }
            styles={styles}
          />
          <InfoRow
            label="Registration Type"
            value={participant.registrationType || 'PARTICIPANT'}
            styles={styles}
          />
          <InfoRow
            label="Registration Status"
            value={participant.membershipStatus}
            styles={styles}
          />
          <InfoRow
            label="Registered On"
            value={formatParticipantDateTime(participant.createdAt)}
            styles={styles}
          />
        </Card>

        {/* Account & Invitation Information */}
        <Card variant="outlined" style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Account & Invitation</Text>
          <InfoRow
            label="Account Status"
            value={participant.accountStatus}
            styles={styles}
          />
          <InfoRow
            label="Activation Status"
            value={participant.activationStatus}
            styles={styles}
          />
          <InfoRow
            label="Invitation Status"
            value={
              participant.invitation?.status ?? 'Not sent (Direct Credentials)'
            }
            styles={styles}
          />
          <InfoRow
            label="Invitation Sent"
            value={formatParticipantDateTime(participant.invitation?.sentAt)}
            styles={styles}
          />
          <InfoRow
            label="Invitation Expires"
            value={formatParticipantDateTime(participant.invitation?.expiresAt)}
            styles={styles}
          />
          <InfoRow
            label="Last Sign-In"
            value={formatParticipantDateTime(participant.lastLoginAt)}
            styles={styles}
          />
        </Card>

        {/* Attendance Summary */}
        <Card variant="outlined" style={styles.sectionCard} testID="participant-attendance-card">
          <Text style={styles.sectionTitle}>Attendance Summary</Text>
          <InfoRow
            label="Event Check-In"
            value={
              participant.attendance?.eventCheckedIn ? 'Checked In' : 'Not Checked In'
            }
            styles={styles}
          />
          <InfoRow
            label="Check-In Time"
            value={formatParticipantDateTime(
              participant.attendance?.eventCheckedInAt
            )}
            styles={styles}
          />
          <InfoRow
            label="Sessions Attended"
            value={String(participant.attendance?.sessionsAttendedCount ?? 0)}
            styles={styles}
          />
        </Card>
      </ScrollView>

      {/* Resend Invitation Modal */}
      <Modal
        visible={resendOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!resendMutation.isPending) setResendOpen(false);
        }}
      >
        <View style={styles.modalBackdrop}>
          <Card variant="elevated" style={styles.modalCard} testID="participant-resend-modal">
            <Text style={styles.modalTitle}>Resend Activation Invitation?</Text>
            <Text style={styles.modalBody}>
              Creates a new single-use activation link for {participant.email} and invalidates earlier pending links.
            </Text>
            {actionError ? <Text style={styles.modalError}>{actionError}</Text> : null}
            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="outline"
                disabled={resendMutation.isPending}
                onPress={() => setResendOpen(false)}
              />
              <Button
                title={resendMutation.isPending ? 'Sending...' : 'Confirm Resend'}
                variant="primary"
                isLoading={resendMutation.isPending}
                onPress={() => {
                  if (resendMutation.isPending) return;
                  resendMutation.mutate();
                }}
                testID="participant-resend-confirm-btn"
              />
            </View>
          </Card>
        </View>
      </Modal>

      {/* Revoke Account Modal */}
      <Modal
        visible={revokeAccountOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!revokeAccountMutation.isPending) setRevokeAccountOpen(false);
        }}
      >
        <KeyboardAwareModalView style={styles.modalBackdrop}>
          <Card variant="elevated" style={styles.modalCard} testID="participant-revoke-account-modal">
            <Text style={[styles.modalTitle, { color: colors.error }]}>
              Revoke Participant Account Access?
            </Text>
            <Text style={styles.modalBody}>
              Disables login access for {participant.name} ({participant.registrationId}) while preserving conference registration and attendance history.
            </Text>
            <Text style={styles.modalLabel}>Reason (min 5 characters) *</Text>
            <TextInput
              value={reason}
              onChangeText={setReason}
              placeholder="Enter reason for audit log..."
              placeholderTextColor={colors.textMuted}
              multiline
              style={styles.modalTextarea}
              testID="participant-revoke-reason-input"
            />
            {actionError ? <Text style={styles.modalError}>{actionError}</Text> : null}
            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="outline"
                disabled={revokeAccountMutation.isPending}
                onPress={() => setRevokeAccountOpen(false)}
              />
              <Button
                title={revokeAccountMutation.isPending ? 'Revoking...' : 'Confirm Revoke'}
                variant="danger"
                isLoading={revokeAccountMutation.isPending}
                disabled={revokeAccountMutation.isPending || reason.trim().length < 5}
                onPress={() => {
                  if (revokeAccountMutation.isPending || reason.trim().length < 5) return;
                  revokeAccountMutation.mutate(reason.trim());
                }}
                testID="participant-revoke-confirm-btn"
              />
            </View>
          </Card>
        </KeyboardAwareModalView>
      </Modal>

      {/* Reactivate Account Modal */}
      <Modal
        visible={reactivateOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!reactivateMutation.isPending) setReactivateOpen(false);
        }}
      >
        <KeyboardAwareModalView style={styles.modalBackdrop}>
          <Card variant="elevated" style={styles.modalCard} testID="participant-reactivate-modal">
            <Text style={styles.modalTitle}>Reactivate Participant Account?</Text>
            <Text style={styles.modalBody}>
              Restores login access for {participant.name} ({participant.registrationId}).
            </Text>
            <Text style={styles.modalLabel}>Note (optional)</Text>
            <TextInput
              value={reason}
              onChangeText={setReason}
              placeholder="Optional note..."
              placeholderTextColor={colors.textMuted}
              style={styles.modalTextarea}
            />
            {actionError ? <Text style={styles.modalError}>{actionError}</Text> : null}
            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="outline"
                disabled={reactivateMutation.isPending}
                onPress={() => setReactivateOpen(false)}
              />
              <Button
                title={reactivateMutation.isPending ? 'Reactivating...' : 'Reactivate'}
                variant="primary"
                isLoading={reactivateMutation.isPending}
                onPress={() => {
                  if (reactivateMutation.isPending) return;
                  reactivateMutation.mutate(reason.trim() || undefined);
                }}
                testID="participant-reactivate-confirm-btn"
              />
            </View>
          </Card>
        </KeyboardAwareModalView>
      </Modal>

      {/* Revoke / Cancel Membership Modal */}
      <Modal
        visible={revokeMembershipOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!revokeMembershipMutation.isPending) setRevokeMembershipOpen(false);
        }}
      >
        <KeyboardAwareModalView style={styles.modalBackdrop}>
          <Card variant="elevated" style={styles.modalCard} testID="participant-cancel-membership-modal">
            <Text style={[styles.modalTitle, { color: colors.error }]}>
              Cancel Conference Membership?
            </Text>
            <Text style={styles.modalBody}>
              Cancels conference membership for {participant.name} ({participant.registrationId}) and revokes access to this edition.
            </Text>
            <Text style={styles.modalLabel}>Reason (min 5 characters) *</Text>
            <TextInput
              value={reason}
              onChangeText={setReason}
              placeholder="Enter cancellation reason..."
              placeholderTextColor={colors.textMuted}
              multiline
              style={styles.modalTextarea}
              testID="participant-cancel-reason-input"
            />
            {actionError ? <Text style={styles.modalError}>{actionError}</Text> : null}
            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="outline"
                disabled={revokeMembershipMutation.isPending}
                onPress={() => setRevokeMembershipOpen(false)}
              />
              <Button
                title={revokeMembershipMutation.isPending ? 'Cancelling...' : 'Confirm Cancel'}
                variant="danger"
                isLoading={revokeMembershipMutation.isPending}
                disabled={revokeMembershipMutation.isPending || reason.trim().length < 5}
                onPress={() => {
                  if (revokeMembershipMutation.isPending || reason.trim().length < 5) return;
                  revokeMembershipMutation.mutate(reason.trim());
                }}
                testID="participant-cancel-confirm-btn"
              />
            </View>
          </Card>
        </KeyboardAwareModalView>
      </Modal>
    </SafeAreaView>
  );
};

export const StaffParticipantDetailScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<StaffParticipantDetailRouteProp>();
  const { conferenceEditionId, membershipId } = route.params;
  const { selectedMembership } = useAuth();

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.StaffParticipantDetail}
      screenTitle="Participant Details"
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
      <StaffParticipantDetailContent
        conferenceEditionId={conferenceEditionId}
        membershipId={membershipId}
      />
    </StaffAccessGuard>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scrollContent: {
      padding: spacing.lg,
      gap: spacing.md,
      paddingBottom: spacing.huge,
    },
    sectionCard: {
      padding: spacing.lg,
      gap: spacing.sm,
    },
    heroRow: {
      flexDirection: 'row',
      gap: spacing.md,
      alignItems: 'center',
    },
    heroAvatar: {
      width: 56,
      height: 56,
      borderRadius: borderRadius.lg,
      backgroundColor: colors.primaryLight,
      justifyContent: 'center',
      alignItems: 'center',
    },
    heroInitials: {
      ...typography.h2,
      color: colors.primary,
    },
    heroMeta: {
      flex: 1,
      gap: 2,
    },
    heroName: {
      ...typography.h2,
      color: colors.textPrimary,
    },
    heroSub: {
      ...typography.bodySecondary,
      color: colors.textSecondary,
    },
    regIdCode: {
      ...typography.caption,
      color: colors.primary,
      fontWeight: '700',
    },
    badgesRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
      marginTop: spacing.xs,
    },
    actionsWrap: {
      marginTop: spacing.sm,
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      gap: spacing.sm,
    },
    sectionTitle: {
      ...typography.h3,
      color: colors.textPrimary,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingBottom: spacing.xs,
      marginBottom: spacing.xs,
    },
    infoRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: spacing.md,
      paddingVertical: spacing.xs,
      borderBottomWidth: 1,
      borderBottomColor: colors.surfaceSubtle,
    },
    infoLabel: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    infoValueWrap: {
      flex: 1,
      alignItems: 'flex-end',
    },
    infoValue: {
      ...typography.bodySecondary,
      color: colors.textPrimary,
      fontWeight: '600',
      textAlign: 'right',
    },
    infoPlaceholder: {
      ...typography.caption,
      color: colors.textMuted,
      textAlign: 'right',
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
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(15, 23, 42, 0.55)',
      justifyContent: 'center',
      padding: spacing.lg,
    },
    modalCard: {
      padding: spacing.lg,
      gap: spacing.sm,
    },
    modalTitle: {
      ...typography.h3,
      color: colors.textPrimary,
    },
    modalBody: {
      ...typography.bodySecondary,
      color: colors.textSecondary,
    },
    modalLabel: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textPrimary,
      marginTop: spacing.xs,
    },
    modalTextarea: {
      minHeight: 72,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: borderRadius.md,
      padding: spacing.md,
      color: colors.textPrimary,
      backgroundColor: colors.background,
      textAlignVertical: 'top',
    },
    modalError: {
      ...typography.caption,
      color: colors.error,
    },
    modalActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
  });
