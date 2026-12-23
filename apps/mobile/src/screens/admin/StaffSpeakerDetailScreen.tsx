import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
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
  KeyboardAwareModalView,
  StaffAccessGuard,
} from '../../components';
import { adminSpeakersApi } from '../../api/admin-speakers.api';
import { useAuth } from '../../features/auth/AuthContext';
import { useStaffPermissions } from '../../features/auth/PermissionContext';
import { STAFF_ROUTE_REQUIRED_PERMISSIONS } from '../../navigation/staff-navigation';
import {
  extractSpeakerApiError,
  formatSpeakerDateTime,
  getSpeakerInitials,
  getSpeakerStatusBadgeVariant,
  SPEAKER_STATUS_LABELS,
  SPEAKER_TRANSITION_LABELS,
} from '../../features/speakers/speaker-ui';
import { isSafeHttpUrl } from '../../features/speakers/speaker-validation';
import {
  borderRadius,
  spacing,
  useAppTheme,
  type ThemeColors,
  type ThemeTypography,
} from '../../theme';
import type { RootStackParamList } from '../../types/navigation';
import {
  VALID_SPEAKER_TRANSITIONS,
  type SpeakerStatus,
} from '../../types/speakers';

type StaffSpeakerDetailRouteProp = RouteProp<RootStackParamList, 'StaffSpeakerDetail'>;
type NavProp = NativeStackNavigationProp<RootStackParamList>;

const InfoRow: React.FC<{
  label: string;
  value?: string | null;
  onPress?: () => void;
  linkLabel?: string;
  styles: ReturnType<typeof createStyles>;
}> = ({ label, value, onPress, linkLabel, styles }) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    {onPress && value ? (
      <TouchableOpacity onPress={onPress} style={styles.infoValueWrap}>
        <Text style={styles.infoLink}>{linkLabel || value}</Text>
      </TouchableOpacity>
    ) : (
      <View style={styles.infoValueWrap}>
        <Text style={value ? styles.infoValue : styles.infoPlaceholder}>
          {value || 'Not provided'}
        </Text>
      </View>
    )}
  </View>
);

