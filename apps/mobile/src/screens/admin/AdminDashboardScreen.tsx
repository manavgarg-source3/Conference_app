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
import {
  BarChart3,
  Bell,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Megaphone,
  Mic,
  QrCode,
  Shield,
  UserCheck,
  Users,
} from 'lucide-react-native';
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
  shadows,
  useAppTheme,
  type ThemeColors,
  type ThemeTypography,
} from '../../theme';
import type { RootStackParamList } from '../../types/navigation';

interface AdminDashboardScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'AdminDashboard'>;
  route: RouteProp<RootStackParamList, 'AdminDashboard'>;
}

const renderModuleIcon = (
  id: StaffNavigationModule['id'],
  colors: ThemeColors,
): { icon: React.ReactNode; bg: string } => {
  switch (id) {
    case 'staff-programme':
      return {
        icon: <CalendarDays size={18} color={colors.primaryText} strokeWidth={1.9} />,
        bg: colors.primaryLight,
      };
    case 'staff-members':
      return {
        icon: <Shield size={18} color={colors.brand700} strokeWidth={1.9} />,
        bg: colors.primaryLight,
      };
    case 'staff-speakers':
      return {
        icon: <Mic size={18} color={colors.warningText} strokeWidth={1.9} />,
        bg: colors.accentLight,
      };
    case 'staff-participants':
      return {
        icon: <Users size={18} color={colors.primaryText} strokeWidth={1.9} />,
        bg: colors.primaryLight,
      };
    case 'admin-attendance-hub':
      return {
        icon: <BarChart3 size={18} color={colors.brand700} strokeWidth={1.9} />,
        bg: colors.primaryLight,
      };
    case 'admin-scanner':
      return {
        icon: <QrCode size={18} color={colors.successText} strokeWidth={1.9} />,
        bg: colors.successLight,
      };
    case 'admin-manual-checkin':
      return {
        icon: <UserCheck size={18} color={colors.primaryText} strokeWidth={1.9} />,
        bg: colors.primaryLight,
      };
    case 'admin-session-attendance':
      return {
        icon: <ClipboardCheck size={18} color={colors.warningText} strokeWidth={1.9} />,
        bg: colors.accentLight,
      };
    case 'staff-announcements':
      return {
        icon: <Megaphone size={18} color={colors.warningText} strokeWidth={1.9} />,
        bg: colors.accentLight,
      };
    case 'staff-notifications':
      return {
        icon: <Bell size={18} color={colors.brand700} strokeWidth={1.9} />,
        bg: colors.primaryLight,
      };
    default:
      return {
        icon: <Shield size={18} color={colors.textSecondary} strokeWidth={1.9} />,
        bg: colors.surfaceMuted,
      };
  }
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
    staleTime: 1000 * 30,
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
      {/* 1. Web-style Topbar */}
      <View style={styles.topBar}>
        <View style={styles.topBarLeft}>
          <View style={styles.adminBadge}>
            <Text style={styles.adminBadgeText}>
              {staffProfile?.staffTier ? staffProfile.staffTier : 'STAFF'}
            </Text>
          </View>
          <View style={styles.confNameWrap}>
            <View style={styles.confCodeRow}>
              <View style={styles.goldDot} />
              <Text style={styles.confCode} numberOfLines={1}>
                {conference.editionCode}
              </Text>
            </View>
            <Text style={styles.confName} numberOfLines={1}>
              {conference.name}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => navigation.navigate('Conferences')}
          style={styles.switchBtn}
          accessibilityRole="button"
          accessibilityLabel="Switch conference edition"
        >
          <Text style={styles.switchBtnText}>Switch</Text>
          <ChevronDown size={13} color={colors.primaryText} strokeWidth={2.2} />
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
            tintColor={colors.primaryText}
          />
        }
      >
        {/* 2. Operator Identity Strip */}
        <Card variant="elevated" style={styles.operatorCard}>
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

        {/* 3. HERO PRIMARY ACTION: QR Scanner (Deep Navy Institutional Panel matching web .welcome-panel) */}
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
                  <QrCode size={22} color="#ffffff" strokeWidth={2} />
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
                <ChevronRight size={17} color={colors.heroText} strokeWidth={2.2} />
              </View>
            </View>
          </TouchableOpacity>
        )}

        {/* 4. Live Attendance Metrics */}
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
              <Card variant="elevated" style={styles.metricCard}>
                <Text style={styles.metricNumber}>{checkedInCount}</Text>
                <Text style={styles.metricLabel}>Checked In</Text>
              </Card>

              <Card variant="elevated" style={styles.metricCard}>
                <Text style={styles.metricNumber}>{eligibleCount}</Text>
                <Text style={styles.metricLabel}>Total Registered</Text>
              </Card>

              <Card variant="elevated" style={styles.metricCard}>
                <Text style={styles.metricNumber}>
                  {summary ? Math.max(0, eligibleCount - checkedInCount) : 0}
                </Text>
                <Text style={styles.metricLabel}>Pending</Text>
              </Card>
            </View>
          </>
        )}

        {/* 5. Categorized Authorized Staff Modules */}
        {navigationGroups.length > 0 ? (
          navigationGroups.map((group) => (
            <View key={group.category} testID={`staff-category-${group.category.toLowerCase()}`}>
              <Text style={styles.operationalHeading}>
                {group.category.toUpperCase()}
              </Text>
              <View style={styles.actionsGrid}>
                {group.items.map((item) => {
                  const visuals = renderModuleIcon(item.id, colors);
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
                      <Card variant="elevated" style={styles.actionCard}>
                        <View
                          style={[
                            styles.actionIconCircle,
                            { backgroundColor: isDark ? colors.surfaceSubtle : visuals.bg },
                          ]}
                        >
                          {visuals.icon}
                        </View>
                        <View style={styles.actionContent}>
                          <Text style={styles.actionTitle}>{item.title}</Text>
                          <Text style={styles.actionSub}>{item.description}</Text>
                        </View>
                        <ChevronRight size={17} color={colors.textMuted} strokeWidth={2} />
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
  isDark: boolean,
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
      borderBottomColor: colors.border,
      minHeight: 58,
    },
    topBarLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      marginRight: spacing.sm,
    },
    adminBadge: {
      backgroundColor: colors.brand900,
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: borderRadius.sm,
      marginRight: spacing.sm + 2,
    },
    adminBadgeText: {
      color: '#ffffff',
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.6,
    },
    confNameWrap: {
      flex: 1,
      minWidth: 0,
    },
    confCodeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    goldDot: {
      width: 6.5,
      height: 6.5,
      borderRadius: 4,
      backgroundColor: colors.accent,
    },
    confCode: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.brand950,
    },
    confName: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textMuted,
    },
    switchBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.surface,
      paddingHorizontal: spacing.sm + 2,
      paddingVertical: 6,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: colors.border,
      flexShrink: 0,
    },
    switchBtnText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.primaryText,
    },
    scrollContent: {
      padding: spacing.md,
      paddingBottom: spacing.huge,
    },
    operatorCard: {
      padding: spacing.md + 2,
      marginBottom: spacing.md,
    },
    operatorRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
    },
    operatorAvatar: {
      width: 44,
      height: 44,
      borderRadius: borderRadius.full,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    operatorInitials: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.primaryText,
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
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
      alignItems: 'center',
      marginBottom: spacing.xs + 2,
    },
    operatorName: {
      ...typography.h3,
      fontSize: 15.5,
      fontWeight: '600',
      color: colors.brand950,
      flexShrink: 1,
      lineHeight: 22,
    },
    operatorMeta: {
      ...typography.caption,
      color: colors.textMuted,
      fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    },
    scannerHeroTouch: {
      marginBottom: spacing.lg,
    },
    scannerHeroCard: {
      backgroundColor: colors.heroBg,
      borderRadius: borderRadius.lg,
      padding: spacing.lg,
      borderWidth: 1,
      borderColor: isDark ? colors.heroBorder : colors.brand800,
      flexDirection: 'row',
      alignItems: 'center',
      ...(isDark ? {} : shadows.elevated),
    },
    scannerIconOuter: {
      width: 52,
      height: 52,
      borderRadius: borderRadius.md + 2,
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
      borderWidth: 1,
      borderColor: colors.heroBorder,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
    },
    scannerIconInner: {
      width: 40,
      height: 40,
      borderRadius: borderRadius.md,
      backgroundColor: colors.brand800,
      alignItems: 'center',
      justifyContent: 'center',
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
      marginBottom: 4,
    },
    scannerHeroTitle: {
      color: colors.heroText,
      fontSize: 16,
      fontWeight: '700',
      letterSpacing: -0.25,
      flexShrink: 1,
    },
    liveIndicatorPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(212, 183, 127, 0.16)',
      borderWidth: 1,
      borderColor: 'rgba(212, 183, 127, 0.35)',
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: borderRadius.full,
      gap: 4,
    },
    liveDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: '#4ade80',
    },
    liveText: {
      color: colors.heroEyebrow,
      fontSize: 9,
      fontWeight: '700',
      letterSpacing: 0.4,
    },
    scannerHeroSubtitle: {
      color: colors.heroMuted,
      fontSize: 12,
      lineHeight: 16.5,
    },
    scannerArrowWrap: {
      width: 30,
      height: 30,
      borderRadius: borderRadius.md,
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
      borderWidth: 1,
      borderColor: colors.heroBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sectionHeading: {
      ...typography.eyebrow,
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
      fontWeight: '700',
      color: colors.primaryText,
    },
    progressTrack: {
      height: 7,
      backgroundColor: colors.border,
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
      marginBottom: spacing.lg,
    },
    metricCard: {
      flex: 1,
      minWidth: 0,
      minHeight: 74,
      paddingHorizontal: spacing.xs,
      paddingVertical: spacing.sm + 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    metricNumber: {
      fontSize: 20,
      fontWeight: '700',
      color: colors.brand950,
      marginBottom: 2,
    },
    metricLabel: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textMuted,
      textAlign: 'center',
    },
    actionsGrid: {
      gap: spacing.sm,
      marginBottom: spacing.lg,
    },
    actionCardTouch: {
      marginBottom: 0,
    },
    actionCard: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: spacing.md,
    },
    actionIconCircle: {
      width: 38,
      height: 38,
      borderRadius: borderRadius.md,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
    },
    actionContent: {
      flex: 1,
      minWidth: 0,
    },
    actionTitle: {
      ...typography.bodySecondary,
      fontSize: 14,
      fontWeight: '600',
      color: colors.brand950,
    },
    actionSub: {
      ...typography.caption,
      color: colors.textMuted,
      marginTop: 1,
    },
    footerActions: {
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    footerBtn: {
      marginBottom: 0,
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
      ...typography.eyebrow,
      marginBottom: spacing.sm,
    },
  });
