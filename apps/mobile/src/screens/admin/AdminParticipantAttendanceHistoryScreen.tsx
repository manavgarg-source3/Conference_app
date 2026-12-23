import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  adminAttendanceApi,
  type ParticipantEventHistoryEntry,
} from '../../api/admin-attendance.api';
import { Header, Card, Badge, Button, KeyboardAwareModalView, StaffAccessGuard } from '../../components';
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
import type { RootStackParamList } from '../../types/navigation';

function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString([], {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}

interface AdminParticipantAttendanceHistoryScreenProps {
  navigation: NativeStackNavigationProp<
    RootStackParamList,
    'AdminParticipantAttendanceHistory'
  >;
  route: RouteProp<RootStackParamList, 'AdminParticipantAttendanceHistory'>;
}

export const AdminParticipantAttendanceHistoryScreen: React.FC<
  AdminParticipantAttendanceHistoryScreenProps
> = ({ navigation, route }) => {
  const { conferenceEditionId } = route.params;
  const { selectedMembership } = useAuth();

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={
        STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminParticipantAttendanceHistory
      }
      screenTitle="Participant Attendance History"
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
      <AdminParticipantAttendanceHistoryContent navigation={navigation} route={route} />
    </StaffAccessGuard>
  );
};

const AdminParticipantAttendanceHistoryContent: React.FC<
  AdminParticipantAttendanceHistoryScreenProps
