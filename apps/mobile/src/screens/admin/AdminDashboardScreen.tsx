import React from 'react';
import { AppText as Text } from '../../components/AppText';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../features/auth/AuthContext';
import { useStaffPermissions } from '../../features/auth/PermissionContext';
import { adminAttendanceApi, type AttendanceSummary } from '../../api/admin-attendance.api';
import { Header, Card, Badge, Button, StaffAccessGuard } from '../../components';
import {
  getAuthorizedStaffNavigationGroups,
  STAFF_ROUTE_REQUIRED_PERMISSIONS,
  type StaffNavigationModule,
} from '../../navigation/staff-navigation';
import {
  spacing,
  borderRadius,
  useAppTheme,
  type ThemeColors,
  type ThemeTypography,
} from '../../theme';
import type { RootStackParamList } from '../../types/navigation';

interface AdminDashboardScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'AdminDashboard'>;
  route: RouteProp<RootStackParamList, 'AdminDashboard'>;
}

const MODULE_VISUALS: Record<
  StaffNavigationModule['id'],
  { icon: string; bg: string }
> = {
  'staff-programme': { icon: '🗓️', bg: '#ccfbf1' },
  'staff-members': { icon: '🛡️', bg: '#e0e7ff' },
  'staff-speakers': { icon: '🎤', bg: '#fce7f3' },
  'staff-participants': { icon: '👥', bg: '#ede9fe' },
  'admin-attendance-hub': { icon: '📊', bg: '#e0f2fe' },
  'admin-scanner': { icon: '📷', bg: '#dcfce7' },
  'admin-manual-checkin': { icon: '🔍', bg: '#e0f2fe' },
  'admin-session-attendance': { icon: '📋', bg: '#fef3c7' },
  'staff-announcements': { icon: '📢', bg: '#fef3c7' },
  'staff-notifications': { icon: '🔔', bg: '#e0e7ff' },
};

