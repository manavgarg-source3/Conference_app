import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Clock, QrCode } from 'lucide-react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { adminAttendanceApi, type AttendanceSessionItem } from '../../api/admin-attendance.api';
import { Header, Card, Badge, Input, StaffAccessGuard } from '../../components';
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

type SessionFilter = 'ALL' | 'PUBLISHED' | 'COMPLETED';

function formatSessionTimeRange(
  startTime: string | null,
  endTime: string | null,
  timezone?: string,
): string {
  if (!startTime) return '';
  const formatOne = (iso: string) => {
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
  };
  const start = formatOne(startTime);
  const end = endTime ? ` – ${formatOne(endTime)}` : '';
  return `${start}${end}${timezone ? ` (${timezone})` : ''}`;
}

interface AdminSessionAttendanceScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'AdminSessionAttendance'>;
  route: RouteProp<RootStackParamList, 'AdminSessionAttendance'>;
}

export const AdminSessionAttendanceScreen: React.FC<AdminSessionAttendanceScreenProps> = ({
  navigation,
  route,
}) => {
  const { conferenceEditionId } = route.params;
  const { selectedMembership } = useAuth();

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminSessionAttendance}
      screenTitle="Session Attendance"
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
      <AdminSessionAttendanceContent navigation={navigation} route={route} />
    </StaffAccessGuard>
  );
};

const AdminSessionAttendanceContent: React.FC<AdminSessionAttendanceScreenProps> = ({
  navigation,
  route,
}) => {
  const { colors, typography, isDark } = useAppTheme();
  const styles = createStyles(colors, typography, isDark);
  const { conferenceEditionId } = route.params;
  const { hasPermission, hasAllPermissions, refreshPermissions } = useStaffPermissions();
  const canReadSessions = hasPermission('attendance.session.read');
  const canScanSession = hasAllPermissions(['attendance.scan', 'attendance.session.mark']);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<SessionFilter>('ALL');

  useEffect(() => {
    setSearchQuery('');
    setStatusFilter('ALL');
  }, [conferenceEditionId]);

  const {
    data: sessions = [],
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useQuery<AttendanceSessionItem[]>({
    queryKey: ['admin', 'attendance', 'sessions', conferenceEditionId],
    queryFn: () => adminAttendanceApi.getSessions(conferenceEditionId),
    enabled: Boolean(conferenceEditionId && canReadSessions),
  });

  useEffect(() => {
    const status = (error as { response?: { status?: number } } | null)?.response?.status;
    if (status === 403) {
      void refreshPermissions();
    }
  }, [error, refreshPermissions]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((session) => {
      if (statusFilter !== 'ALL' && session.status !== statusFilter) {
        return false;
      }
      if (q && !session.title.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [sessions, searchQuery, statusFilter]);

  const renderSessionItem = ({ item }: { item: AttendanceSessionItem }) => {
    const canQuickScan = canScanSession && item.status === 'PUBLISHED';
    const timeRange = formatSessionTimeRange(item.startTime, item.endTime, item.timezone);

    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => {
          navigation.navigate('AdminSessionAttendanceDetail', {
            conferenceEditionId,
            sessionId: item.id,
            sessionTitle: item.title,
          });
        }}
        style={styles.itemTouch}
      >
        <Card style={styles.sessionCard}>
          <View style={styles.sessionHeaderRow}>
            <Badge
              label={item.status}
              variant={item.status === 'PUBLISHED' ? 'success' : 'neutral'}
            />
            {item.sessionDate && (
              <Text style={styles.sessionDateText}>{item.sessionDate}</Text>
            )}
          </View>

          <Text style={styles.sessionTitle}>{item.title}</Text>

          {Boolean(timeRange) && (
            <View style={styles.sessionTimeRow}>
              <Clock size={12} color={colors.textMuted} strokeWidth={2} />
              <Text style={styles.sessionTimeText}>{timeRange}</Text>
            </View>
          )}

          <View style={styles.cardFooter}>
            <Text style={styles.scanPromptText}>Tap to view roster & mark attendance ›</Text>
            {canQuickScan && (
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={(e) => {
                  e.stopPropagation();
                  navigation.navigate('AdminScanner', {
                    conferenceEditionId,
                    sessionId: item.id,
                    sessionTitle: item.title,
                  });
                }}
                style={styles.scanBtnMini}
              >
                <QrCode size={12} color={colors.primaryText} strokeWidth={2.1} />
                <Text style={styles.scanBtnMiniText}>Scan</Text>
              </TouchableOpacity>
            )}
          </View>
        </Card>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header
        title="Session Attendance"
        subtitle="Select session to manage roster or scan QR"
        onBack={() => navigation.goBack()}
      />

      <View style={styles.filtersContainer}>
        <Input
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search session title..."
          autoCapitalize="none"
          autoCorrect={false}
        />
        <View style={styles.filterChipsRow}>
          {(['ALL', 'PUBLISHED', 'COMPLETED'] as const).map((chip) => {
            const active = statusFilter === chip;
            return (
              <TouchableOpacity
                key={chip}
                activeOpacity={0.75}
                onPress={() => setStatusFilter(chip)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {chip === 'ALL' ? 'All Sessions' : chip}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {isLoading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading conference sessions...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredSessions}
          keyExtractor={(item) => item.id}
          renderItem={renderSessionItem}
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
              <Text style={styles.emptyTitle}>No Sessions Found</Text>
              <Text style={styles.emptySubtitle}>
                {searchQuery.trim() || statusFilter !== 'ALL'
                  ? 'No sessions match your current search or filter.'
                  : 'There are no published or completed sessions scheduled for attendance.'}
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
};

const createStyles = (
  colors: ThemeColors,
  typography: ThemeTypography,
  _isDark: boolean,
) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    filtersContainer: {
      paddingHorizontal: spacing.md,
      paddingTop: spacing.sm,
      paddingBottom: spacing.xs,
      gap: spacing.xs,
    },
    filterChipsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    filterChip: {
      paddingHorizontal: spacing.sm + 2,
      paddingVertical: 6,
      borderRadius: borderRadius.full,
      borderWidth: 1,
      borderColor: colors.borderInput,
      backgroundColor: colors.surface,
    },
    filterChipActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    filterChipText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    filterChipTextActive: {
      color: '#ffffff',
    },
    listContent: {
      padding: spacing.md,
      paddingBottom: spacing.huge,
    },
    itemTouch: {
      marginBottom: spacing.md,
    },
    sessionCard: {
      padding: spacing.lg,
      borderRadius: borderRadius.lg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    sessionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.xs + 2,
    },
    sessionDateText: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    sessionTitle: {
      ...typography.h3,
      fontSize: 16,
      fontWeight: '700',
      color: colors.textPrimary,
      marginBottom: spacing.xs,
    },
    sessionTimeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      marginBottom: spacing.md,
    },
    sessionTimeText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    cardFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: spacing.sm,
      marginTop: spacing.xs,
    },
    scanPromptText: {
      ...typography.caption,
      color: colors.textMuted,
      fontSize: 11,
    },
    scanBtnMini: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.primaryLight,
      paddingHorizontal: spacing.sm + 2,
      paddingVertical: 5,
      borderRadius: borderRadius.md,
    },
    scanBtnMiniText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.primaryText,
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
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.huge,
      paddingHorizontal: spacing.xl,
    },
    emptyTitle: {
      ...typography.h3,
      color: colors.textSecondary,
      marginBottom: spacing.xs,
    },
    emptySubtitle: {
      ...typography.subtitle,
      textAlign: 'center',
      color: colors.textMuted,
    },
  });
