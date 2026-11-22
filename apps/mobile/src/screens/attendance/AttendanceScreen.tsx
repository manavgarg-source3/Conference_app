import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { Header, OfflineBanner } from '../../components';
import { colors, spacing, borderRadius, typography } from '../../theme';
import { useAuth } from '../../features/auth/AuthContext';
import { useAttendance } from '../../features/attendance/hooks/useAttendance';
import {
  DigitalBadgeCard,
  CertificateEligibilityCard,
  AttendanceHistoryList,
} from '../../features/attendance/components';
import type { RootStackParamList } from '../../types/navigation';

interface AttendanceScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Attendance'>;
  route: RouteProp<RootStackParamList, 'Attendance'>;
}

export const AttendanceScreen: React.FC<AttendanceScreenProps> = ({
  navigation,
  route,
}) => {
  const { conferenceEditionId } = route.params;
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'pass' | 'history'>('pass');

  const {
    qrValue,
    isLiveToken,
    attendanceData,
    membership,
    isLoading,
    isRefetching,
    refetch,
  } = useAttendance(conferenceEditionId);

  const conference = membership?.conference;
  const timeZone = conference?.timezone || 'UTC';

  const onRefresh = async () => {
    await refetch();
  };

  return (
    <SafeAreaView style={styles.container}>
      <OfflineBanner />
      <Header
        title="Attendance & Pass"
        subtitle={conference?.name || 'Conference Access'}
        onBack={() => navigation.goBack()}
      />

      {/* Segmented Tab Controls */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          onPress={() => setActiveTab('pass')}
          style={[styles.tab, activeTab === 'pass' && styles.tabActive]}
          accessibilityRole="button"
          accessibilityLabel="Show digital check-in pass"
        >
          <Text
            style={[
              styles.tabText,
              activeTab === 'pass' && styles.tabTextActive,
            ]}
          >
            Digital Pass & QR
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveTab('history')}
          style={[styles.tab, activeTab === 'history' && styles.tabActive]}
          accessibilityRole="button"
          accessibilityLabel="Show attendance history and certificate eligibility"
        >
          <Text
            style={[
              styles.tabText,
              activeTab === 'history' && styles.tabTextActive,
            ]}
          >
            Attendance & Certificate
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={onRefresh} />
        }
      >
        {isLoading && !attendanceData ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading attendance credential...</Text>
          </View>
        ) : activeTab === 'pass' ? (
          <View>
            <DigitalBadgeCard
              user={user}
              membership={membership}
              affiliation={attendanceData?.participantProfile?.affiliation}
              qrValue={qrValue}
              isLiveToken={isLiveToken}
              onRefresh={onRefresh}
              isRefreshing={isRefetching}
            />

            {/* Scanning Guidance */}
            <View style={styles.tipsCard}>
              <Text style={styles.tipsTitle}>💡 Check-in Scanner Tips</Text>
              <Text style={styles.tipItem}>
                • Set screen brightness to high before approaching the scanner.
              </Text>
              <Text style={styles.tipItem}>
                • Hold device approximately 6–8 inches from the optical scanner.
              </Text>
              <Text style={styles.tipItem}>
                • If Wi-Fi is unavailable, the pass automatically presents your verified registration code for offline verification.
              </Text>
            </View>
          </View>
        ) : (
          <View>
            <CertificateEligibilityCard
              eligibility={attendanceData?.certificateEligibility}
            />
            <AttendanceHistoryList
              eventAttendance={attendanceData?.eventAttendance ?? null}
              sessionAttendances={attendanceData?.sessionAttendances ?? []}
              timeZone={timeZone}
            />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  tabBar: {
    flexDirection: 'row',
    marginHorizontal: spacing.lg,
    marginVertical: spacing.sm,
    backgroundColor: '#E2E8F0',
    borderRadius: borderRadius.md,
    padding: 3,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    borderRadius: borderRadius.sm,
  },
  tabActive: {
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  tabText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textMuted,
  },
  tabTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.huge,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.huge,
  },
  loadingText: {
    ...typography.bodySmall,
    color: colors.textMuted,
    marginTop: spacing.sm,
  },
  tipsCard: {
    padding: spacing.md,
    backgroundColor: '#F8FAFC',
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tipsTitle: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  tipItem: {
    ...typography.caption,
    color: colors.textMuted,
    marginBottom: 4,
    lineHeight: 18,
  },
});
