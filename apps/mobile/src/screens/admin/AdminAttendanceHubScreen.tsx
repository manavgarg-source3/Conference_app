import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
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
  type EventAttendanceRecord,
} from '../../api/admin-attendance.api';
import { Header, Card, Badge, Button, Input, StaffAccessGuard } from '../../components';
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

type HubTab = 'overview' | 'logs' | 'reports';
type EventLogFilter = 'ALL' | 'CHECKED_IN' | 'CHECKED_OUT';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function formatDateTime(iso: string | null | undefined, timezone?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString([], {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: timezone || undefined,
    });
  } catch {
    return new Date(iso).toLocaleString();
  }
}

interface AdminAttendanceHubScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'AdminAttendanceHub'>;
  route: RouteProp<RootStackParamList, 'AdminAttendanceHub'>;
}

export const AdminAttendanceHubScreen: React.FC<AdminAttendanceHubScreenProps> = ({
  navigation,
  route,
}) => {
  const { conferenceEditionId } = route.params;
  const { selectedMembership } = useAuth();

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminAttendanceHub}
      screenTitle="Attendance Hub"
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
      <AdminAttendanceHubContent navigation={navigation} route={route} />
    </StaffAccessGuard>
  );
};

const AdminAttendanceHubContent: React.FC<AdminAttendanceHubScreenProps> = ({
  navigation,
  route,
}) => {
  const { colors, typography, isDark } = useAppTheme();
  const styles = createStyles(colors, typography, isDark);
  const { conferenceEditionId } = route.params;
  const queryClient = useQueryClient();
  const { hasPermission, refreshPermissions } = useStaffPermissions();

  const canReadReports = hasPermission('attendance.report.read');
  const canReadEventLogs = hasPermission('attendance.event.read');
  const canCorrect = hasPermission('attendance.correct');
  const canScan = hasPermission('attendance.scan');
  const canManualCheckIn = hasPermission('attendance.event.checkin');
  const canReadSessions = hasPermission('attendance.session.read');

  const availableTabs = useMemo<HubTab[]>(() => {
    const tabs: HubTab[] = [];
    if (canReadReports) tabs.push('overview');
    if (canReadEventLogs) tabs.push('logs');
    if (canReadReports) tabs.push('reports');
    return tabs;
  }, [canReadReports, canReadEventLogs]);

  const [activeTab, setActiveTab] = useState<HubTab>(availableTabs[0] ?? 'logs');
  const [logSearch, setLogSearch] = useState('');
  const [logStatus, setLogStatus] = useState<EventLogFilter>('ALL');
  const [logPage, setLogPage] = useState(1);

  const [fromInput, setFromInput] = useState('');
  const [toInput, setToInput] = useState('');
  const [appliedFrom, setAppliedFrom] = useState('');
  const [appliedTo, setAppliedTo] = useState('');
  const [dateError, setDateError] = useState<string | null>(null);

  const [correctionTarget, setCorrectionTarget] = useState<EventAttendanceRecord | null>(null);
  const [checkInAtInput, setCheckInAtInput] = useState('');
  const [checkOutAtInput, setCheckOutAtInput] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');
  const [correctionError, setCorrectionError] = useState<string | null>(null);
  const [isCorrecting, setIsCorrecting] = useState(false);

  const mutatingRef = useRef(false);
  const editionRef = useRef(conferenceEditionId);

  useEffect(() => {
    editionRef.current = conferenceEditionId;
    mutatingRef.current = false;
    setActiveTab(availableTabs[0] ?? 'logs');
    setLogSearch('');
    setLogStatus('ALL');
    setLogPage(1);
    setFromInput('');
    setToInput('');
    setAppliedFrom('');
    setAppliedTo('');
    setDateError(null);
    setCorrectionTarget(null);
    setCorrectionReason('');
    setCorrectionError(null);
  }, [conferenceEditionId, availableTabs]);

  useEffect(() => {
    if (!availableTabs.includes(activeTab) && availableTabs.length > 0) {
      setActiveTab(availableTabs[0]);
    }
  }, [availableTabs, activeTab]);

  const overviewQuery = useQuery({
    queryKey: ['admin', 'attendance', 'overview', conferenceEditionId],
    queryFn: () => adminAttendanceApi.getOverview(conferenceEditionId),
    enabled: Boolean(conferenceEditionId && canReadReports && activeTab === 'overview'),
  });

  const trimmedLogSearch = logSearch.trim();
  const eventsQuery = useQuery({
    queryKey: [
      'admin',
      'attendance',
      'events',
      conferenceEditionId,
      logPage,
      trimmedLogSearch,
      logStatus,
    ],
    queryFn: () =>
      adminAttendanceApi.listEventAttendances(conferenceEditionId, {
        page: logPage,
        limit: 20,
        q: trimmedLogSearch || undefined,
        status: logStatus === 'ALL' ? undefined : logStatus,
      }),
    enabled: Boolean(conferenceEditionId && canReadEventLogs && activeTab === 'logs'),
  });

  const reportsQuery = useQuery({
    queryKey: [
      'admin',
      'attendance',
      'reports',
      conferenceEditionId,
      appliedFrom,
      appliedTo,
    ],
    queryFn: () =>
      adminAttendanceApi.getReports(conferenceEditionId, {
        from: appliedFrom || undefined,
        to: appliedTo || undefined,
      }),
    enabled: Boolean(conferenceEditionId && canReadReports && activeTab === 'reports'),
  });

  useEffect(() => {
    const errors = [overviewQuery.error, eventsQuery.error, reportsQuery.error];
    for (const err of errors) {
      const status = (err as { response?: { status?: number } } | null)?.response?.status;
      if (status === 403) {
        void refreshPermissions();
        break;
      }
    }
  }, [overviewQuery.error, eventsQuery.error, reportsQuery.error, refreshPermissions]);

  const handleApplyReportDates = () => {
    const f = fromInput.trim();
    const t = toInput.trim();
    if (f && !ISO_DATE_RE.test(f)) {
      setDateError('From date must use YYYY-MM-DD format.');
      return;
    }
    if (t && !ISO_DATE_RE.test(t)) {
      setDateError('To date must use YYYY-MM-DD format.');
      return;
    }
    if (f && t && f > t) {
      setDateError('From date must be on or before To date.');
      return;
    }
    setDateError(null);
    setAppliedFrom(f);
    setAppliedTo(t);
  };

  const openCorrectionModal = (record: EventAttendanceRecord) => {
    if (!canCorrect) return;
    setCorrectionTarget(record);
    setCheckInAtInput(record.checkInAt);
    setCheckOutAtInput(record.checkOutAt || '');
    setCorrectionReason('');
    setCorrectionError(null);
  };

  const submitCorrection = async () => {
    if (!correctionTarget || mutatingRef.current) return;
    const trimmedReason = correctionReason.trim();
    if (trimmedReason.length < 5) {
      setCorrectionError('Reason must be at least 5 characters.');
      return;
    }

    const trimmedIn = checkInAtInput.trim();
    const trimmedOut = checkOutAtInput.trim();
    const parsedIn = new Date(trimmedIn);
    if (!trimmedIn || Number.isNaN(parsedIn.getTime())) {
      setCorrectionError('Check-in timestamp must be a valid ISO date/time.');
      return;
    }
    let parsedOutIso: string | null = null;
    if (trimmedOut) {
      const parsedOut = new Date(trimmedOut);
      if (Number.isNaN(parsedOut.getTime()) || parsedOut < parsedIn) {
        setCorrectionError('Check-out timestamp must be valid and on or after check-in.');
        return;
      }
      parsedOutIso = parsedOut.toISOString();
    }

    const reqEditionId = conferenceEditionId;
    mutatingRef.current = true;
    setIsCorrecting(true);
    setCorrectionError(null);

    try {
      await adminAttendanceApi.correctEventAttendance(reqEditionId, correctionTarget.id, {
        checkInAt: parsedIn.toISOString(),
        checkOutAt: parsedOutIso,
        reason: trimmedReason,
      });
      if (editionRef.current !== reqEditionId) return;
      setCorrectionTarget(null);
      await queryClient.invalidateQueries({
        queryKey: ['admin', 'attendance', reqEditionId],
      });
    } catch (err: any) {
      if (editionRef.current !== reqEditionId) return;
      if (err?.response?.status === 403) {
        void refreshPermissions();
      }
      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Unable to save attendance correction.';
      setCorrectionError(message);
    } finally {
      mutatingRef.current = false;
      setIsCorrecting(false);
    }
  };

  const activeRefresh = () => {
    if (activeTab === 'overview') return void overviewQuery.refetch();
    if (activeTab === 'logs') return void eventsQuery.refetch();
    return void reportsQuery.refetch();
  };

  const isRefreshing =
    (activeTab === 'overview' && overviewQuery.isRefetching) ||
    (activeTab === 'logs' && eventsQuery.isRefetching) ||
    (activeTab === 'reports' && reportsQuery.isRefetching);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header
        title="Attendance Hub"
        subtitle="Overview, event check-in logs & analytics"
        onBack={() => navigation.goBack()}
      />

      <View style={styles.tabsRow}>
        {availableTabs.map((tab) => {
          const active = activeTab === tab;
          const label =
            tab === 'overview' ? 'Overview' : tab === 'logs' ? 'Event Logs' : 'Reports';
          return (
            <TouchableOpacity
              key={tab}
              activeOpacity={0.75}
              onPress={() => setActiveTab(tab)}
              style={[styles.tabButton, active && styles.tabButtonActive]}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={activeRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {activeTab === 'overview' && canReadReports && (
          <View style={styles.sectionStack}>
            {overviewQuery.isLoading ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={styles.mutedText}>Loading attendance summary...</Text>
              </View>
            ) : overviewQuery.data ? (
              <>
                <View style={styles.kpiGrid}>
                  <Card style={styles.kpiCard}>
                    <Text style={styles.kpiLabel}>ELIGIBLE</Text>
                    <Text style={styles.kpiValue}>{overviewQuery.data.eligible}</Text>
                  </Card>
                  <Card style={styles.kpiCard}>
                    <Text style={styles.kpiLabel}>CHECKED IN</Text>
                    <Text style={styles.kpiValue}>{overviewQuery.data.checkedIn}</Text>
                  </Card>
                  <Card style={styles.kpiCard}>
                    <Text style={styles.kpiLabel}>CHECKED OUT</Text>
                    <Text style={styles.kpiValue}>{overviewQuery.data.checkedOut}</Text>
                  </Card>
                  <Card style={styles.kpiCard}>
                    <Text style={styles.kpiLabel}>NOT CHECKED IN</Text>
                    <Text style={styles.kpiValue}>{overviewQuery.data.notCheckedIn}</Text>
                  </Card>
                </View>

                <Card style={styles.card}>
                  <View style={styles.rateRow}>
                    <Text style={styles.cardTitle}>Event Attendance Rate</Text>
                    <Text style={styles.ratePercent}>
                      {overviewQuery.data.attendancePercentage}%
                    </Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${Math.min(100, Math.max(0, overviewQuery.data.attendancePercentage))}%`,
                        },
                      ]}
                    />
                  </View>
                </Card>

                <Card style={styles.card}>
                  <Text style={styles.cardTitle}>Quick Attendance Actions</Text>
                  <View style={styles.quickButtonsStack}>
                    {canScan && (
                      <Button
                        title="Open QR Scanner"
                        variant="primary"
                        onPress={() =>
                          navigation.navigate('AdminScanner', { conferenceEditionId })
                        }
                      />
                    )}
                    {canManualCheckIn && (
                      <Button
                        title="Manual Check-In / Check-Out"
                        variant="outline"
                        onPress={() =>
                          navigation.navigate('AdminManualCheckin', { conferenceEditionId })
                        }
                      />
                    )}
                    {canReadSessions && (
                      <Button
                        title="Manage Session Attendance"
                        variant="outline"
                        onPress={() =>
                          navigation.navigate('AdminSessionAttendance', { conferenceEditionId })
                        }
                      />
                    )}
                  </View>
                </Card>

                <Card style={styles.card}>
                  <Text style={styles.cardTitle}>Session Marks Summary</Text>
                  {Object.keys(overviewQuery.data.sessionSummary || {}).length === 0 ? (
                    <Text style={styles.mutedText}>No session marks recorded yet.</Text>
                  ) : (
                    Object.entries(overviewQuery.data.sessionSummary).map(([status, count]) => (
                      <View key={status} style={styles.summaryRowItem}>
                        <Badge label={status} variant="primary" />
                        <Text style={styles.summaryRowValue}>{count}</Text>
                      </View>
                    ))
                  )}
                </Card>
              </>
            ) : (
              <Card style={styles.card}>
                <Text style={styles.errorText}>
                  Unable to load attendance overview right now.
                </Text>
              </Card>
            )}
          </View>
        )}

        {activeTab === 'logs' && canReadEventLogs && (
          <View style={styles.sectionStack}>
            <Card style={styles.card}>
              <Input
                value={logSearch}
                onChangeText={(txt) => {
                  setLogSearch(txt);
                  setLogPage(1);
                }}
                placeholder="Filter by Registration ID..."
                autoCapitalize="characters"
                autoCorrect={false}
              />
              <View style={styles.filterChipsRow}>
                {(['ALL', 'CHECKED_IN', 'CHECKED_OUT'] as const).map((status) => {
                  const active = logStatus === status;
                  return (
                    <TouchableOpacity
                      key={status}
                      activeOpacity={0.75}
                      onPress={() => {
                        setLogStatus(status);
                        setLogPage(1);
                      }}
                      style={[styles.filterChip, active && styles.filterChipActive]}
                    >
                      <Text
                        style={[styles.filterChipText, active && styles.filterChipTextActive]}
                      >
                        {status}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Card>

            {eventsQuery.isLoading ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={styles.mutedText}>Loading event check-in logs...</Text>
              </View>
            ) : (eventsQuery.data?.items ?? []).length === 0 ? (
              <Card style={styles.card}>
                <Text style={styles.cardTitle}>No Event Attendance Records</Text>
                <Text style={styles.mutedText}>
                  No records match the current search or status filter.
                </Text>
              </Card>
            ) : (
              <>
                {(eventsQuery.data?.items ?? []).map((record) => (
                  <Card key={record.id} style={styles.card}>
                    <View style={styles.logHeaderRow}>
                      <View style={styles.logInfo}>
                        <Text style={styles.participantName}>
                          {record.membership.user.name}
                        </Text>
                        <Text style={styles.participantReg}>
                          {record.membership.registrationId}
                        </Text>
                      </View>
                      <Badge
                        label={record.status}
                        variant={record.status === 'CHECKED_IN' ? 'success' : 'neutral'}
                      />
                    </View>

                    <Text style={styles.logMeta}>
                      Check-In: {formatDateTime(record.checkInAt)} ({record.checkInMethod})
                    </Text>
                    {record.checkOutAt && (
                      <Text style={styles.logMeta}>
                        Check-Out: {formatDateTime(record.checkOutAt)} (
                        {record.checkOutMethod || 'MANUAL'})
                      </Text>
                    )}

                    <View style={styles.logActionsRow}>
                      <Button
                        title="View History"
                        variant="outline"
                        onPress={() =>
                          navigation.navigate('AdminParticipantAttendanceHistory', {
                            conferenceEditionId,
                            registrationId: record.membership.registrationId,
                            participantName: record.membership.user.name,
                          })
                        }
                        style={styles.logActionBtn}
                      />
                      {canCorrect && (
                        <Button
                          title="Correct Record"
                          variant="secondary"
                          onPress={() => openCorrectionModal(record)}
                          style={styles.logActionBtn}
                        />
                      )}
                    </View>
                  </Card>
                ))}

                {eventsQuery.data && eventsQuery.data.pagination.totalPages > 1 && (
                  <View style={styles.paginationRow}>
                    <Button
                      title="Previous"
                      variant="outline"
                      disabled={logPage <= 1}
                      onPress={() => setLogPage((p) => Math.max(1, p - 1))}
                      style={styles.paginationBtn}
                    />
                    <Text style={styles.paginationLabel}>
                      Page {eventsQuery.data.pagination.page} of{' '}
                      {eventsQuery.data.pagination.totalPages}
                    </Text>
                    <Button
                      title="Next"
                      variant="outline"
                      disabled={logPage >= eventsQuery.data.pagination.totalPages}
                      onPress={() => setLogPage((p) => p + 1)}
                      style={styles.paginationBtn}
                    />
                  </View>
                )}
              </>
            )}
          </View>
        )}

        {activeTab === 'reports' && canReadReports && (
          <View style={styles.sectionStack}>
            <Card style={styles.card}>
              <Text style={styles.cardTitle}>Report Date Range</Text>
              <Input
                value={fromInput}
                onChangeText={setFromInput}
                placeholder="From (YYYY-MM-DD, optional)"
                autoCapitalize="none"
                autoCorrect={false}
              />
              <View style={styles.spacerXs} />
              <Input
                value={toInput}
                onChangeText={setToInput}
                placeholder="To (YYYY-MM-DD, optional)"
                autoCapitalize="none"
                autoCorrect={false}
              />
              {dateError && <Text style={styles.errorText}>{dateError}</Text>}
              <View style={styles.reportFilterActions}>
                <Button
                  title="Apply Dates"
                  variant="primary"
                  onPress={handleApplyReportDates}
                  style={styles.logActionBtn}
                />
                <Button
                  title="Clear"
                  variant="outline"
                  onPress={() => {
                    setFromInput('');
                    setToInput('');
                    setAppliedFrom('');
                    setAppliedTo('');
                    setDateError(null);
                  }}
                  style={styles.logActionBtn}
                />
              </View>
            </Card>

            {reportsQuery.isLoading ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={styles.mutedText}>Loading attendance reports...</Text>
              </View>
            ) : reportsQuery.data ? (
              <>
                <Card style={styles.card}>
                  <Text style={styles.cardTitle}>
                    Event Check-Ins by Day ({reportsQuery.data.timezone})
                  </Text>
                  {reportsQuery.data.eventByDate.length === 0 ? (
                    <Text style={styles.mutedText}>No check-ins recorded in this window.</Text>
                  ) : (
                    reportsQuery.data.eventByDate.map((row) => (
                      <View key={row.day} style={styles.summaryRowItem}>
                        <Text style={styles.summaryRowLabel}>{row.day}</Text>
                        <Text style={styles.summaryRowValue}>{row.count}</Text>
                      </View>
                    ))
                  )}
                </Card>

                <Card style={styles.card}>
                  <Text style={styles.cardTitle}>Session Summary Breakdown</Text>
                  {reportsQuery.data.sessionSummary.length === 0 ? (
                    <Text style={styles.mutedText}>No session marks recorded in this window.</Text>
                  ) : (
                    reportsQuery.data.sessionSummary.map((row) => (
                      <View
                        key={`${row.sessionId}-${row.status}`}
                        style={styles.summaryRowItem}
                      >
                        <View style={styles.reportSessionInfo}>
                          <Text style={styles.summaryRowLabel}>{row.title}</Text>
                          <Badge label={row.status} variant="primary" />
                        </View>
                        <Text style={styles.summaryRowValue}>{row.count}</Text>
                      </View>
                    ))
                  )}
                </Card>
              </>
            ) : null}

            <Card style={styles.card}>
              <Text style={styles.mutedText}>
                Export Note: Server-side CSV or PDF attendance export is not supported in the current backend API.
              </Text>
            </Card>
          </View>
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
        <View style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={styles.modalTitle}>Correct Event Attendance</Text>
            <Text style={styles.mutedText}>
              {correctionTarget?.membership.user.name} (
              {correctionTarget?.membership.registrationId})
            </Text>

            <Text style={styles.modalFieldLabel}>CHECK-IN TIMESTAMP (ISO)</Text>
            <TextInput
              value={checkInAtInput}
              onChangeText={setCheckInAtInput}
              style={styles.modalInput}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <Text style={styles.modalFieldLabel}>
              CHECK-OUT TIMESTAMP (ISO, LEAVE EMPTY FOR NONE)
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

            <Text style={styles.modalFieldLabel}>AUDIT REASON (MIN 5 CHARS)</Text>
            <TextInput
              value={correctionReason}
              onChangeText={setCorrectionReason}
              placeholder="Explain why timestamps are being corrected..."
              placeholderTextColor={colors.textMuted}
              multiline
              style={[styles.modalInput, styles.reasonTextArea]}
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
                style={styles.logActionBtn}
              />
              <Button
                title={isCorrecting ? 'Saving...' : 'Save Correction'}
                variant="primary"
                disabled={isCorrecting}
                onPress={() => {
                  void submitCorrection();
                }}
                style={styles.logActionBtn}
              />
            </View>
          </Card>
        </View>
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
    tabsRow: {
      flexDirection: 'row',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      gap: spacing.xs,
    },
    tabButton: {
      flex: 1,
      paddingVertical: spacing.sm,
      borderRadius: borderRadius.md,
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#cbd5e1',
    },
    tabButtonActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    tabText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    tabTextActive: {
      color: '#ffffff',
    },
    scrollContent: {
      padding: spacing.md,
      paddingBottom: spacing.huge,
    },
    sectionStack: {
      gap: spacing.md,
    },
    kpiGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    kpiCard: {
      width: '48%',
      padding: spacing.md,
      borderRadius: borderRadius.lg,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#eef2f6',
    },
    kpiLabel: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.textSecondary,
      marginBottom: 4,
    },
    kpiValue: {
      ...typography.h2,
      color: colors.textPrimary,
      fontWeight: '800',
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
      fontWeight: '700',
      color: colors.textPrimary,
      marginBottom: 4,
    },
    rateRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    ratePercent: {
      ...typography.h3,
      fontWeight: '800',
      color: colors.primary,
    },
    progressTrack: {
      height: 8,
      borderRadius: 4,
      backgroundColor: isDark ? '#334155' : '#e2e8f0',
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      backgroundColor: colors.primary,
    },
    quickButtonsStack: {
      gap: spacing.xs,
    },
    summaryRowItem: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 6,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? colors.border : '#f1f5f9',
    },
    summaryRowLabel: {
      ...typography.body,
      color: colors.textPrimary,
      flex: 1,
      marginRight: spacing.sm,
    },
    summaryRowValue: {
      ...typography.body,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    reportSessionInfo: {
      flex: 1,
      gap: 4,
      marginRight: spacing.sm,
    },
    filterChipsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
      marginTop: spacing.xs,
    },
    filterChip: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 5,
      borderRadius: borderRadius.full,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#cbd5e1',
    },
    filterChipActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    filterChipText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    filterChipTextActive: {
      color: '#ffffff',
    },
    logHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: spacing.sm,
    },
    logInfo: {
      flex: 1,
    },
    participantName: {
      ...typography.body,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    participantReg: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: 2,
    },
    logMeta: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    logActionsRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    logActionBtn: {
      flex: 1,
    },
    paginationRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    paginationBtn: {
      flex: 1,
    },
    paginationLabel: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '700',
    },
    spacerXs: {
      height: spacing.xs,
    },
    reportFilterActions: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    centerBox: {
      alignItems: 'center',
      justifyContent: 'center',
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
    modalFieldLabel: {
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
    reasonTextArea: {
      minHeight: 72,
      textAlignVertical: 'top',
    },
    modalButtons: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
  });