const AdminDashboardContent: React.FC<{
  navigation: NativeStackNavigationProp<RootStackParamList, 'AdminDashboard'>;
  membershipId: string;
  conferenceEditionId: string;
}> = ({ navigation, membershipId, conferenceEditionId }) => {
  const { colors, typography, isDark } = useAppTheme();
  const styles = createStyles(colors, typography, isDark);
  const { user, memberships, setInterfaceMode, logout } = useAuth();
  const {
    roles,
    staffProfile,
    permissionsVersion,
    hasPermission,
    hasAnyPermission,
    refreshPermissions,
  } = useStaffPermissions();

  const membership = memberships.find((m) => m.id === membershipId);
  const canReadAttendanceReport = hasPermission('attendance.report.read');
  const canScan = hasPermission('attendance.scan');
  const navigationGroups = getAuthorizedStaffNavigationGroups(hasAnyPermission);

  const {
    data: summary,
    isRefetching,
    refetch,
  } = useQuery<AttendanceSummary>({
    queryKey: ['admin', 'attendance', 'overview', conferenceEditionId],
    queryFn: () => adminAttendanceApi.getOverview(conferenceEditionId),
    enabled: Boolean(conferenceEditionId && canReadAttendanceReport),
    staleTime: 1000 * 30, // 30s
  });

  if (!membership) {
    return (
      <SafeAreaView style={styles.container}>
        <Header title="Admin Portal" onBack={() => navigation.navigate('Conferences')} />
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>Conference Not Found</Text>
          <Text style={styles.errorSubtitle}>
            This conference edition is no longer associated with your active credentials.
          </Text>
          <Button
            title="Return to Conferences"
            onPress={() => navigation.navigate('Conferences')}
            style={styles.returnButton}
          />
        </View>
      </SafeAreaView>
    );
  }

  const { conference, registrationId } = membership;
  const effectiveRoles = roles.length > 0 ? roles : membership.roles;
  const roleName = effectiveRoles?.[0]?.name || 'Staff / Admin';
  const attendancePercent = summary?.attendancePercentage ?? 0;
  const checkedInCount = summary?.checkedIn ?? 0;
  const eligibleCount = summary?.eligible ?? 0;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* 1. Admin Top Bar */}
      <View style={styles.topBar}>
        <View style={styles.topBarLeft}>
          <View style={styles.adminBadge}>
            <Text style={styles.adminBadgeText}>
              {staffProfile?.staffTier ? staffProfile.staffTier : 'STAFF'}
            </Text>
          </View>
          <View style={styles.confNameWrap}>
            <Text style={styles.confCode} numberOfLines={1}>
              {conference.editionCode}
            </Text>
            <Text style={styles.confName} numberOfLines={1}>
              {conference.name}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => navigation.navigate('Conferences')}
          style={styles.switchBtn}
          accessibilityRole="button"
          accessibilityLabel="Switch conference edition"
        >
          <Text style={styles.switchBtnText}>Switch ▾</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refreshPermissions();
              if (canReadAttendanceReport) {
                void refetch();
              }
            }}
            tintColor={colors.primary}
          />
        }
      >
        {/* 2. Operator Identity Strip */}
        <Card style={styles.operatorCard}>
          <View style={styles.operatorRow}>
            <View style={styles.operatorAvatar}>
              <Text style={styles.operatorInitials}>
                {user?.name
                  ? user.name
                      .split(' ')
                      .map((n) => n[0])
                      .join('')
                      .toUpperCase()
                      .slice(0, 2)
                  : 'OP'}
              </Text>
            </View>
            <View style={styles.operatorDetails}>
              <View style={styles.operatorHeaderRow}>
                <Text style={styles.operatorName} numberOfLines={2}>
                  {user?.name ?? 'Conference Operator'}
                </Text>
              </View>
              <View style={styles.operatorRoleRow}>
                <Badge label={roleName} variant="primary" />
                {staffProfile?.staffTier ? (
                  <Badge label={staffProfile.staffTier} variant="neutral" />
                ) : null}
              </View>
              <Text style={styles.operatorMeta}>
                Operator Reg: {registrationId} • Permissions v{permissionsVersion}
              </Text>
              {(staffProfile?.designation || staffProfile?.department) && (
                <Text style={styles.operatorMeta}>
                  {[staffProfile.designation, staffProfile.department]
                    .filter(Boolean)
                    .join(' • ')}
                </Text>
              )}
              {staffProfile && (
                <Text style={styles.operatorMeta}>
                  {staffProfile.showOnMobileApp
                    ? 'Directory: Shown on Mobile (Visibility Only)'
                    : 'Directory: Hidden on Mobile (Visibility Only)'}
                </Text>
              )}
            </View>
          </View>
        </Card>

        {/* 3. HERO PRIMARY ACTION: QR Scanner (only shown when attendance.scan is granted) */}
        {canScan && (
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={() =>
              navigation.navigate('AdminScanner', { conferenceEditionId })
            }
            style={styles.scannerHeroTouch}
            accessibilityRole="button"
            accessibilityLabel="Launch QR Scanner for attendee check-in"
          >
            <View style={styles.scannerHeroCard}>
              <View style={styles.scannerIconOuter}>
                <View style={styles.scannerIconInner}>
                  <Text style={styles.scannerIconEmoji}>📷</Text>
                </View>
              </View>

              <View style={styles.scannerTextWrap}>
                <View style={styles.scannerHeadingRow}>
                  <Text style={styles.scannerHeroTitle}>QR Attendance Scanner</Text>
                  <View style={styles.liveIndicatorPill}>
                    <View style={styles.liveDot} />
                    <Text style={styles.liveText}>READY</Text>
                  </View>
                </View>
                <Text style={styles.scannerHeroSubtitle}>
                  Scan attendee badge QR codes for instant server-validated entry verification
                </Text>
              </View>

              <View style={styles.scannerArrowWrap}>
                <Text style={styles.scannerArrow}>›</Text>
              </View>
            </View>
          </TouchableOpacity>
        )}

        {/* 4. Live Attendance Metrics (gated by attendance.report.read) */}
        {canReadAttendanceReport && (
          <>
            <View style={styles.metricsHeaderRow}>
              <Text style={styles.sectionHeading}>EVENT CHECK-IN PROGRESS</Text>
              <Text style={styles.metricsPercentText}>{attendancePercent}% Checked In</Text>
            </View>

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${Math.min(100, Math.max(0, attendancePercent))}%` },
                ]}
              />
            </View>

            <View style={styles.metricsRow}>
              <Card style={styles.metricCard}>
                <Text style={styles.metricNumber}>{checkedInCount}</Text>
                <Text style={styles.metricLabel}>Checked In</Text>
              </Card>

              <Card style={styles.metricCard}>
                <Text style={styles.metricNumber}>{eligibleCount}</Text>
                <Text style={styles.metricLabel}>Total Registered</Text>
              </Card>

              <Card style={styles.metricCard}>
                <Text style={styles.metricNumber}>
                  {summary ? Math.max(0, eligibleCount - checkedInCount) : 0}
                </Text>
                <Text style={styles.metricLabel}>Pending</Text>
              </Card>
            </View>
          </>
        )}

        {/* 5. Categorized Authorized Staff Modules (empty categories hidden) */}
        {navigationGroups.length > 0 ? (
          navigationGroups.map((group) => (
            <View key={group.category} testID={`staff-category-${group.category.toLowerCase()}`}>
              <Text style={styles.operationalHeading}>
                {group.category.toUpperCase()}
              </Text>
              <View style={styles.actionsGrid}>
                {group.items.map((item) => {
                  const visuals = MODULE_VISUALS[item.id] ?? {
                    icon: '⚙️',
                    bg: '#e2e8f0',
                  };
                  return (
                    <TouchableOpacity
                      key={item.id}
                      activeOpacity={0.8}
                      onPress={() =>
                        navigation.navigate(item.routeName, { conferenceEditionId })
                      }
                      style={styles.actionCardTouch}
                      accessibilityRole="button"
                      accessibilityLabel={item.title}
                      testID={`staff-module-${item.id}`}
                    >
                      <Card style={styles.actionCard}>
                        <View
                          style={[
                            styles.actionIconCircle,
                            { backgroundColor: visuals.bg },
                          ]}
                        >
                          <Text style={styles.actionIcon}>{visuals.icon}</Text>
                        </View>
                        <View style={styles.actionContent}>
                          <Text style={styles.actionTitle}>{item.title}</Text>
                          <Text style={styles.actionSub}>{item.description}</Text>
                        </View>
                        <Text style={styles.actionChevron}>›</Text>
                      </Card>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ))
        ) : (
          !canReadAttendanceReport && (
            <Card style={styles.operatorCard} testID="staff-no-modules-card">
              <Text style={styles.actionTitle}>No Staff Modules Authorized</Text>
              <Text style={styles.actionSub}>
                Your staff role currently has no mobile modules assigned. Pull to refresh or contact a conference administrator.
              </Text>
            </Card>
          )
        )}

        {/* 6. Mode Switcher, Permission Sync & Logout */}
        <View style={styles.footerActions}>
          <Button
            title="Refresh Permissions"
            variant="secondary"
            onPress={() => {
              void refreshPermissions();
            }}
            style={styles.footerBtn}
          />
          <Button
            title="Switch to Participant Experience"
            variant="outline"
            onPress={() => {
              if (setInterfaceMode) setInterfaceMode('participant');
              navigation.navigate('ConferenceDashboard', {
                membershipId,
                conferenceEditionId,
              });
            }}
            style={styles.footerBtn}
          />
          <Button
            title="Sign Out"
            variant="secondary"
            onPress={logout}
            style={styles.footerBtn}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export const AdminDashboardScreen: React.FC<AdminDashboardScreenProps> = ({
  navigation,
  route,
}) => {
  const { membershipId, conferenceEditionId } = route.params;

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminDashboard}
      screenTitle="Staff Portal"
      onGoBack={() => navigation.navigate('Conferences')}
      onSwitchToParticipant={() =>
        navigation.navigate('ConferenceDashboard', {
          membershipId,
          conferenceEditionId,
        })
      }
    >
      <AdminDashboardContent
        navigation={navigation}
        membershipId={membershipId}
        conferenceEditionId={conferenceEditionId}
      />
    </StaffAccessGuard>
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
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm + 2,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? colors.border : '#eef2f6',
    },
    topBarLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      marginRight: spacing.sm,
    },
    adminBadge: {
      backgroundColor: '#4f46e5',
      paddingHorizontal: spacing.xs + 2,
      paddingVertical: 2,
      borderRadius: borderRadius.sm,
      marginRight: spacing.sm,
    },
    adminBadgeText: {
      color: '#ffffff',
      fontSize: 10,
      fontWeight: '900',
      letterSpacing: 0.5,
    },
    confNameWrap: {
      flex: 1,
      minWidth: 0,
    },
    confCode: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    confName: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textSecondary,
    },
    switchBtn: {
      backgroundColor: isDark ? '#1e293b' : colors.surfaceSubtle,
      paddingHorizontal: spacing.sm + 2,
      paddingVertical: 6,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: colors.border,
      flexShrink: 0,
    },
    switchBtnText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.primary,
    },
    scrollContent: {
      padding: spacing.md,
      paddingBottom: spacing.huge,
    },
    operatorCard: {
      padding: spacing.md,
      marginBottom: spacing.md,
      backgroundColor: colors.surface,
      borderRadius: borderRadius.lg,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#eef2f6',
    },
    operatorRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
    },
    operatorAvatar: {
      width: 44,
      height: 44,
      borderRadius: borderRadius.full,
      backgroundColor: isDark ? '#312e81' : '#e0e7ff',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
      borderWidth: 1.5,
      borderColor: colors.primary,
    },
    operatorInitials: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.primary,
    },
    operatorDetails: {
      flex: 1,
      minWidth: 0,
    },
    operatorHeaderRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      minWidth: 0,
      marginBottom: spacing.xs,
    },
    operatorRoleRow: {
      alignItems: 'flex-start',
      marginBottom: spacing.xs,
    },
    operatorName: {
      ...typography.h3,
      fontSize: 15,
      fontWeight: '700',
      color: colors.textPrimary,
      flexShrink: 1,
      lineHeight: 22,
    },
    operatorMeta: {
      ...typography.caption,
      color: colors.textSecondary,
      fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    },
    scannerHeroTouch: {
      marginBottom: spacing.lg,
    },
    disabledTouch: {
      opacity: 0.5,
    },
    scannerHeroCard: {
      backgroundColor: '#1e1b4b', // Deep indigo contrast hero
      borderRadius: borderRadius.xl,
      padding: spacing.lg,
      flexDirection: 'row',
      alignItems: 'center',
      shadowColor: '#4f46e5',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.25,
      shadowRadius: 10,
      elevation: 4,
    },
    scannerIconOuter: {
      width: 56,
      height: 56,
      borderRadius: borderRadius.full,
      backgroundColor: 'rgba(255, 255, 255, 0.12)',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
    },
    scannerIconInner: {
      width: 44,
      height: 44,
      borderRadius: borderRadius.full,
      backgroundColor: '#4f46e5',
      alignItems: 'center',
      justifyContent: 'center',
    },
    scannerIconEmoji: {
      fontSize: 22,
    },
    scannerTextWrap: {
      flex: 1,
      minWidth: 0,
      marginRight: spacing.sm,
    },
    scannerHeadingRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: spacing.xs + 2,
      marginBottom: 3,
    },
    scannerHeroTitle: {
      color: '#ffffff',
      fontSize: 16,
      fontWeight: '800',
      letterSpacing: -0.2,
      flexShrink: 1,
    },
    liveIndicatorPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#065f46',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: borderRadius.full,
      gap: 4,
    },
    liveDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: '#34d399',
    },
    liveText: {
      color: '#34d399',
      fontSize: 9,
      fontWeight: '800',
    },
    scannerHeroSubtitle: {
      color: 'rgba(255, 255, 255, 0.8)',
      fontSize: 12,
      lineHeight: 16,
    },
    scannerArrowWrap: {
      width: 28,
      height: 28,
      borderRadius: borderRadius.full,
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    scannerArrow: {
      color: '#ffffff',
      fontSize: 22,
      fontWeight: '600',
      lineHeight: 24,
    },
    sectionHeading: {
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.8,
      color: colors.textMuted,
      marginBottom: spacing.xs,
    },
    metricsHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.xs,
    },
    metricsPercentText: {
      fontSize: 12,
      fontWeight: '800',
      color: colors.primary,
    },
    progressTrack: {
      height: 8,
      backgroundColor: isDark ? '#1e293b' : '#e2e8f0',
      borderRadius: 4,
      overflow: 'hidden',
      marginBottom: spacing.md,
    },
    progressFill: {
      height: '100%',
      backgroundColor: colors.primary,
      borderRadius: 4,
    },
    metricsRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginBottom: spacing.md,
    },
    metricCard: {
      flex: 1,
      minWidth: 0,
      minHeight: 76,
      paddingHorizontal: spacing.xs,
      paddingVertical: spacing.sm,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: borderRadius.lg,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#eef2f6',
    },
    metricNumber: {
      fontSize: 20,
      fontWeight: '800',
      color: colors.textPrimary,
      marginBottom: 2,
    },
    metricLabel: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    actionsGrid: {
      gap: spacing.sm,
      marginBottom: spacing.md,
    },
    actionCardTouch: {
      marginBottom: 2,
    },
    actionCard: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: spacing.md,
      borderRadius: borderRadius.lg,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#eef2f6',
    },
    actionIconCircle: {
      width: 40,
      height: 40,
      borderRadius: borderRadius.md,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
    },
    actionIcon: {
      fontSize: 18,
    },
    actionContent: {
      flex: 1,
      minWidth: 0,
    },
    actionTitle: {
      ...typography.bodySecondary,
      fontSize: 14,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    actionSub: {
      ...typography.caption,
      color: colors.textMuted,
      marginTop: 1,
    },
    actionChevron: {
      fontSize: 20,
      color: colors.textMuted,
      marginLeft: spacing.xs,
    },
    footerActions: {
      gap: spacing.sm,
      marginTop: 0,
    },
    footerBtn: {
      marginBottom: spacing.xs,
    },
    errorContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
    },
    errorTitle: {
      ...typography.h2,
      marginBottom: spacing.xs,
    },
    errorSubtitle: {
      ...typography.subtitle,
      textAlign: 'center',
      marginBottom: spacing.xl,
    },
    returnButton: {
      minWidth: 200,
    },
    operationalHeading: {
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.8,
      color: colors.textMuted,
      marginBottom: spacing.xs,
    },
  });