const StaffSpeakerDetailContent: React.FC<{
  conferenceEditionId: string;
  speakerId: string;
}> = ({ conferenceEditionId, speakerId }) => {
  const navigation = useNavigation<NavProp>();
  const queryClient = useQueryClient();
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { hasAnyPermission, hasPermission, refreshPermissions } = useStaffPermissions();

  const canRead = hasAnyPermission(['speaker.read', 'speaker.manage']);
  const canUpdate = hasAnyPermission(['speaker.update', 'speaker.manage']);
  const canManageStatus = hasAnyPermission(['speaker.status.manage', 'speaker.manage']);
  const canResendInvitation =
    hasAnyPermission(['speaker.read', 'speaker.manage']) &&
    hasPermission('invitation.create');
  const canRevokeAccount = canManageStatus || hasPermission('participant.revoke');
  const canManageNotes = canUpdate || canManageStatus;

  const [statusModalTarget, setStatusModalTarget] = useState<SpeakerStatus | null>(null);
  const [statusReason, setStatusReason] = useState('');
  const [statusError, setStatusError] = useState<string | null>(null);

  const [resendModalOpen, setResendModalOpen] = useState(false);
  const [resendError, setResendError] = useState<string | null>(null);

  const [revokeModalOpen, setRevokeModalOpen] = useState(false);
  const [reactivateModalOpen, setReactivateModalOpen] = useState(false);
  const [accountReason, setAccountReason] = useState('');
  const [accountError, setAccountError] = useState<string | null>(null);

  const {
    data: speaker,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ['staff-speaker-detail', conferenceEditionId, speakerId],
    queryFn: () => adminSpeakersApi.getSpeakerDetail(conferenceEditionId, speakerId),
    enabled: Boolean(conferenceEditionId && speakerId && canRead),
  });

  useEffect(() => {
    const status = (error as { response?: { status?: number } } | null)?.response?.status;
    if (status === 403) {
      void refreshPermissions();
    }
  }, [error, refreshPermissions]);

  const invalidateSpeakerQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ['staff-speaker-detail', conferenceEditionId, speakerId],
      }),
      queryClient.invalidateQueries({
        queryKey: ['staff-speakers', conferenceEditionId],
      }),
      queryClient.invalidateQueries({
        queryKey: ['staff-speakers-overview', conferenceEditionId],
      }),
    ]);
  };

  const transitionMutation = useMutation({
    mutationFn: (payload: { status: SpeakerStatus; reason?: string }) =>
      adminSpeakersApi.transitionStatus(conferenceEditionId, speakerId, payload),
    onSuccess: async (updated) => {
      setStatusModalTarget(null);
      setStatusReason('');
      setStatusError(null);
      await invalidateSpeakerQueries();
      Alert.alert(
        'Status Updated',
        `Speaker status changed to ${SPEAKER_STATUS_LABELS[updated.status] ?? updated.status}.`
      );
    },
    onError: (err) => {
      const parsed = extractSpeakerApiError(err, 'Failed to update speaker status.');
      if (parsed.status === 403) void refreshPermissions();
      setStatusError(parsed.message);
    },
  });

  const resendMutation = useMutation({
    mutationFn: () => adminSpeakersApi.resendInvitation(conferenceEditionId, speakerId),
    onSuccess: async () => {
      setResendModalOpen(false);
      setResendError(null);
      await invalidateSpeakerQueries();
      Alert.alert('Invitation Sent', 'A new single-use activation email was sent.');
    },
    onError: (err) => {
      const parsed = extractSpeakerApiError(err, 'Failed to resend speaker invitation.');
      if (parsed.status === 403) void refreshPermissions();
      setResendError(parsed.message);
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (reason: string) =>
      adminSpeakersApi.revokeAccount(conferenceEditionId, speakerId, reason),
    onSuccess: async () => {
      setRevokeModalOpen(false);
      setAccountReason('');
      setAccountError(null);
      await invalidateSpeakerQueries();
      Alert.alert(
        'Account Revoked',
        'Speaker login access revoked. Profile and session assignments remain preserved.'
      );
    },
    onError: (err) => {
      const parsed = extractSpeakerApiError(err, 'Failed to revoke speaker account.');
      if (parsed.status === 403) void refreshPermissions();
      setAccountError(parsed.message);
    },
  });

  const reactivateMutation = useMutation({
    mutationFn: (reason?: string) =>
      adminSpeakersApi.reactivateAccount(conferenceEditionId, speakerId, reason),
    onSuccess: async () => {
      setReactivateModalOpen(false);
      setAccountReason('');
      setAccountError(null);
      await invalidateSpeakerQueries();
      Alert.alert('Account Reactivated', 'Speaker login access has been restored.');
    },
    onError: (err) => {
      const parsed = extractSpeakerApiError(err, 'Failed to reactivate speaker account.');
      if (parsed.status === 403) void refreshPermissions();
      setAccountError(parsed.message);
    },
  });

  const openExternalUrl = async (url: string | null | undefined) => {
    if (!url || !isSafeHttpUrl(url)) return;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Unable to Open Link', 'Could not open this external link on the device.');
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <Header title="Speaker Profile" onBack={() => navigation.goBack()} />
        <View style={styles.centered} testID="speaker-detail-loading">
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.helperText}>Loading speaker details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !speaker) {
    const parsedErr = extractSpeakerApiError(error, 'Failed to load speaker details.');
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <Header title="Speaker Profile" onBack={() => navigation.goBack()} />
        <Card variant="outlined" style={styles.errorCard} testID="speaker-detail-error">
          <Text style={styles.errorTitle}>
            {parsedErr.status === 404
              ? 'Speaker Profile Not Found'
              : parsedErr.status === 403
                ? 'Access Restricted'
                : 'Could Not Load Speaker'}
          </Text>
          <Text style={styles.helperText}>{parsedErr.message}</Text>
          {parsedErr.status !== 404 && (
            <Button title="Retry" variant="outline" onPress={() => void refetch()} />
          )}
        </Card>
      </SafeAreaView>
    );
  }

  const primaryName = speaker.displayName || speaker.name;
  const roleSubtitle = [speaker.designation, speaker.affiliation].filter(Boolean).join(' · ');
  const isRevoked =
    speaker.accountStatus === 'SUSPENDED' || speaker.membershipStatus === 'SUSPENDED';
  const showResend =
    canResendInvitation &&
    speaker.membershipStatus === 'PENDING' &&
    speaker.accountStatus === 'PENDING' &&
    !isRevoked;
  const showRevoke = canRevokeAccount && !isRevoked;
  const showReactivate = canRevokeAccount && isRevoked;
  const validTransitions = VALID_SPEAKER_TRANSITIONS[speaker.status] ?? [];
  const hasAnyAction =
    canUpdate ||
    (canManageStatus && validTransitions.length > 0) ||
    showResend ||
    showRevoke ||
    showReactivate;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header
        title={primaryName}
        subtitle={`ID: ${speaker.registrationId}`}
        onBack={() => navigation.goBack()}
        rightAction={
          canUpdate
            ? {
                label: 'Edit',
                onPress: () =>
                  navigation.navigate('StaffSpeakerForm', {
                    conferenceEditionId,
                    mode: 'edit',
                    speakerId: speaker.id,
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
        {/* Hero Summary */}
        <Card variant="elevated" style={styles.sectionCard}>
          <View style={styles.heroRow}>
            {speaker.photoUrl ? (
              <Image
                source={{ uri: speaker.photoUrl }}
                style={styles.heroAvatarImg}
                accessibilityLabel={`${primaryName} photograph`}
              />
            ) : (
              <View style={styles.heroAvatarFallback}>
                <Text style={styles.heroInitials}>{getSpeakerInitials(primaryName)}</Text>
              </View>
            )}

            <View style={styles.heroMeta}>
              <Text style={styles.heroName}>{primaryName}</Text>
              {roleSubtitle ? <Text style={styles.heroSub}>{roleSubtitle}</Text> : null}
              <Text style={styles.regIdCode}>Speaker ID: {speaker.registrationId}</Text>
            </View>
          </View>

          <View style={styles.badgesRow}>
            <Badge
              label={SPEAKER_STATUS_LABELS[speaker.status] ?? speaker.status}
              variant={getSpeakerStatusBadgeVariant(speaker.status)}
            />
            <Badge
              label={`Account: ${speaker.accountStatus}`}
              variant={
                speaker.accountStatus === 'ACTIVE'
                  ? 'success'
                  : speaker.accountStatus === 'SUSPENDED'
                    ? 'error'
                    : 'warning'
              }
            />
            {speaker.speakerType ? (
              <Badge label={speaker.speakerType} variant="neutral" />
            ) : null}
          </View>

          {hasAnyAction && (
            <View style={styles.actionsWrap} testID="speaker-actions-panel">
              {canUpdate && (
                <Button
                  title="Edit Profile"
                  variant="outline"
                  onPress={() =>
                    navigation.navigate('StaffSpeakerForm', {
                      conferenceEditionId,
                      mode: 'edit',
                      speakerId: speaker.id,
                    })
                  }
                  testID="speaker-edit-btn"
                />
              )}

              {canManageStatus &&
                validTransitions.map((nextStatus) => (
                  <Button
                    key={nextStatus}
                    title={SPEAKER_TRANSITION_LABELS[nextStatus] ?? nextStatus}
                    variant={nextStatus === 'WITHDRAWN' || nextStatus === 'DECLINED' ? 'outline' : 'secondary'}
                    onPress={() => {
                      setStatusTargetReset(nextStatus);
                    }}
                    testID={`speaker-transition-${nextStatus}`}
                  />
                ))}

              {showResend && (
                <Button
                  title="Resend Invitation"
                  variant="outline"
                  onPress={() => {
                    setResendError(null);
                    setResendModalOpen(true);
                  }}
                  testID="speaker-resend-invite-btn"
                />
              )}

              {showRevoke && (
                <Button
                  title="Revoke Account"
                  variant="danger"
                  onPress={() => {
                    setAccountReason('');
                    setAccountError(null);
                    setRevokeModalOpen(true);
                  }}
                  testID="speaker-revoke-account-btn"
                />
              )}

              {showReactivate && (
                <Button
                  title="Reactivate Account"
                  variant="primary"
                  onPress={() => {
                    setAccountReason('');
                    setAccountError(null);
                    setReactivateModalOpen(true);
                  }}
                  testID="speaker-reactivate-account-btn"
                />
              )}
            </View>
          )}
        </Card>

        {/* Professional Profile */}
        <Card variant="outlined" style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Professional Profile</Text>
          <InfoRow label="Full Name" value={speaker.name} styles={styles} />
          <InfoRow label="Email" value={speaker.email} styles={styles} />
          <InfoRow label="Mobile" value={speaker.phone} styles={styles} />
          <InfoRow label="Organization" value={speaker.affiliation} styles={styles} />
          <InfoRow label="Designation" value={speaker.designation} styles={styles} />
          <InfoRow label="Department" value={speaker.department} styles={styles} />
          <InfoRow
            label="Location"
            value={[speaker.city, speaker.country].filter(Boolean).join(', ') || null}
            styles={styles}
          />
          <InfoRow label="Experience" value={speaker.experience} styles={styles} />
          <InfoRow
            label="LinkedIn"
            value={speaker.linkedinUrl}
            linkLabel="Open LinkedIn"
            onPress={() => void openExternalUrl(speaker.linkedinUrl)}
            styles={styles}
          />
          <InfoRow
            label="Website"
            value={speaker.websiteUrl}
            linkLabel="Open Website"
            onPress={() => void openExternalUrl(speaker.websiteUrl)}
            styles={styles}
          />

          {speaker.expertise.length > 0 && (
            <View style={styles.blockSection}>
              <Text style={styles.blockLabel}>Areas of Expertise</Text>
              <View style={styles.chipsWrap}>
                {speaker.expertise.map((item) => (
                  <Badge key={item} label={item} variant="neutral" />
                ))}
              </View>
            </View>
          )}

          {speaker.bio ? (
            <View style={styles.blockSection}>
              <Text style={styles.blockLabel}>Biography</Text>
              <Text style={styles.bioText}>{speaker.bio}</Text>
            </View>
          ) : null}
        </Card>

        {/* Assigned Sessions */}
        <Card variant="outlined" style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>
            Assigned Sessions ({speaker.assignedSessions?.length ?? speaker.assignedSessionsCount ?? 0})
          </Text>
          {!speaker.assignedSessions || speaker.assignedSessions.length === 0 ? (
            <Text style={styles.mutedBody}>
              No sessions assigned yet. Sessions are linked from Programme management.
            </Text>
          ) : (
            <View style={styles.listGap}>
              {speaker.assignedSessions.map((sess) => (
                <View key={sess.id} style={styles.sessionBox} testID={`speaker-session-${sess.id}`}>
                  <View style={styles.sessionTopRow}>
                    <Text style={styles.sessionTitle}>{sess.title}</Text>
                    <Badge label={sess.role} variant="primary" />
                  </View>
                  <Text style={styles.sessionMeta}>
                    {sess.sessionType} · {sess.status}
                    {sess.startsAt ? ` · ${formatSpeakerDateTime(sess.startsAt)}` : ''}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </Card>

        {/* Account & Invitation */}
        <Card variant="outlined" style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Account & Invitation</Text>
          <InfoRow label="Account Status" value={speaker.accountStatus} styles={styles} />
          <InfoRow label="Activation Status" value={speaker.activationStatus} styles={styles} />
          <InfoRow
            label="Invitation Status"
            value={speaker.invitation?.status ?? 'Not invited (Direct Credentials)'}
            styles={styles}
          />
          <InfoRow
            label="Invitation Sent"
            value={formatSpeakerDateTime(speaker.invitation?.sentAt)}
            styles={styles}
          />
          <InfoRow
            label="Invitation Expires"
            value={formatSpeakerDateTime(speaker.invitation?.expiresAt)}
            styles={styles}
          />
          <InfoRow
            label="Last Sign-In"
            value={formatSpeakerDateTime(speaker.lastLoginAt)}
            styles={styles}
          />
          {canManageNotes && speaker.internalNotes ? (
            <View style={styles.notesBox} testID="speaker-internal-notes">
              <Text style={styles.notesTitle}>Internal Admin Notes</Text>
              <Text style={styles.notesBody}>{speaker.internalNotes}</Text>
            </View>
          ) : null}
        </Card>

        {/* Activity History */}
        <Card variant="outlined" style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Activity History</Text>
          {!speaker.auditHistory || speaker.auditHistory.length === 0 ? (
            <Text style={styles.mutedBody}>No activity records found.</Text>
          ) : (
            <View style={styles.listGap}>
              {speaker.auditHistory.map((entry) => (
                <View key={entry.id} style={styles.auditRow}>
                  <View style={styles.sessionTopRow}>
                    <Text style={styles.auditAction}>{entry.action}</Text>
                    <Text style={styles.auditTime}>{formatSpeakerDateTime(entry.createdAt)}</Text>
                  </View>
                  {entry.actorName ? (
                    <Text style={styles.auditActor}>By {entry.actorName}</Text>
                  ) : null}
                </View>
              ))}
            </View>
          )}
        </Card>
      </ScrollView>

      {/* Status Transition Confirmation Modal */}
      <Modal
        visible={Boolean(statusModalTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!transitionMutation.isPending) setStatusModalTarget(null);
        }}
      >
        <KeyboardAwareModalView style={styles.modalBackdrop}>
          <Card variant="elevated" style={styles.modalCard} testID="speaker-status-modal">
            <Text style={styles.modalTitle}>Confirm Status Change</Text>
            <Text style={styles.modalBody}>
              Change speaker status from {speaker.status} to {statusModalTarget}?
            </Text>
            <Text style={styles.modalLabel}>Reason (optional)</Text>
            <TextInput
              value={statusReason}
              onChangeText={setStatusReason}
              placeholder="Optional note for audit history"
              placeholderTextColor={colors.textMuted}
              multiline
              style={styles.modalTextarea}
            />
            {statusError ? <Text style={styles.modalError}>{statusError}</Text> : null}
            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="outline"
                disabled={transitionMutation.isPending}
                onPress={() => setStatusModalTarget(null)}
              />
              <Button
                title={transitionMutation.isPending ? 'Updating...' : 'Confirm'}
                variant="primary"
                isLoading={transitionMutation.isPending}
                onPress={() => {
                  if (!statusModalTarget || transitionMutation.isPending) return;
                  transitionMutation.mutate({
                    status: statusModalTarget,
                    reason: statusReason.trim() || undefined,
                  });
                }}
                testID="speaker-status-confirm-btn"
              />
            </View>
          </Card>
        </KeyboardAwareModalView>
      </Modal>

      {/* Resend Invitation Modal */}
      <Modal
        visible={resendModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!resendMutation.isPending) setResendModalOpen(false);
        }}
      >
        <View style={styles.modalBackdrop}>
          <Card variant="elevated" style={styles.modalCard}>
            <Text style={styles.modalTitle}>Resend Speaker Invitation?</Text>
            <Text style={styles.modalBody}>
              This issues a new single-use activation link to {speaker.email} and invalidates any previous unused link.
            </Text>
            {resendError ? <Text style={styles.modalError}>{resendError}</Text> : null}
            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="outline"
                disabled={resendMutation.isPending}
                onPress={() => setResendModalOpen(false)}
              />
              <Button
                title={resendMutation.isPending ? 'Sending...' : 'Confirm Resend'}
                variant="primary"
                isLoading={resendMutation.isPending}
                onPress={() => {
                  if (resendMutation.isPending) return;
                  resendMutation.mutate();
                }}
                testID="speaker-resend-confirm-btn"
              />
            </View>
          </Card>
        </View>
      </Modal>

      {/* Revoke Account Modal */}
      <Modal
        visible={revokeModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!revokeMutation.isPending) setRevokeModalOpen(false);
        }}
      >
        <KeyboardAwareModalView style={styles.modalBackdrop}>
          <Card variant="elevated" style={styles.modalCard} testID="speaker-revoke-modal">
            <Text style={[styles.modalTitle, { color: colors.error }]}>
              Revoke Speaker Login Account?
            </Text>
            <Text style={styles.modalBody}>
              Disables login access and active sessions for {speaker.name} ({speaker.registrationId}), while keeping their profile and scheduled sessions intact.
            </Text>
            <Text style={styles.modalLabel}>Reason (required, min 5 characters) *</Text>
            <TextInput
              value={accountReason}
              onChangeText={setAccountReason}
              placeholder="Enter reason for revocation..."
              placeholderTextColor={colors.textMuted}
              multiline
              style={styles.modalTextarea}
              testID="speaker-revoke-reason-input"
            />
            {accountError ? <Text style={styles.modalError}>{accountError}</Text> : null}
            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="outline"
                disabled={revokeMutation.isPending}
                onPress={() => setRevokeModalOpen(false)}
              />
              <Button
                title={revokeMutation.isPending ? 'Revoking...' : 'Confirm Revocation'}
                variant="danger"
                isLoading={revokeMutation.isPending}
                disabled={revokeMutation.isPending || accountReason.trim().length < 5}
                onPress={() => {
                  if (revokeMutation.isPending || accountReason.trim().length < 5) return;
                  revokeMutation.mutate(accountReason.trim());
                }}
                testID="speaker-revoke-confirm-btn"
              />
            </View>
          </Card>
        </KeyboardAwareModalView>
      </Modal>

      {/* Reactivate Account Modal */}
      <Modal
        visible={reactivateModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!reactivateMutation.isPending) setReactivateModalOpen(false);
        }}
      >
        <KeyboardAwareModalView style={styles.modalBackdrop}>
          <Card variant="elevated" style={styles.modalCard}>
            <Text style={styles.modalTitle}>Reactivate Speaker Account?</Text>
            <Text style={styles.modalBody}>
              Restore login access for {speaker.name} ({speaker.registrationId}).
            </Text>
            <Text style={styles.modalLabel}>Note (optional)</Text>
            <TextInput
              value={accountReason}
              onChangeText={setAccountReason}
              placeholder="Optional note"
              placeholderTextColor={colors.textMuted}
              style={styles.modalTextarea}
            />
            {accountError ? <Text style={styles.modalError}>{accountError}</Text> : null}
            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="outline"
                disabled={reactivateMutation.isPending}
                onPress={() => setReactivateModalOpen(false)}
              />
              <Button
                title={reactivateMutation.isPending ? 'Reactivating...' : 'Reactivate'}
                variant="primary"
                isLoading={reactivateMutation.isPending}
                onPress={() => {
                  if (reactivateMutation.isPending) return;
                  reactivateMutation.mutate(accountReason.trim() || undefined);
                }}
                testID="speaker-reactivate-confirm-btn"
              />
            </View>
          </Card>
        </KeyboardAwareModalView>
      </Modal>
    </SafeAreaView>
  );

  function setStatusTargetReset(nextStatus: SpeakerStatus) {
    setStatusReason('');
    setStatusError(null);
    setStatusModalTarget(nextStatus);
  }
};

