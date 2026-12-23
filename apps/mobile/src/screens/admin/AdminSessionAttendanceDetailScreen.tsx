import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  adminAttendanceApi,
  type SessionDirectoryParticipant,
  type SessionAttendanceStatus,
} from '../../api/admin-attendance.api';
import { Header, Card, Badge, Button, Input, KeyboardAwareModalView, StaffAccessGuard } from '../../components';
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

type RosterFilter = 'ALL' | 'UNMARKED' | SessionAttendanceStatus;

const SESSION_STATUS_BADGE: Record<
  SessionAttendanceStatus,
  'success' | 'warning' | 'error' | 'primary'
> = {
  PRESENT: 'success',
  LATE: 'warning',
  ABSENT: 'error',
  EXCUSED: 'primary',
};

function formatTimeWithTimezone(iso: string | null | undefined, timezone?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: timezone || undefined,
    });
  } catch {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  }
}

interface AdminSessionAttendanceDetailScreenProps {
  navigation: NativeStackNavigationProp<
    RootStackParamList,
    'AdminSessionAttendanceDetail'
  >;
  route: RouteProp<RootStackParamList, 'AdminSessionAttendanceDetail'>;
}

export const AdminSessionAttendanceDetailScreen: React.FC<
  AdminSessionAttendanceDetailScreenProps
> = ({ navigation, route }) => {
  const { conferenceEditionId, sessionTitle } = route.params;
  const { selectedMembership } = useAuth();

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminSessionAttendanceDetail}
      screenTitle={sessionTitle || 'Session Roster'}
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
      <AdminSessionAttendanceDetailContent navigation={navigation} route={route} />
    </StaffAccessGuard>
  );
};

const AdminSessionAttendanceDetailContent: React.FC<
  AdminSessionAttendanceDetailScreenProps
