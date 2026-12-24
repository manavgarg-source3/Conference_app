import { AppText as Text } from '../../components/AppText';
import React, { useState } from 'react';
import {
  View,
  ScrollView,
  RefreshControl,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { MapPin, Lightbulb, CheckCircle2, AlertTriangle } from 'lucide-react-native';
import { Header, OfflineBanner, Button } from '../../components';
import { spacing, borderRadius, shadows, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import { useAuth } from '../../features/auth/AuthContext';
import { useAttendance } from '../../features/attendance/hooks/useAttendance';
import { attendanceApi } from '../../api/attendance.api';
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
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { conferenceEditionId } = route.params;
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'pass' | 'history'>('pass');

  // Geofence Check-in State
  const [isCheckingInLocation, setIsCheckingInLocation] = useState(false);
  const [geofenceResult, setGeofenceResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  const {
    qrValue,
    isLiveToken,
    passType,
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

  const handleLocationCheckIn = async () => {
    const navGeo = (globalThis as any).navigator?.geolocation;
    if (!navGeo) {
      setGeofenceResult({
        success: false,
        message: 'Device geolocation service is not available on this platform.',
      });
      return;
    }

    setIsCheckingInLocation(true);
    setGeofenceResult(null);

    navGeo.getCurrentPosition(
      async (pos: any) => {
        try {
          const res = await attendanceApi.geofenceCheckIn(conferenceEditionId, {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracyMeters: pos.coords.accuracy,
          });
          setGeofenceResult({
            success: true,
            message: res.message || 'Geofence self check-in verified successfully!',
          });
          await refetch();
        } catch (err: any) {
          const errMsg =
            err?.response?.data?.error?.message ||
            err?.message ||
            'Location check-in rejected: Outside verified conference geofence boundary.';
          setGeofenceResult({
            success: false,
            message: errMsg,
          });
        } finally {
          setIsCheckingInLocation(false);
        }
      },
      (err: any) => {
        setIsCheckingInLocation(false);
        setGeofenceResult({
          success: false,
          message: 'Location access denied or unavailable: ' + err.message,
        });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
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
              passType={passType}
              qrValue={qrValue}
              isLiveToken={isLiveToken}
              onRefresh={onRefresh}
              isRefreshing={isRefetching}
            />

            {/* Geofence Location Self Check-in Card */}
            <View style={styles.geofenceCard}>
              <View style={styles.geofenceHeader}>
                <View style={styles.geofenceIconBox}>
                  <MapPin size={18} color={colors.primaryText} strokeWidth={2} />
                </View>
                <View style={styles.geofenceTitleGroup}>
                  <Text style={styles.geofenceTitle}>Venue Location Check-in</Text>
                  <Text style={styles.geofenceSub}>
                    Verify presence at venue entrance via GPS geofencing
                  </Text>
                </View>
              </View>

              {geofenceResult ? (
                <View
                  style={[
                    styles.resultBanner,
                    geofenceResult.success
                      ? styles.resultSuccess
                      : styles.resultError,
                  ]}
                >
                  <View style={styles.resultRow}>
                    {geofenceResult.success ? (
                      <CheckCircle2 size={14} color={colors.successText} strokeWidth={2} />
                    ) : (
                      <AlertTriangle size={14} color={colors.errorText} strokeWidth={2} />
                    )}
                    <Text
                      style={[
                        styles.resultText,
                        geofenceResult.success
                          ? styles.resultTextSuccess
                          : styles.resultTextError,
                      ]}
                    >
                      {geofenceResult.message}
                    </Text>
                  </View>
                </View>
              ) : null}

              <Button
                title={
                  isCheckingInLocation
                    ? 'Verifying Location Coordinates...'
                    : 'Check In via GPS Location'
                }
                variant="outline"
                onPress={handleLocationCheckIn}
                disabled={isCheckingInLocation}
                style={styles.geofenceBtn}
              />
            </View>

            {/* Scanning Guidance */}
            <View style={styles.tipsCard}>
              <View style={styles.tipsHeaderRow}>
                <Lightbulb size={15} color={colors.accent} strokeWidth={2} />
                <Text style={styles.tipsTitle}>Check-in Scanner Tips</Text>
              </View>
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

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  tabBar: {
    flexDirection: 'row',
    marginHorizontal: spacing.lg,
    marginVertical: spacing.sm,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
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
    ...shadows.card,
  },
  tabText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textMuted,
  },
  tabTextActive: {
    color: colors.primaryText,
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
  geofenceCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  geofenceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  geofenceIconBox: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm + 2,
  },
  geofenceTitleGroup: {
    flex: 1,
  },
  geofenceTitle: {
    ...typography.body,
    fontWeight: '600',
    color: colors.brand950,
  },
  geofenceSub: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: 2,
  },
  geofenceBtn: {
    marginTop: spacing.xs,
  },
  resultBanner: {
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
    marginBottom: spacing.xs,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  resultSuccess: {
    backgroundColor: colors.successLight,
    borderWidth: 1,
    borderColor: colors.successBorder,
  },
  resultError: {
    backgroundColor: colors.errorLight,
    borderWidth: 1,
    borderColor: colors.errorBorder,
  },
  resultText: {
    ...typography.caption,
    fontWeight: '600',
    flex: 1,
  },
  resultTextSuccess: {
    color: colors.successText,
  },
  resultTextError: {
    color: colors.errorText,
  },
  tipsCard: {
    padding: spacing.md,
    backgroundColor: colors.surfaceSubtle,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tipsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: spacing.xs + 2,
  },
  tipsTitle: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.brand950,
  },
  tipItem: {
    ...typography.caption,
    color: colors.textMuted,
    marginBottom: 4,
    lineHeight: 18,
  },
});