export const StaffSpeakerDetailScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<StaffSpeakerDetailRouteProp>();
  const { conferenceEditionId, speakerId } = route.params;
  const { selectedMembership } = useAuth();

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.StaffSpeakerDetail}
      screenTitle="Speaker Details"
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
      <StaffSpeakerDetailContent
        conferenceEditionId={conferenceEditionId}
        speakerId={speakerId}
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
    heroAvatarImg: {
      width: 60,
      height: 60,
      borderRadius: borderRadius.lg,
      backgroundColor: colors.surfaceSubtle,
    },
    heroAvatarFallback: {
      width: 60,
      height: 60,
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
    infoLink: {
      ...typography.bodySecondary,
      color: colors.primary,
      fontWeight: '700',
      textAlign: 'right',
    },
    infoPlaceholder: {
      ...typography.caption,
      color: colors.textMuted,
      textAlign: 'right',
    },
    blockSection: {
      marginTop: spacing.sm,
      gap: spacing.xs,
    },
    blockLabel: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    chipsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    bioText: {
      ...typography.bodySecondary,
      color: colors.textPrimary,
      lineHeight: 20,
    },
    mutedBody: {
      ...typography.bodySecondary,
      color: colors.textSecondary,
    },
    listGap: {
      gap: spacing.sm,
    },
    sessionBox: {
      padding: spacing.md,
      borderRadius: borderRadius.md,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
      gap: spacing.xs,
    },
    sessionTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: spacing.sm,
    },
    sessionTitle: {
      ...typography.bodySecondary,
      fontWeight: '700',
      color: colors.textPrimary,
      flex: 1,
    },
    sessionMeta: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    notesBox: {
      marginTop: spacing.sm,
      padding: spacing.md,
      borderRadius: borderRadius.md,
      backgroundColor: colors.warningLight,
      borderWidth: 1,
      borderColor: colors.warning,
      gap: spacing.xs,
    },
    notesTitle: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.warningText,
    },
    notesBody: {
      ...typography.bodySecondary,
      color: colors.warningText,
    },
    auditRow: {
      paddingVertical: spacing.xs,
      borderBottomWidth: 1,
      borderBottomColor: colors.surfaceSubtle,
      gap: 2,
    },
    auditAction: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textPrimary,
      flex: 1,
    },
    auditTime: {
      ...typography.caption,
      color: colors.textMuted,
    },
    auditActor: {
      ...typography.caption,
      color: colors.textSecondary,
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
