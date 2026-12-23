import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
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
import { adminProgrammeApi } from '../../api/admin-programme.api';
import { useAuth } from '../../features/auth/AuthContext';
import { useStaffPermissions } from '../../features/auth/PermissionContext';
import {
  extractProgrammeApiError,
  SPEAKER_SESSION_ROLE_LABELS,
} from '../../features/programme/programme-ui';
import { STAFF_ROUTE_REQUIRED_PERMISSIONS } from '../../navigation/staff-navigation';
import {
  borderRadius,
  spacing,
  useAppTheme,
  type ThemeColors,
  type ThemeTypography,
} from '../../theme';
import type { RootStackParamList } from '../../types/navigation';
import {
  SPEAKER_SESSION_ROLES,
  type AssignedSpeaker,
  type SpeakerSessionRole,
} from '../../types/programme';

type RouteProps = RouteProp<RootStackParamList, 'StaffProgrammeSpeakerAssign'>;
type NavProp = NativeStackNavigationProp<RootStackParamList>;

const StaffProgrammeSpeakerAssignContent: React.FC<{
  conferenceEditionId: string;
  sessionId: string;
}> = ({ conferenceEditionId, sessionId }) => {
  const navigation = useNavigation<NavProp>();
  const queryClient = useQueryClient();
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { refreshPermissions } = useStaffPermissions();

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [selectedSpeakerId, setSelectedSpeakerId] = useState('');
  const [role, setRole] = useState<SpeakerSessionRole>('PRESENTER');
  const [isModerator, setIsModerator] = useState(false);
  const [displayOrder, setDisplayOrder] = useState('0');
  const [bannerError, setBannerError] = useState<string | null>(null);

  const [editingAssignment, setEditingAssignment] = useState<AssignedSpeaker | null>(null);
  const [editRole, setEditRole] = useState<SpeakerSessionRole>('PRESENTER');
  const [editModerator, setEditModerator] = useState(false);
  const [editOrder, setEditOrder] = useState('0');

  const handledForbiddenRef = useRef(false);

  const sessionQuery = useQuery({
    queryKey: ['staff-programme-session', conferenceEditionId, sessionId],
    queryFn: () => adminProgrammeApi.getSession(conferenceEditionId, sessionId),
    enabled: Boolean(conferenceEditionId && sessionId),
    retry: false,
  });

  const eligibleQuery = useQuery({
    queryKey: ['staff-programme-eligible-speakers', conferenceEditionId, appliedSearch],
    queryFn: () =>
      adminProgrammeApi.listEligibleSpeakers(
        conferenceEditionId,
        appliedSearch || undefined
      ),
    enabled: Boolean(conferenceEditionId),
    retry: false,
  });

  useEffect(() => {
    const err = (sessionQuery.error || eligibleQuery.error) as {
      response?: { status?: number };
    } | null;
    if (err?.response?.status === 403 && !handledForbiddenRef.current) {
      handledForbiddenRef.current = true;
      void refreshPermissions();
    } else if (!err) {
      handledForbiddenRef.current = false;
    }
  }, [eligibleQuery.error, refreshPermissions, sessionQuery.error]);

  const invalidateSessionCaches = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ['staff-programme-session', conferenceEditionId, sessionId],
      }),
      queryClient.invalidateQueries({
        queryKey: ['staff-programme-sessions', conferenceEditionId],
      }),
      queryClient.invalidateQueries({
        queryKey: ['staff-programme-schedule', conferenceEditionId],
      }),
    ]);
  };

  const assignMutation = useMutation({
    mutationFn: () =>
      adminProgrammeApi.assignSpeaker(conferenceEditionId, sessionId, {
        speakerProfileId: selectedSpeakerId,
        role,
        isModerator,
        displayOrder: Number.parseInt(displayOrder.trim() || '0', 10) || 0,
      }),
    onSuccess: async () => {
      setSelectedSpeakerId('');
      setRole('PRESENTER');
      setIsModerator(false);
      setDisplayOrder('0');
      setBannerError(null);
      await invalidateSessionCaches();
    },
    onError: (err) => {
      const parsed = extractProgrammeApiError(err, 'Failed to assign speaker.');
      if (parsed.status === 403) void refreshPermissions();
      setBannerError(parsed.message);
    },
  });

  const updateAssignmentMutation = useMutation({
    mutationFn: () =>
      adminProgrammeApi.updateSpeakerAssignment(
        conferenceEditionId,
        sessionId,
        editingAssignment?.speakerProfileId ?? '',
        {
          role: editRole,
          isModerator: editModerator,
          displayOrder: Number.parseInt(editOrder.trim() || '0', 10) || 0,
        }
      ),
    onSuccess: async () => {
      setEditingAssignment(null);
      setBannerError(null);
      await invalidateSessionCaches();
    },
    onError: (err) => {
      setEditingAssignment(null);
      const parsed = extractProgrammeApiError(err, 'Could not update speaker assignment.');
      if (parsed.status === 403) void refreshPermissions();
      setBannerError(parsed.message);
    },
  });

  const removeMutation = useMutation({
    mutationFn: (speakerProfileId: string) =>
      adminProgrammeApi.removeSpeakerAssignment(
        conferenceEditionId,
        sessionId,
        speakerProfileId
      ),
    onSuccess: async () => {
      setBannerError(null);
      await invalidateSessionCaches();
    },
    onError: (err) => {
      const parsed = extractProgrammeApiError(err, 'Could not remove speaker assignment.');
      if (parsed.status === 403) void refreshPermissions();
      setBannerError(parsed.message);
    },
  });

  const assignedSpeakers = sessionQuery.data?.speakers ?? [];
  const assignedIds = useMemo(
    () => new Set(assignedSpeakers.map((s) => s.speakerProfileId)),
    [assignedSpeakers]
  );

  const availableSpeakers = useMemo(
    () => (eligibleQuery.data ?? []).filter((sp) => !assignedIds.has(sp.id)),
    [assignedIds, eligibleQuery.data]
  );

  const handleAssignPress = () => {
    if (!selectedSpeakerId) {
      setBannerError('Select an eligible speaker first.');
      return;
    }
    if (assignedIds.has(selectedSpeakerId)) {
      setBannerError('This speaker is already assigned to the session.');
      return;
    }
    setBannerError(null);
    assignMutation.mutate();
  };

  const confirmRemove = (sp: AssignedSpeaker) => {
    Alert.alert('Remove Speaker', `Remove ${sp.name} from this session?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => removeMutation.mutate(sp.speakerProfileId),
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <Header
        title="Session Speakers"
        subtitle={sessionQuery.data?.title ?? 'Assign confirmed speakers'}
        onBack={() => navigation.goBack()}
      />

      {sessionQuery.isLoading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.mutedText}>Loading session speaker roster...</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {Boolean(bannerError) && (
            <Card style={styles.bannerErrorCard}>
              <Text style={styles.bannerErrorText} testID="speaker-assign-error">
                {bannerError}
              </Text>
            </Card>
          )}

          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>
              Currently Assigned ({assignedSpeakers.length})
            </Text>
            {assignedSpeakers.length === 0 ? (
              <Text style={styles.mutedText}>
                No speakers assigned yet. Only confirmed speakers with active memberships
                can be assigned.
              </Text>
            ) : (
              assignedSpeakers.map((sp) => (
                <View key={sp.assignmentId} style={styles.assignedRow}>
                  <View style={styles.flexOne}>
                    <View style={styles.badgeLine}>
                      <Text style={styles.speakerName}>{sp.name}</Text>
                      <Badge
                        label={SPEAKER_SESSION_ROLE_LABELS[sp.role]}
                        variant="primary"
                      />
                      {sp.isModerator && <Badge label="Moderator" variant="warning" />}
                    </View>
                    {(sp.designation || sp.affiliation) && (
                      <Text style={styles.mutedText}>
                        {[sp.designation, sp.affiliation].filter(Boolean).join(' • ')}
                      </Text>
                    )}
                    <Text style={styles.orderMeta}>Order #{sp.displayOrder}</Text>
                  </View>
                  <View style={styles.rowActions}>
                    <TouchableOpacity
                      onPress={() => {
                        setEditingAssignment(sp);
                        setEditRole(sp.role);
                        setEditModerator(sp.isModerator);
                        setEditOrder(String(sp.displayOrder));
                      }}
                      style={styles.smallBtn}
                      testID={`edit-assigned-speaker-${sp.speakerProfileId}`}
                    >
                      <Text style={styles.smallBtnText}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => confirmRemove(sp)}
                      disabled={removeMutation.isPending}
                      style={[styles.smallBtn, styles.removeBtn]}
                      testID={`remove-assigned-speaker-${sp.speakerProfileId}`}
                    >
                      <Text style={styles.removeBtnText}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </Card>

          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Assign Eligible Speaker</Text>
            <View style={styles.searchRow}>
              <TextInput
                value={searchInput}
                onChangeText={setSearchInput}
                onSubmitEditing={() => setAppliedSearch(searchInput.trim())}
                placeholder="Search confirmed speakers..."
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
                testID="eligible-speaker-search-input"
              />
              <TouchableOpacity
                onPress={() => setAppliedSearch(searchInput.trim())}
                style={styles.searchBtn}
                testID="eligible-speaker-search-btn"
              >
                <Text style={styles.searchBtnText}>Find</Text>
              </TouchableOpacity>
            </View>

            {eligibleQuery.isLoading ? (
              <ActivityIndicator color={colors.primary} style={styles.inlineLoader} />
            ) : availableSpeakers.length === 0 ? (
              <Text style={styles.mutedText}>
                No unassigned confirmed speakers match your search. Manage or confirm
                speakers in Speaker Management.
              </Text>
            ) : (
              <View style={styles.candidateList}>
                {availableSpeakers.map((sp) => {
                  const selected = selectedSpeakerId === sp.id;
                  return (
                    <TouchableOpacity
                      key={sp.id}
                      onPress={() => setSelectedSpeakerId(sp.id)}
                      style={[
                        styles.candidateCard,
                        selected && styles.candidateCardActive,
                      ]}
                      testID={`eligible-speaker-option-${sp.id}`}
                    >
                      <View style={styles.candidateHeader}>
                        <Text
                          style={[
                            styles.speakerName,
                            selected && { color: colors.primary },
                          ]}
                        >
                          {sp.name}
                        </Text>
                        <Badge label={sp.status} variant="success" />
                      </View>
                      {(sp.designation || sp.affiliation) && (
                        <Text style={styles.mutedText}>
                          {[sp.designation, sp.affiliation].filter(Boolean).join(' • ')}
                        </Text>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <Text style={styles.selectorLabel}>Session Role</Text>
            <View style={styles.wrapChips}>
              {SPEAKER_SESSION_ROLES.map((r) => {
                const active = role === r;
                return (
                  <TouchableOpacity
                    key={r}
                    style={[styles.choiceChip, active && styles.choiceChipActive]}
                    onPress={() => setRole(r)}
                    testID={`assign-role-${r}`}
                  >
                    <Text
                      style={[
                        styles.choiceChipText,
                        active && styles.choiceChipTextActive,
                      ]}
                    >
                      {SPEAKER_SESSION_ROLE_LABELS[r]}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.switchRow}>
              <Text style={styles.selectorLabel}>Mark as Moderator</Text>
              <Switch
                value={isModerator}
                onValueChange={setIsModerator}
                testID="assign-moderator-switch"
              />
            </View>

            <Input
              label="Display Order"
              value={displayOrder}
              onChangeText={setDisplayOrder}
              keyboardType="number-pad"
            />

            <Button
              title="Assign Selected Speaker"
              disabled={!selectedSpeakerId || assignMutation.isPending}
              isLoading={assignMutation.isPending}
              onPress={handleAssignPress}
              testID="assign-speaker-submit-btn"
            />
          </Card>
        </ScrollView>
      )}

      <Modal visible={Boolean(editingAssignment)} transparent animationType="fade">
        <KeyboardAwareModalView style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              Update Role: {editingAssignment?.name}
            </Text>
            <View style={styles.wrapChips}>
              {SPEAKER_SESSION_ROLES.map((r) => {
                const active = editRole === r;
                return (
                  <TouchableOpacity
                    key={r}
                    style={[styles.choiceChip, active && styles.choiceChipActive]}
                    onPress={() => setEditRole(r)}
                  >
                    <Text
                      style={[
                        styles.choiceChipText,
                        active && styles.choiceChipTextActive,
                      ]}
                    >
                      {SPEAKER_SESSION_ROLE_LABELS[r]}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.selectorLabel}>Moderator</Text>
              <Switch value={editModerator} onValueChange={setEditModerator} />
            </View>
            <Input
              label="Display Order"
              value={editOrder}
              onChangeText={setEditOrder}
              keyboardType="number-pad"
            />
            <View style={styles.modalButtons}>
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => setEditingAssignment(null)}
                style={styles.flexOne}
              />
              <Button
                title="Save"
                isLoading={updateAssignmentMutation.isPending}
                onPress={() => updateAssignmentMutation.mutate()}
                style={styles.flexOne}
              />
            </View>
          </Card>
        </KeyboardAwareModalView>
      </Modal>
    </SafeAreaView>
  );
};

export const StaffProgrammeSpeakerAssignScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<RouteProps>();
  const { selectedMembership } = useAuth();
  const conferenceEditionId =
    route.params?.conferenceEditionId ?? selectedMembership?.conferenceEditionId ?? '';
  const sessionId = route.params?.sessionId ?? '';

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.StaffProgrammeSpeakerAssign}
      screenTitle="Assign Speakers"
      onGoBack={() => navigation.goBack()}
    >
      <StaffProgrammeSpeakerAssignContent
        conferenceEditionId={conferenceEditionId}
        sessionId={sessionId}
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
      paddingBottom: spacing.xxl,
    },
    sectionCard: {
      padding: spacing.md,
      gap: spacing.sm,
    },
    sectionTitle: {
      ...typography.h3,
      color: colors.textPrimary,
    },
    mutedText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    orderMeta: {
      ...typography.caption,
      color: colors.textMuted,
      marginTop: 2,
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
    assignedRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: spacing.xs,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: spacing.sm,
    },
    badgeLine: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 6,
    },
    speakerName: {
      ...typography.bodySmall,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    rowActions: {
      flexDirection: 'row',
      gap: 6,
    },
    smallBtn: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: borderRadius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSubtle,
    },
    smallBtnText: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    removeBtn: {
      borderColor: colors.error,
      backgroundColor: colors.errorLight,
    },
    removeBtnText: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.errorText,
    },
    searchRow: {
      flexDirection: 'row',
      gap: spacing.xs,
      alignItems: 'center',
    },
    searchInput: {
      flex: 1,
      height: 42,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: borderRadius.md,
      paddingHorizontal: spacing.sm,
      color: colors.textPrimary,
    },
    searchBtn: {
      backgroundColor: colors.primary,
      borderRadius: borderRadius.md,
      paddingHorizontal: spacing.md,
      height: 42,
      justifyContent: 'center',
    },
    searchBtnText: {
      ...typography.caption,
      color: colors.textInverse,
      fontWeight: '700',
    },
    inlineLoader: {
      marginVertical: spacing.md,
    },
    candidateList: {
      gap: spacing.xs,
    },
    candidateCard: {
      padding: spacing.sm,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSubtle,
      gap: 2,
    },
    candidateCardActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
    },
    candidateHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    selectorLabel: {
      ...typography.bodySmall,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    wrapChips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    choiceChip: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 7,
      borderRadius: borderRadius.md,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
    },
    choiceChipActive: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    choiceChipText: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    choiceChipTextActive: {
      color: colors.primary,
    },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    centerState: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.lg,
      gap: spacing.sm,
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
    modalButtons: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
  });
