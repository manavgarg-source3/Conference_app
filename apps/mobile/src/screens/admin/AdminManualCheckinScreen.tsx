import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { adminAttendanceApi, type ScanResult } from '../../api/admin-attendance.api';
import { adminParticipantsApi } from '../../api/admin-participants.api';
import type { ParticipantDirectoryRecord } from '../../types/participants';
import { Header, Input, Button, Card, Badge, StaffAccessGuard } from '../../components';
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

interface AdminManualCheckinScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'AdminManualCheckin'>;
  route: RouteProp<RootStackParamList, 'AdminManualCheckin'>;
}

export const AdminManualCheckinScreen: React.FC<AdminManualCheckinScreenProps> = ({
  navigation,
  route,
}) => {
  const { conferenceEditionId } = route.params;
  const { selectedMembership } = useAuth();

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminManualCheckin}
      screenTitle="Manual Check-In"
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
      <AdminManualCheckinContent navigation={navigation} route={route} />
    </StaffAccessGuard>
  );
};

const AdminManualCheckinContent: React.FC<AdminManualCheckinScreenProps> = ({
  navigation,
  route,
}) => {
  const { colors, typography, isDark } = useAppTheme();
  const styles = createStyles(colors, typography, isDark);
  const { conferenceEditionId } = route.params;
  const queryClient = useQueryClient();
  const { hasPermission, refreshPermissions } = useStaffPermissions();

  const canManualCheckIn = hasPermission('attendance.event.checkin');
  const canCheckOut = hasPermission('attendance.event.checkout');
  const canScan = hasPermission('attendance.scan');
  const canReadParticipants = hasPermission('participant.read');
  const canReadEventHistory = hasPermission('attendance.event.read');

  const [registrationId, setRegistrationId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedParticipant, setSelectedParticipant] =
    useState<ParticipantDirectoryRecord | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState<ScanResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const editionRef = useRef(conferenceEditionId);

  useEffect(() => {
    editionRef.current = conferenceEditionId;
    submittingRef.current = false;
    setRegistrationId('');
    setSearchQuery('');
    setSelectedParticipant(null);
    setLastResult(null);
    setErrorMessage(null);
    setIsSubmitting(false);
  }, [conferenceEditionId]);

  const trimmedSearch = searchQuery.trim();
  const {
    data: searchResults,
    isFetching: isSearchingParticipants,
    error: searchError,
  } = useQuery({
    queryKey: ['admin', 'attendance', 'manual-lookup', conferenceEditionId, trimmedSearch],
    queryFn: () =>
      adminParticipantsApi.listParticipants(conferenceEditionId, {
        search: trimmedSearch,
        membershipStatus: 'ACTIVE',
        limit: 8,
        page: 1,
      }),
    enabled: Boolean(conferenceEditionId && canReadParticipants && trimmedSearch.length >= 2),
  });

  useEffect(() => {
    const status = (searchError as { response?: { status?: number } } | null)?.response?.status;
    if (status === 403) {
      void refreshPermissions();
    }
  }, [searchError, refreshPermissions]);

  const handleManualCheckIn = async () => {
    if (submittingRef.current) return;
    if (!canManualCheckIn) {
      setErrorMessage('You do not have permission to perform manual check-in.');
      return;
    }
    const trimmed = registrationId.trim();
    if (!trimmed) {
      setErrorMessage('Please enter a participant registration ID.');
      return;
    }

    const requestEditionId = conferenceEditionId;
    submittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);
    setLastResult(null);

    try {
      const result = await adminAttendanceApi.manualCheckIn(requestEditionId, trimmed);
      if (editionRef.current !== requestEditionId) return;
      setLastResult(result);
      void queryClient.invalidateQueries({
        queryKey: ['admin', 'attendance', requestEditionId],
      });
    } catch (err: any) {
      if (editionRef.current !== requestEditionId) return;
      if (err?.response?.status === 403) {
        void refreshPermissions();
      }
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to check in participant. Please verify the registration ID.';
      setErrorMessage(msg);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleCheckOut = async () => {
    if (submittingRef.current) return;
    if (!canCheckOut) {
      setErrorMessage('You do not have permission to perform check-out.');
      return;
    }
    const trimmed = registrationId.trim();
    if (!trimmed) {
      setErrorMessage('Please enter a participant registration ID.');
      return;
    }

    const requestEditionId = conferenceEditionId;
    submittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);
    setLastResult(null);

    try {
      const result = await adminAttendanceApi.checkOut(requestEditionId, trimmed);
      if (editionRef.current !== requestEditionId) return;
      const checkoutAtt = result.attendance as
        | { id?: string; checkOutAt?: string | null }
        | undefined;
      setLastResult({
        duplicate: false,
        participant: result.participant,
        attendance: {
          id: checkoutAtt?.id || 'checkout-id',
          checkInAt: checkoutAtt?.checkOutAt || new Date().toISOString(),
          checkInMethod: 'MANUAL',
          status: 'CHECKED_OUT',
        },
      });
      void queryClient.invalidateQueries({
        queryKey: ['admin', 'attendance', requestEditionId],
      });
    } catch (err: any) {
      if (editionRef.current !== requestEditionId) return;
      if (err?.response?.status === 403) {
        void refreshPermissions();
      }
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to check out participant.';
      setErrorMessage(msg);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header
        title="Manual Participant Lookup"
        subtitle="Lookup & check-in by Registration ID"
        onBack={() => navigation.goBack()}
        rightAction={
          canScan
            ? {
                label: 'Scan QR',
                onPress: () =>
                  navigation.navigate('AdminScanner', { conferenceEditionId }),
              }
            : undefined
        }
      />

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Searchable Participant Directory Lookup (requires participant.read) */}
        {canReadParticipants ? (
          <Card style={styles.inputCard}>
            <Text style={styles.inputLabel}>SEARCH ACTIVE PARTICIPANTS</Text>
            <Input
              value={searchQuery}
              onChangeText={(txt) => {
                setSearchQuery(txt);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="Search name, email, or Registration ID (min 2 chars)"
              autoCapitalize="none"
              autoCorrect={false}
            />
            {isSearchingParticipants && (
              <View style={styles.lookupLoading}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.loadingText}>Searching active participants...</Text>
              </View>
            )}
            {trimmedSearch.length >= 2 && !isSearchingParticipants && (
              <View style={styles.lookupList}>
                {(searchResults?.participants ?? []).length === 0 ? (
                  <Text style={styles.lookupEmpty}>
                    No active participants match "{trimmedSearch}".
                  </Text>
                ) : (
                  (searchResults?.participants ?? []).map((participant) => {
                    const isSelected =
                      selectedParticipant?.participantId === participant.participantId;
                    return (
                      <TouchableOpacity
                        key={participant.participantId}
                        activeOpacity={0.75}
                        onPress={() => {
                          setSelectedParticipant(participant);
                          setRegistrationId(participant.registrationId);
                          setLastResult(null);
                          setErrorMessage(null);
                        }}
                        style={[
                          styles.lookupItem,
                          isSelected && styles.lookupItemSelected,
                        ]}
                      >
                        <View style={styles.lookupItemInfo}>
                          <Text style={styles.lookupItemName}>{participant.name}</Text>
                          <Text style={styles.lookupItemMeta}>
                            {participant.registrationId} • {participant.email}
                          </Text>
                        </View>
                        <Badge
                          label={participant.participantCategory || 'Active'}
                          variant="primary"
                        />
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>
            )}
          </Card>
        ) : (
          <Card style={styles.noticeCard}>
            <Text style={styles.noticeText}>
              Directory lookup requires participant read access. Enter the participant Registration ID directly below to perform check-in.
            </Text>
          </Card>
        )}

        {/* Selected Participant Preview */}
        {selectedParticipant && (
          <Card style={styles.previewCard}>
            <View style={styles.previewHeader}>
              <Text style={styles.inputLabel}>SELECTED ATTENDEE</Text>
              <Badge label={selectedParticipant.membershipStatus} variant="success" />
            </View>
            <Text style={styles.participantName}>{selectedParticipant.name}</Text>
            <Text style={styles.participantReg}>
              Registration ID: {selectedParticipant.registrationId}
            </Text>
            <Text style={styles.previewMeta}>
              {selectedParticipant.email}
              {selectedParticipant.participantCategory
                ? ` • ${selectedParticipant.participantCategory}`
                : ''}
            </Text>
            {canReadEventHistory && (
              <Button
                title="View Attendance History"
                variant="outline"
                onPress={() =>
                  navigation.navigate('AdminParticipantAttendanceHistory', {
                    conferenceEditionId,
                    registrationId: selectedParticipant.registrationId,
                    participantName: selectedParticipant.name,
                  })
                }
                style={styles.historyShortcutBtn}
              />
            )}
          </Card>
        )}

        {/* Search Input Box */}
        <Card style={styles.inputCard}>
          <Text style={styles.inputLabel}>ENTER PARTICIPANT REGISTRATION ID</Text>
          <Input
            value={registrationId}
            onChangeText={(txt) => {
              setRegistrationId(txt);
              if (
                selectedParticipant &&
                txt.trim().toUpperCase() !== selectedParticipant.registrationId.toUpperCase()
              ) {
                setSelectedParticipant(null);
              }
              if (errorMessage) setErrorMessage(null);
            }}
            placeholder="e.g. GTS-2026-001 or ATT-1001"
            autoCapitalize="characters"
            autoCorrect={false}
          />

          <View style={styles.buttonsRow}>
            <Button
              title={isSubmitting ? 'Verifying...' : 'Check-In Attendee'}
              variant="primary"
              disabled={isSubmitting || !registrationId.trim()}
              onPress={handleManualCheckIn}
              style={styles.primaryActionBtn}
            />

            {canCheckOut && (
              <Button
                title="Check-Out"
                variant="outline"
                disabled={isSubmitting || !registrationId.trim()}
                onPress={handleCheckOut}
                style={styles.secondaryActionBtn}
              />
            )}
          </View>
        </Card>

        {/* Loading Spinner */}
        {isSubmitting && (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={styles.loadingText}>Communicating with attendance server...</Text>
          </View>
        )}

        {/* Result Feedback Banner */}
        {lastResult && (
          <Card
            style={[
              styles.resultCard,
              lastResult.duplicate ? styles.duplicateCard : styles.successCard,
            ]}
          >
            <View style={styles.resultHeaderRow}>
              <Text style={styles.resultIcon}>
                {lastResult.duplicate ? '⚠️' : '✓'}
              </Text>
              <Text style={styles.resultTitle}>
                {lastResult.duplicate
                  ? 'Already Checked In'
                  : lastResult.attendance.status === 'CHECKED_OUT'
                  ? 'Checked Out Successfully'
                  : 'Check-In Confirmed'}
              </Text>
            </View>

            <View style={styles.resultDivider} />

            <Text style={styles.participantName}>
              {lastResult.participant.user.name}
            </Text>
            <Text style={styles.participantReg}>
              Registration ID: {lastResult.participant.registrationId}
            </Text>
            <Text style={styles.resultTime}>
              Time: {new Date(lastResult.attendance.checkInAt).toLocaleTimeString()} • Method: {lastResult.attendance.checkInMethod}
            </Text>

            {canReadEventHistory && (
              <Button
                title="View History"
                variant="outline"
                onPress={() =>
                  navigation.navigate('AdminParticipantAttendanceHistory', {
                    conferenceEditionId,
                    registrationId: lastResult.participant.registrationId,
                    participantName: lastResult.participant.user.name,
                  })
                }
                style={styles.nextBtn}
              />
            )}

            <Button
              title="Clear & Next Attendee"
              variant="secondary"
              onPress={() => {
                setRegistrationId('');
                setSearchQuery('');
                setSelectedParticipant(null);
                setLastResult(null);
              }}
              style={styles.nextBtn}
            />
          </Card>
        )}

        {/* Error Feedback Banner */}
        {errorMessage && (
          <Card style={styles.errorCard}>
            <View style={styles.resultHeaderRow}>
              <Text style={styles.resultIcon}>✕</Text>
              <Text style={styles.errorTitle}>Verification Error</Text>
            </View>
            <Text style={styles.errorSubtitle}>{errorMessage}</Text>
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const createStyles = (
  colors: ThemeColors,
  typography: ThemeTypography,
  isDark: boolean
) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scrollContent: {
      padding: spacing.md,
      paddingBottom: spacing.huge,
    },
    inputCard: {
      padding: spacing.lg,
      borderRadius: borderRadius.lg,
      marginBottom: spacing.lg,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#eef2f6',
    },
    inputLabel: {
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.8,
      color: colors.textSecondary,
      marginBottom: spacing.xs,
    },
    buttonsRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.md,
    },
    primaryActionBtn: {
      flex: 2,
    },
    secondaryActionBtn: {
      flex: 1,
    },
    loadingBox: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.md,
    },
    loadingText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    resultCard: {
      padding: spacing.lg,
      borderRadius: borderRadius.lg,
      marginTop: spacing.sm,
    },
    successCard: {
      backgroundColor: isDark ? '#064e3b' : '#ecfdf5',
      borderColor: isDark ? '#047857' : '#a7f3d0',
      borderWidth: 1,
    },
    duplicateCard: {
      backgroundColor: isDark ? '#78350f' : '#fffbeb',
      borderColor: isDark ? '#b45309' : '#fde68a',
      borderWidth: 1,
    },
    errorCard: {
      padding: spacing.lg,
      borderRadius: borderRadius.lg,
      marginTop: spacing.sm,
      backgroundColor: isDark ? '#7f1d1d' : '#fef2f2',
      borderColor: isDark ? '#b91c1c' : '#fecaca',
      borderWidth: 1,
    },
    resultHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginBottom: spacing.xs,
    },
    resultIcon: {
      fontSize: 20,
    },
    resultTitle: {
      ...typography.h3,
      fontSize: 16,
      fontWeight: '800',
    },
    errorTitle: {
      ...typography.h3,
      fontSize: 16,
      fontWeight: '800',
      color: colors.error,
    },
    errorSubtitle: {
      ...typography.bodySecondary,
      color: colors.error,
      marginTop: spacing.xs,
    },
    resultDivider: {
      height: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.08)',
      marginVertical: spacing.sm,
    },
    participantName: {
      ...typography.h3,
      fontSize: 17,
      marginBottom: 2,
    },
    participantReg: {
      ...typography.caption,
      fontWeight: '700',
      fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
      marginBottom: 2,
    },
    resultTime: {
      ...typography.caption,
      opacity: 0.8,
    },
    nextBtn: {
      marginTop: spacing.md,
    },
    lookupLoading: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    lookupList: {
      marginTop: spacing.sm,
      gap: spacing.xs,
    },
    lookupEmpty: {
      ...typography.caption,
      color: colors.textMuted,
      paddingVertical: spacing.xs,
    },
    lookupItem: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: spacing.sm,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#e2e8f0',
      gap: spacing.sm,
    },
    lookupItemSelected: {
      borderColor: colors.primary,
      backgroundColor: isDark ? '#1e293b' : '#eff6ff',
    },
    lookupItemInfo: {
      flex: 1,
    },
    lookupItemName: {
      ...typography.body,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    lookupItemMeta: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: 2,
    },
    noticeCard: {
      padding: spacing.md,
      borderRadius: borderRadius.md,
      marginBottom: spacing.md,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#e2e8f0',
    },
    noticeText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    previewCard: {
      padding: spacing.lg,
      borderRadius: borderRadius.lg,
      marginBottom: spacing.md,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    previewHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.xs,
    },
    previewMeta: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: 2,
    },
    historyShortcutBtn: {
      marginTop: spacing.sm,
    },
  });