> = ({ navigation, route }) => {
  const { colors, typography, isDark } = useAppTheme();
  const styles = createStyles(colors, typography, isDark);
  const { conferenceEditionId, registrationId, participantName } = route.params;
  const queryClient = useQueryClient();
  const { hasPermission, refreshPermissions } = useStaffPermissions();

  const canReadHistory = hasPermission('attendance.event.read');
  const canCorrect = hasPermission('attendance.correct');

  const [correctionTarget, setCorrectionTarget] =
    useState<ParticipantEventHistoryEntry | null>(null);
  const [checkInAtInput, setCheckInAtInput] = useState('');
  const [checkOutAtInput, setCheckOutAtInput] = useState('');
  const [reason, setReason] = useState('');
  const [correctionError, setCorrectionError] = useState<string | null>(null);
  const [isCorrecting, setIsCorrecting] = useState(false);

  const mutatingRef = useRef(false);
  const contextRef = useRef({ conferenceEditionId, registrationId });

  useEffect(() => {
    contextRef.current = { conferenceEditionId, registrationId };
    mutatingRef.current = false;
    setCorrectionTarget(null);
    setReason('');
    setCorrectionError(null);
  }, [conferenceEditionId, registrationId]);

  const {
    data: history = [],
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useQuery<ParticipantEventHistoryEntry[]>({
    queryKey: ['admin', 'attendance', 'history', conferenceEditionId, registrationId],
    queryFn: () =>
      adminAttendanceApi.getParticipantHistory(conferenceEditionId, registrationId),
    enabled: Boolean(conferenceEditionId && registrationId && canReadHistory),
  });

  useEffect(() => {
    const status = (error as { response?: { status?: number } } | null)?.response?.status;
    if (status === 403) {
      void refreshPermissions();
    }
  }, [error, refreshPermissions]);

  const openCorrection = (entry: ParticipantEventHistoryEntry) => {
    if (!canCorrect) return;
    setCorrectionTarget(entry);
    setCheckInAtInput(entry.checkInAt);
    setCheckOutAtInput(entry.checkOutAt || '');
    setReason('');
    setCorrectionError(null);
  };

  const submitCorrection = async () => {
    if (!correctionTarget || mutatingRef.current) return;
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 5) {
      setCorrectionError('Reason must be at least 5 characters.');
      return;
    }

    const parsedIn = new Date(checkInAtInput.trim());
    if (!checkInAtInput.trim() || Number.isNaN(parsedIn.getTime())) {
      setCorrectionError('Check-in timestamp must be a valid ISO date/time.');
      return;
    }

    const trimmedOut = checkOutAtInput.trim();
    let parsedOutIso: string | null = null;
    if (trimmedOut) {
      const parsedOut = new Date(trimmedOut);
      if (Number.isNaN(parsedOut.getTime()) || parsedOut < parsedIn) {
        setCorrectionError('Check-out timestamp must be valid and on or after check-in.');
        return;
      }
      parsedOutIso = parsedOut.toISOString();
    }

    const reqCtx = { conferenceEditionId, registrationId };
    mutatingRef.current = true;
    setIsCorrecting(true);
    setCorrectionError(null);

    try {
      await adminAttendanceApi.correctEventAttendance(
        reqCtx.conferenceEditionId,
        correctionTarget.id,
        {
          checkInAt: parsedIn.toISOString(),
          checkOutAt: parsedOutIso,
          reason: trimmedReason,
        },
      );
      if (
        contextRef.current.conferenceEditionId !== reqCtx.conferenceEditionId ||
        contextRef.current.registrationId !== reqCtx.registrationId
      ) {
        return;
      }
      setCorrectionTarget(null);
      await queryClient.invalidateQueries({
        queryKey: ['admin', 'attendance', reqCtx.conferenceEditionId],
      });
    } catch (err: any) {
      if (
        contextRef.current.conferenceEditionId !== reqCtx.conferenceEditionId ||
        contextRef.current.registrationId !== reqCtx.registrationId
      ) {
        return;
      }
      if (err?.response?.status === 403) {
        void refreshPermissions();
      }
      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to save attendance correction.';
      setCorrectionError(message);
    } finally {
      mutatingRef.current = false;
      setIsCorrecting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header
        title={participantName || 'Attendance History'}
        subtitle={`Registration ID: ${registrationId}`}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
            tintColor={colors.primary}
          />
        }
      >
        <Card style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>
            {participantName || 'Participant'} ({registrationId})
          </Text>
          <Text style={styles.mutedText}>
            Event Check-In Entries: {history.length}
          </Text>
        </Card>

        {isLoading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.mutedText}>Loading attendance history...</Text>
          </View>
        ) : history.length === 0 ? (
          <Card style={styles.card}>
            <Text style={styles.cardTitle}>No Event Check-Ins Found</Text>
            <Text style={styles.mutedText}>
              This participant has no recorded event check-in events yet.
            </Text>
          </Card>
        ) : (
          history.map((entry) => (
            <Card key={entry.id} style={styles.card}>
              <View style={styles.entryHeader}>
                <Badge
                  label={entry.status}
                  variant={entry.status === 'CHECKED_IN' ? 'success' : 'neutral'}
                />
                <Text style={styles.methodText}>{entry.checkInMethod}</Text>
              </View>
              <Text style={styles.entryTime}>
                Check-In: {formatTimestamp(entry.checkInAt)}
              </Text>
              {entry.checkOutAt && (
                <Text style={styles.entryTime}>
                  Check-Out: {formatTimestamp(entry.checkOutAt)} (
                  {entry.checkOutMethod || 'MANUAL'})
                </Text>
              )}
              {canCorrect && (
                <Button
                  title="Correct Record"
                  variant="outline"
                  onPress={() => openCorrection(entry)}
                  style={styles.correctBtn}
                />
              )}
            </Card>
          ))
        )}
      </ScrollView>

      <Modal
        visible={Boolean(correctionTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isCorrecting) setCorrectionTarget(null);
        }}
      >
        <KeyboardAwareModalView style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={styles.modalTitle}>Correct Event Attendance</Text>
            <Text style={styles.mutedText}>Registration ID: {registrationId}</Text>

            <Text style={styles.modalLabel}>CHECK-IN TIMESTAMP (ISO)</Text>
            <TextInput
              value={checkInAtInput}
              onChangeText={setCheckInAtInput}
              style={styles.modalInput}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <Text style={styles.modalLabel}>
              CHECK-OUT TIMESTAMP (ISO, OPTIONAL)
            </Text>
            <TextInput
              value={checkOutAtInput}
              onChangeText={setCheckOutAtInput}
              placeholder="Optional YYYY-MM-DDTHH:mm:ssZ"
              placeholderTextColor={colors.textMuted}
              style={styles.modalInput}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <Text style={styles.modalLabel}>AUDIT REASON (MIN 5 CHARS)</Text>
            <TextInput
              value={reason}
              onChangeText={setReason}
              placeholder="Reason for timestamp correction..."
              placeholderTextColor={colors.textMuted}
              multiline
              style={[styles.modalInput, styles.reasonArea]}
            />

            {Boolean(correctionError) && (
              <Text style={styles.errorText}>{correctionError}</Text>
            )}

            <View style={styles.modalButtons}>
              <Button
                title="Cancel"
                variant="outline"
                disabled={isCorrecting}
                onPress={() => setCorrectionTarget(null)}
                style={styles.modalBtnHalf}
              />
              <Button
                title={isCorrecting ? 'Saving...' : 'Save'}
                variant="primary"
                disabled={isCorrecting}
                onPress={() => {
                  void submitCorrection();
                }}
                style={styles.modalBtnHalf}
              />
            </View>
          </Card>
        </KeyboardAwareModalView>
      </Modal>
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
    scrollContent: {
      padding: spacing.md,
      paddingBottom: spacing.huge,
      gap: spacing.md,
    },
    summaryCard: {
      padding: spacing.md,
      borderRadius: borderRadius.lg,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#eef2f6',
      gap: 4,
    },
    summaryTitle: {
      ...typography.h3,
      color: colors.textPrimary,
    },
    card: {
      padding: spacing.md,
      borderRadius: borderRadius.lg,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#eef2f6',
      gap: spacing.xs,
    },
    cardTitle: {
      ...typography.h3,
      fontSize: 15,
      color: colors.textPrimary,
    },
    entryHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    methodText: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    entryTime: {
      ...typography.caption,
      color: colors.textPrimary,
    },
    correctBtn: {
      marginTop: spacing.xs,
    },
    centerBox: {
      alignItems: 'center',
      paddingVertical: spacing.xl,
      gap: spacing.sm,
    },
    mutedText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    errorText: {
      ...typography.caption,
      color: colors.error,
      fontWeight: '600',
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(15, 23, 42, 0.65)',
      justifyContent: 'center',
      padding: spacing.md,
    },
    modalCard: {
      padding: spacing.lg,
      borderRadius: borderRadius.lg,
      gap: spacing.xs,
    },
    modalTitle: {
      ...typography.h3,
      color: colors.textPrimary,
    },
    modalLabel: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.textSecondary,
      marginTop: spacing.xs,
    },
    modalInput: {
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#cbd5e1',
      borderRadius: borderRadius.md,
      padding: spacing.sm,
      color: colors.textPrimary,
      backgroundColor: colors.background,
    },
    reasonArea: {
      minHeight: 72,
      textAlignVertical: 'top',
    },
    modalButtons: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    modalBtnHalf: {
      flex: 1,
    },
  });