> = ({ navigation, route }) => {
  const { colors, typography, isDark } = useAppTheme();
  const styles = createStyles(colors, typography, isDark);
  const { conferenceEditionId, sessionId, sessionTitle } = route.params;
  const queryClient = useQueryClient();
  const { hasPermission, hasAllPermissions, refreshPermissions } = useStaffPermissions();

  const canReadSession = hasPermission('attendance.session.read');
  const canMarkSession = hasPermission('attendance.session.mark');
  const canCorrect = hasPermission('attendance.correct');
  const canScanSession = hasAllPermissions(['attendance.scan', 'attendance.session.mark']);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<RosterFilter>('ALL');
  const [actionError, setActionError] = useState<string | null>(null);
  const [modalTarget, setModalTarget] = useState<{
    participant: SessionDirectoryParticipant;
    initialStatus: SessionAttendanceStatus;
    isCorrection: boolean;
  } | null>(null);
  const [modalStatus, setModalStatus] = useState<SessionAttendanceStatus>('PRESENT');
  const [modalReason, setModalReason] = useState('');
  const [isMutating, setIsMutating] = useState(false);

  const mutatingRef = useRef(false);
  const contextRef = useRef({ conferenceEditionId, sessionId });

  useEffect(() => {
    contextRef.current = { conferenceEditionId, sessionId };
    mutatingRef.current = false;
    setSearchQuery('');
    setStatusFilter('ALL');
    setActionError(null);
    setModalTarget(null);
    setModalReason('');
    setIsMutating(false);
  }, [conferenceEditionId, sessionId]);

  const trimmedSearch = searchQuery.trim();
  const {
    data: directory,
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useQuery({
    queryKey: [
      'admin',
      'attendance',
      'session-directory',
      conferenceEditionId,
      sessionId,
      trimmedSearch,
    ],
    queryFn: () =>
      adminAttendanceApi.getSessionDirectory(
        conferenceEditionId,
        sessionId,
        trimmedSearch || undefined,
      ),
    enabled: Boolean(conferenceEditionId && sessionId && canReadSession),
  });

  useEffect(() => {
    const status = (error as { response?: { status?: number } } | null)?.response?.status;
    if (status === 403) {
      void refreshPermissions();
    }
  }, [error, refreshPermissions]);

  const participants = directory?.participants ?? [];
  const session = directory?.session;
  const sessionTimezone = session?.timezone;
  const isPublished = session?.status === 'PUBLISHED';
  const isMarkableSession = !session || session.status === 'PUBLISHED' || session.status === 'COMPLETED';

  const counts = useMemo(() => {
    const summary = {
      total: participants.length,
      PRESENT: 0,
      LATE: 0,
      ABSENT: 0,
      EXCUSED: 0,
      UNMARKED: 0,
    };
    for (const row of participants) {
      if (!row.attendance) {
        summary.UNMARKED += 1;
      } else {
        summary[row.attendance.status] += 1;
      }
    }
    return summary;
  }, [participants]);

  const filteredParticipants = useMemo(() => {
    return participants.filter((row) => {
      if (statusFilter === 'ALL') return true;
      if (statusFilter === 'UNMARKED') return !row.attendance;
      return row.attendance?.status === statusFilter;
    });
  }, [participants, statusFilter]);

  const submitMark = async (
    participant: SessionDirectoryParticipant,
    status: SessionAttendanceStatus,
    reason?: string,
  ) => {
    if (mutatingRef.current) return;
    const reqCtx = { conferenceEditionId, sessionId };
    mutatingRef.current = true;
    setIsMutating(true);
    setActionError(null);

    try {
      await adminAttendanceApi.markSession(
        conferenceEditionId,
        sessionId,
        participant.registrationId,
        status,
        reason?.trim() || undefined,
      );
      if (
        contextRef.current.conferenceEditionId !== reqCtx.conferenceEditionId ||
        contextRef.current.sessionId !== reqCtx.sessionId
      ) {
        return;
      }
      setModalTarget(null);
      setModalReason('');
      await queryClient.invalidateQueries({
        queryKey: ['admin', 'attendance', conferenceEditionId],
      });
    } catch (err: any) {
      if (
        contextRef.current.conferenceEditionId !== reqCtx.conferenceEditionId ||
        contextRef.current.sessionId !== reqCtx.sessionId
      ) {
        return;
      }
      if (err?.response?.status === 403) {
        void refreshPermissions();
      }
      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Unable to record session attendance.';
      setActionError(message);
    } finally {
      mutatingRef.current = false;
      setIsMutating(false);
    }
  };

  const handleQuickMark = (
    participant: SessionDirectoryParticipant,
    status: SessionAttendanceStatus,
  ) => {
    if (!canMarkSession) return;
    if (status === 'ABSENT' || status === 'EXCUSED') {
      setModalTarget({ participant, initialStatus: status, isCorrection: false });
      setModalStatus(status);
      setModalReason('');
      return;
    }
    void submitMark(participant, status);
  };

  const openCorrectionModal = (participant: SessionDirectoryParticipant) => {
    if (!participant.attendance || !canMarkSession || !canCorrect) return;
    setModalTarget({
      participant,
      initialStatus: participant.attendance.status,
      isCorrection: true,
    });
    setModalStatus(participant.attendance.status);
    setModalReason('');
  };

  const handleConfirmModal = () => {
    if (!modalTarget) return;
    const requiresReason =
      modalTarget.isCorrection || modalStatus === 'ABSENT' || modalStatus === 'EXCUSED';
    if (requiresReason && modalReason.trim().length < 5) {
      Alert.alert('Reason required', 'Please enter a reason of at least 5 characters.');
      return;
    }
    void submitMark(modalTarget.participant, modalStatus, modalReason.trim() || undefined);
  };

  const renderParticipant = ({ item }: { item: SessionDirectoryParticipant }) => {
    const att = item.attendance;
    const checkedTime = formatTimeWithTimezone(att?.checkInAt, sessionTimezone);

    return (
      <Card style={styles.participantCard}>
        <View style={styles.participantTopRow}>
          <View style={styles.participantInfo}>
            <Text style={styles.participantName}>{item.name}</Text>
            <Text style={styles.participantMeta}>{item.registrationId}</Text>
          </View>
          <Badge
            label={att ? att.status : 'UNMARKED'}
            variant={att ? SESSION_STATUS_BADGE[att.status] : 'neutral'}
          />
        </View>

        {att && (
          <View style={styles.attendanceDetails}>
            <Text style={styles.attendanceDetailText}>
              {att.checkInMethod ? `Method: ${att.checkInMethod}` : 'Recorded'}
              {checkedTime ? ` • ${checkedTime}` : ''}
            </Text>
          </View>
        )}

        {!att && canMarkSession && isMarkableSession && (
          <View style={styles.quickActionRow}>
            {(['PRESENT', 'LATE', 'ABSENT', 'EXCUSED'] as const).map((status) => (
              <TouchableOpacity
                key={status}
                activeOpacity={0.75}
                disabled={isMutating}
                onPress={() => handleQuickMark(item, status)}
                style={styles.quickMarkBtn}
              >
                <Text style={styles.quickMarkText}>
                  {status === 'PRESENT'
                    ? 'Present'
                    : status === 'LATE'
                      ? 'Late'
                      : status === 'ABSENT'
                        ? 'Absent'
                        : 'Excused'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {att && canMarkSession && isMarkableSession && (
          <View style={styles.correctionRow}>
            {canCorrect ? (
              <TouchableOpacity
                activeOpacity={0.75}
                disabled={isMutating}
                onPress={() => openCorrectionModal(item)}
                style={styles.correctBtn}
              >
                <Text style={styles.correctBtnText}>Update / Correct Status</Text>
              </TouchableOpacity>
            ) : (
              <Text style={styles.readOnlyNote}>
                Correction permission required to edit existing mark
              </Text>
            )}
          </View>
        )}
      </Card>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header
        title={session?.title || sessionTitle || 'Session Roster'}
        subtitle={
          session
            ? `${session.sessionDate || ''} ${formatTimeWithTimezone(session.startTime, sessionTimezone)}`.trim()
            : 'Session Attendance Roster'
        }
        onBack={() => navigation.goBack()}
        rightAction={
          canScanSession && isPublished
            ? {
                label: 'Scan QR',
                onPress: () =>
                  navigation.navigate('AdminScanner', {
                    conferenceEditionId,
                    sessionId,
                    sessionTitle: session?.title || sessionTitle,
                  }),
              }
            : undefined
        }
      />

      <View style={styles.summaryStrip}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryStat}>Total: {counts.total}</Text>
          <Text style={styles.summaryStat}>Present: {counts.PRESENT}</Text>
          <Text style={styles.summaryStat}>Late: {counts.LATE}</Text>
          <Text style={styles.summaryStat}>Unmarked: {counts.UNMARKED}</Text>
        </View>

        {canScanSession && isPublished && (
          <Button
            title="Scan QR for Session"
            variant="primary"
            onPress={() =>
              navigation.navigate('AdminScanner', {
                conferenceEditionId,
                sessionId,
                sessionTitle: session?.title || sessionTitle,
              })
            }
            style={styles.scanCta}
          />
        )}

        <Input
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search attendee name or Registration ID..."
          autoCapitalize="none"
          autoCorrect={false}
        />

        <View style={styles.filterChipsRow}>
          {(['ALL', 'UNMARKED', 'PRESENT', 'LATE', 'ABSENT', 'EXCUSED'] as const).map(
            (chip) => {
              const active = statusFilter === chip;
              return (
                <TouchableOpacity
                  key={chip}
                  activeOpacity={0.75}
                  onPress={() => setStatusFilter(chip)}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      active && styles.filterChipTextActive,
                    ]}
                  >
                    {chip}
                  </Text>
                </TouchableOpacity>
              );
            },
          )}
        </View>

        {Boolean(actionError) && (
          <Card style={styles.errorBanner}>
            <Text style={styles.errorText}>{actionError}</Text>
          </Card>
        )}
      </View>

      {isLoading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading session roster...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredParticipants}
          keyExtractor={(item) => item.membershipId}
          renderItem={renderParticipant}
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
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyTitle}>No Attendees Found</Text>
              <Text style={styles.emptySubtitle}>
                {trimmedSearch || statusFilter !== 'ALL'
                  ? 'Try clearing your search or status filter.'
                  : 'No active participants found for this conference edition.'}
              </Text>
            </View>
          }
        />
      )}

      <Modal
        visible={Boolean(modalTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isMutating) setModalTarget(null);
        }}
      >
        <KeyboardAwareModalView style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {modalTarget?.isCorrection
                ? 'Correct Session Attendance'
                : `Mark ${modalStatus}`}
            </Text>
            <Text style={styles.modalSubtitle}>
              {modalTarget?.participant.name} ({modalTarget?.participant.registrationId})
            </Text>

            {modalTarget?.isCorrection && (
              <View style={styles.modalStatusRow}>
                {(['PRESENT', 'LATE', 'ABSENT', 'EXCUSED'] as const).map((status) => {
                  const selected = modalStatus === status;
                  return (
                    <TouchableOpacity
                      key={status}
                      activeOpacity={0.75}
                      onPress={() => setModalStatus(status)}
                      style={[
                        styles.modalStatusChip,
                        selected && styles.modalStatusChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.modalStatusChipText,
                          selected && styles.modalStatusChipTextActive,
                        ]}
                      >
                        {status}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <Text style={styles.reasonLabel}>
              REASON{' '}
              {modalTarget?.isCorrection ||
              modalStatus === 'ABSENT' ||
              modalStatus === 'EXCUSED'
                ? '(REQUIRED, MIN 5 CHARS)'
                : '(OPTIONAL)'}
            </Text>
            <TextInput
              value={modalReason}
              onChangeText={setModalReason}
              placeholder="Enter audit reason (at least 5 characters)..."
              placeholderTextColor={colors.textMuted}
              multiline
              style={styles.reasonInput}
            />

            <View style={styles.modalButtons}>
              <Button
                title="Cancel"
                variant="outline"
                disabled={isMutating}
                onPress={() => setModalTarget(null)}
                style={styles.modalBtnHalf}
              />
              <Button
                title={isMutating ? 'Saving...' : 'Confirm'}
                variant="primary"
                disabled={isMutating}
                onPress={handleConfirmModal}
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
    summaryStrip: {
      paddingHorizontal: spacing.md,
      paddingTop: spacing.sm,
      gap: spacing.xs,
    },
    summaryRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.sm,
      borderRadius: borderRadius.md,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#e2e8f0',
    },
    summaryStat: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    scanCta: {
      marginVertical: spacing.xs,
    },
    filterChipsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
      marginBottom: spacing.xs,
    },
    filterChip: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 5,
      borderRadius: borderRadius.full,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#cbd5e1',
      backgroundColor: colors.surface,
    },
    filterChipActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    filterChipText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    filterChipTextActive: {
      color: '#ffffff',
    },
    errorBanner: {
      padding: spacing.sm,
      backgroundColor: isDark ? '#7f1d1d' : '#fef2f2',
      borderColor: colors.error,
      borderWidth: 1,
    },
    errorText: {
      ...typography.caption,
      color: colors.error,
      fontWeight: '600',
    },
    listContent: {
      padding: spacing.md,
      paddingBottom: spacing.huge,
      gap: spacing.sm,
    },
    participantCard: {
      padding: spacing.md,
      borderRadius: borderRadius.lg,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#eef2f6',
      marginBottom: spacing.sm,
    },
    participantTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: spacing.sm,
    },
    participantInfo: {
      flex: 1,
    },
    participantName: {
      ...typography.body,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    participantMeta: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: 2,
    },
    attendanceDetails: {
      marginTop: spacing.xs,
      paddingTop: spacing.xs,
      borderTopWidth: 1,
      borderTopColor: isDark ? colors.border : '#f1f5f9',
    },
    attendanceDetailText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    attendanceReasonText: {
      ...typography.caption,
      color: colors.textMuted,
      marginTop: 2,
      fontStyle: 'italic',
    },
    quickActionRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
      marginTop: spacing.sm,
    },
    quickMarkBtn: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 6,
      borderRadius: borderRadius.md,
      backgroundColor: isDark ? '#1e293b' : '#f1f5f9',
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#cbd5e1',
    },
    quickMarkText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    correctionRow: {
      marginTop: spacing.sm,
    },
    correctBtn: {
      alignSelf: 'flex-start',
      paddingHorizontal: spacing.sm + 2,
      paddingVertical: 6,
      borderRadius: borderRadius.md,
      backgroundColor: isDark ? '#312e81' : '#e0e7ff',
    },
    correctBtnText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.primary,
    },
    readOnlyNote: {
      ...typography.caption,
      color: colors.textMuted,
      fontSize: 11,
    },
    centerContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
    },
    loadingText: {
      ...typography.caption,
      marginTop: spacing.sm,
      color: colors.textSecondary,
    },
    emptyContainer: {
      alignItems: 'center',
      paddingVertical: spacing.huge,
      paddingHorizontal: spacing.lg,
    },
    emptyTitle: {
      ...typography.h3,
      color: colors.textSecondary,
      marginBottom: spacing.xs,
    },
    emptySubtitle: {
      ...typography.subtitle,
      color: colors.textMuted,
      textAlign: 'center',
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
    },
    modalTitle: {
      ...typography.h3,
      color: colors.textPrimary,
      marginBottom: 4,
    },
    modalSubtitle: {
      ...typography.caption,
      color: colors.textSecondary,
      marginBottom: spacing.md,
    },
    modalStatusRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
      marginBottom: spacing.md,
    },
    modalStatusChip: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 6,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#cbd5e1',
    },
    modalStatusChipActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    modalStatusChipText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    modalStatusChipTextActive: {
      color: '#ffffff',
    },
    reasonLabel: {
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.6,
      color: colors.textSecondary,
      marginBottom: spacing.xs,
    },
    reasonInput: {
      minHeight: 80,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#cbd5e1',
      borderRadius: borderRadius.md,
      padding: spacing.sm,
      color: colors.textPrimary,
      backgroundColor: colors.background,
      textAlignVertical: 'top',
      marginBottom: spacing.md,
    },
    modalButtons: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    modalBtnHalf: {
      flex: 1,
    },
  });
